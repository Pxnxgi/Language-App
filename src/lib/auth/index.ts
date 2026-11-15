import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { addDays } from "@/lib/time";
import {
  MAGIC_LINK_MINUTES,
  SESSION_COOKIE,
  SESSION_DAYS,
  hashToken,
  newMagicToken,
  signSessionToken,
  verifySessionToken,
} from "./token";

/**
 * Authentication seam. MVP: email magic links (link shown on screen when no
 * mail provider is configured) + signed session cookie. Swap this module for
 * Auth.js (Google OAuth + Email provider) without touching callers.
 */

export function magicLinksShownOnScreen(): boolean {
  return !process.env.EMAIL_SERVER;
}

export function demoLoginEnabled(): boolean {
  return process.env.DEMO_LOGIN !== "off";
}

/** Dev-only auto sign-in (set DEV_AUTO_LOGIN in .env). Never active in production builds. */
export function devAutoLoginEmail(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  const email = process.env.DEV_AUTO_LOGIN?.trim();
  return email ? email.toLowerCase() : null;
}

export function googleEnabled(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export async function createMagicLink(email: string, origin: string): Promise<string> {
  const { token, hash } = newMagicToken();
  await db.magicLinkToken.create({
    data: { email: email.toLowerCase(), tokenHash: hash, expiresAt: new Date(Date.now() + MAGIC_LINK_MINUTES * 60_000) },
  });
  return `${origin}/auth/verify?token=${token}`;
}

/** Consume a magic-link token; returns the email or null if invalid/expired/used. */
export async function consumeMagicLink(token: string): Promise<string | null> {
  const rec = await db.magicLinkToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) return null;
  await db.magicLinkToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } });
  return rec.email;
}

export async function findOrCreateUser(email: string) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return existing;
  return db.user.create({
    data: {
      email,
      // No onboarding step: new learners land straight on the map (language switchable in the header).
      onboardedAt: new Date(),
      activeLangId: "es",
      profile: { create: { displayName: email.split("@")[0].slice(0, 24) } },
      avatar: { create: {} },
      streak: { create: {} },
      courses: { create: { languageId: "es" } },
    },
  });
}

export async function startSession(userId: string): Promise<void> {
  const expiresAt = addDays(new Date(), SESSION_DAYS);
  const s = await db.session.create({ data: { userId, expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signSessionToken(s.id, expiresAt), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const sid = token ? await verifySessionToken(token) : null;
  if (sid) await db.session.deleteMany({ where: { id: sid } });
  jar.delete(SESSION_COOKIE);
}

/** Current user (or null), memoized per request. */
export const getCurrentUser = cache(async () => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const sid = await verifySessionToken(token);
  if (!sid) return null;
  const session = await db.session.findUnique({
    where: { id: sid },
    include: { user: { include: { profile: true } } },
  });
  if (!session || session.expiresAt < new Date() || session.user.suspended) return null;
  return session.user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Require a signed-in user (redirects to sign-in otherwise). */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(devAutoLoginEmail() ? "/api/dev-login" : "/signin");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/map");
  return user;
}

export { isUnder13, canSeeMature, canPublishPlaza, canViewQuiz, profileIsPublic } from "./rules";
