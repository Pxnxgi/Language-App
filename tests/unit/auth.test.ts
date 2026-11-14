import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { hashToken, isValidEmail, newMagicToken, signSessionToken, verifySessionToken } from "@/lib/auth/token";
import { canSeeMature, isUnder13, canPublishPlaza, canViewQuiz, profileIsPublic } from "@/lib/auth/rules";

describe("session tokens", () => {
  it("round-trips a session id", async () => {
    const t = await signSessionToken("sess_1", new Date(Date.now() + 60_000));
    expect(await verifySessionToken(t)).toBe("sess_1");
  });
  it("rejects expired tokens", async () => {
    const t = await signSessionToken("sess_1", new Date(Date.now() - 60_000));
    expect(await verifySessionToken(t)).toBeNull();
  });
  it("rejects tampered and foreign-signed tokens", async () => {
    const t = await signSessionToken("sess_1", new Date(Date.now() + 60_000));
    const [h, p, s] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ sid: "admin", exp: 9999999999 })).toString("base64url");
    expect(await verifySessionToken(`${h}.${forged}.${s}`)).toBeNull();
    expect(await verifySessionToken(`${h}.${p}.${s.slice(0, -2)}xx`)).toBeNull();
    const other = await new SignJWT({ sid: "sess_1" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("a-completely-different-secret-value"));
    expect(await verifySessionToken(other)).toBeNull();
    expect(await verifySessionToken("garbage")).toBeNull();
  });
});

describe("magic link tokens", () => {
  it("creates unguessable tokens and stores only the hash", () => {
    const a = newMagicToken();
    const b = newMagicToken();
    expect(a.token).not.toBe(b.token);
    expect(a.token.length).toBeGreaterThanOrEqual(40);
    expect(a.hash).toBe(hashToken(a.token));
    expect(a.hash).not.toContain(a.token);
  });
  it("validates emails", () => {
    expect(isValidEmail("demo@linguaquest.test")).toBe(true);
    expect(isValidEmail("nope")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
  });
});

describe("age rules", () => {
  const year = new Date().getUTCFullYear();
  it("detects under-13 accounts", () => {
    expect(isUnder13({ birthYear: year - 11 })).toBe(true);
    expect(isUnder13({ birthYear: year - 20 })).toBe(false);
    expect(isUnder13({ birthYear: null })).toBe(false);
  });
  it("only verified adults can see MATURE content", () => {
    expect(canSeeMature({ verifiedAdult: true, birthYear: year - 25 })).toBe(true);
    expect(canSeeMature({ verifiedAdult: false, birthYear: year - 25 })).toBe(false);
    expect(canSeeMature({ verifiedAdult: true, birthYear: year - 16 })).toBe(false);
  });
});


describe("plaza content rules", () => {
  const year = new Date().getUTCFullYear();
  const adult = { id: "a", birthYear: year - 30, verifiedAdult: true };
  const kid = { id: "k", birthYear: year - 11, verifiedAdult: false };
  const mature = { authorId: "x", status: "PUBLISHED", contentRating: "MATURE" };
  const general = { authorId: "x", status: "PUBLISHED", contentRating: "GENERAL" };
  it("hides MATURE quizzes by default and from non-adults", () => {
    expect(canViewQuiz(adult, mature, false)).toBe(false);
    expect(canViewQuiz(adult, mature, true)).toBe(true);
    expect(canViewQuiz(kid, mature, true)).toBe(false);
    expect(canViewQuiz(kid, general, false)).toBe(true);
    expect(canViewQuiz(adult, { ...general, status: "DRAFT" }, false)).toBe(false);
    expect(canViewQuiz({ ...adult, id: "x" }, { ...general, status: "DRAFT" }, false)).toBe(true);
  });
  it("blocks under-13 publishing and public profiles", () => {
    expect(canPublishPlaza(kid)).toBe(false);
    expect(canPublishPlaza(adult)).toBe(true);
    expect(profileIsPublic({ ...kid, profile: { isPublic: true } })).toBe(false);
    expect(profileIsPublic({ ...adult, profile: { isPublic: true } })).toBe(true);
    expect(profileIsPublic({ ...adult, profile: { isPublic: false } })).toBe(false);
  });
});
