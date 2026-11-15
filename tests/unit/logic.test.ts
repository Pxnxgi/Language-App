import { describe, expect, it } from "vitest";
import { matchAnswer, normalize, stripAccents } from "@/lib/judge/normalize";
import { judgeAnswer } from "@/lib/judge";
import { displayStreak, lessonXp, updateStreak } from "@/lib/progress";
import { computeMapStates, recommendedNext, regionFogged, type MapTopic } from "@/lib/unlock";
import { MASTERY, accuracy, livesAfter, mergeBest, selectQuizItems, tierFor } from "@/lib/mastery";
import { dueQueue, review, stateForInterval, type SrsCardState } from "@/lib/srs";
import { weekKey } from "@/lib/time";

describe("judge normalization", () => {
  it("normalizes case, punctuation, articles and accents", () => {
    expect(normalize("¿Cómo Estás?", { lang: "es" })).toBe("cómo estás");
    expect(normalize("La Manzana", { lang: "es", dropArticles: true })).toBe("manzana");
    expect(stripAccents("adiós niño")).toBe("adios niño");
    expect(normalize("I'm fine, thanks!", { lang: "en" })).toBe("i am fine thanks");
    expect(normalize("すし を ください。", { lang: "ja" })).toBe("すしをください");
  });

  it("accepts exact, accent-less, article-less and reordered English answers", () => {
    expect(matchAnswer("la manzana", ["la manzana"], "es")).toMatchObject({ correct: true, method: "EXACT" });
    expect(matchAnswer("Adios", ["adiós"], "es")).toMatchObject({ correct: true, method: "REFERENCE" });
    expect(matchAnswer("Adios", ["adiós"], "es").note).toContain("accents");
    expect(matchAnswer("manzana", ["la manzana"], "es").correct).toBe(true);
    expect(matchAnswer("I went to the cinema yesterday", ["yesterday I went to the cinema"], "en").correct).toBe(true);
    expect(matchAnswer("sushi ga suki desu", ["すしがすきです", "sushi ga suki desu"], "ja").correct).toBe(true);
  });

  it("rejects wrong answers and keeñ ñ distinct", () => {
    expect(matchAnswer("la naranja", ["la manzana"], "es").correct).toBe(false);
    expect(matchAnswer("ano", ["año"], "es").correct).toBe(false);
    expect(matchAnswer("", ["hola"], "es").correct).toBe(false);
  });

  it("judgeAnswer offline: typo accepted but flagged; choice types never lenient", async () => {
    const typo = await judgeAnswer({ raw: "the strawbery", accepted: ["the strawberry"], answerLang: "en", prompt: "la fresa", exerciseType: "TYPE_TRANSLATION" });
    expect(typo).toMatchObject({ correct: true, flagged: true, method: "TYPO" });
    const wrong = await judgeAnswer({ raw: "the apple", accepted: ["the strawberry"], answerLang: "en", prompt: "la fresa", exerciseType: "TYPE_TRANSLATION" });
    expect(wrong).toMatchObject({ correct: false, correctAnswer: "the strawberry" });
    const choice = await judgeAnswer({ raw: "🍌", accepted: ["🍎"], answerLang: "es", prompt: "la manzana", exerciseType: "PICTURE_SELECT" });
    expect(choice).toMatchObject({ correct: false, method: "CHOICE" });
  });
});

describe("xp and streaks", () => {
  it("scores lessons", () => {
    expect(lessonXp(10, 10)).toBe(10 * 2 + 10 + 5);
    expect(lessonXp(8, 10)).toBe(8 * 2 + 10);
    expect(lessonXp(0, 0)).toBe(0);
  });
  it("extends, keeps and resets streaks", () => {
    const s0 = { current: 0, longest: 0, lastActiveDay: null };
    const s1 = updateStreak(s0, "2026-11-10");
    expect(s1.current).toBe(1);
    expect(updateStreak(s1, "2026-11-10")).toBe(s1);
    const s2 = updateStreak(s1, "2026-11-11");
    expect(s2).toMatchObject({ current: 2, longest: 2 });
    const s3 = updateStreak(s2, "2026-11-14");
    expect(s3).toMatchObject({ current: 1, longest: 2 });
    expect(displayStreak(s2, "2026-11-12")).toBe(2);
    expect(displayStreak(s2, "2026-11-13")).toBe(0);
  });
  it("computes ISO week keys", () => {
    expect(weekKey(new Date("2026-11-14T12:00:00Z"))).toBe("2026-W46");
    expect(weekKey(new Date("2027-01-01T12:00:00Z"))).toBe("2026-W53");
  });
});

describe("topic availability", () => {
  const topics: MapTopic[] = [
    { id: "dojo", regionOrder: 0, kind: "SCRIPT_DOJO", unlockAfter: [] },
    { id: "a", regionOrder: 0, kind: "TOPIC", unlockAfter: [] },
    { id: "b", regionOrder: 0, kind: "TOPIC", unlockAfter: ["a"] },
    { id: "c", regionOrder: 0, kind: "TOPIC", unlockAfter: ["b"] },
    { id: "d", regionOrder: 0, kind: "TOPIC", unlockAfter: ["c"] },
    { id: "x", regionOrder: 1, kind: "TOPIC", unlockAfter: [] },
    { id: "y", regionOrder: 1, kind: "TOPIC", unlockAfter: ["x"] },
  ];
  it("free roam (default): every topic is open; only progress is shown", () => {
    const s = computeMapStates(topics, { mastery: new Map([["b", "MASTERED"]] as const), placementLevel: "BEGINNER" });
    expect(s.get("a")).toBe("AVAILABLE");
    expect(s.get("b")).toBe("MASTERED");
    expect(s.get("y")).toBe("AVAILABLE");
    expect([...s.values()]).not.toContain("LOCKED");
  });
  it("recommends the first unfinished topic at the learner's level", () => {
    expect(recommendedNext(topics, { mastery: new Map([["a", "CLEARED"]] as const), placementLevel: "BEGINNER" })).toBe("b");
    expect(recommendedNext(topics, { mastery: new Map(), placementLevel: "INTERMEDIATE" })).toBe("x");
  });
  it("guided mode: unlocks topics in order and gates regions", () => {
    const fresh = computeMapStates(topics, { mastery: new Map(), placementLevel: "BEGINNER" }, "guided");
    expect(fresh.get("dojo")).toBe("AVAILABLE");
    expect(fresh.get("a")).toBe("AVAILABLE");
    expect(fresh.get("b")).toBe("LOCKED");
    expect(fresh.get("x")).toBe("LOCKED");
    expect(regionFogged(1, topics, fresh)).toBe(true);

    const p = { mastery: new Map([["a", "MASTERED"], ["b", "CLEARED"], ["c", "CLEARED"]] as const), placementLevel: "BEGINNER" };
    const s = computeMapStates(topics, { ...p, mastery: new Map(p.mastery) }, "guided");
    expect(s.get("a")).toBe("MASTERED");
    expect(s.get("d")).toBe("AVAILABLE");
    expect(s.get("x")).toBe("AVAILABLE");
    expect(s.get("y")).toBe("LOCKED");
    expect(regionFogged(1, topics, s)).toBe(false);
  });
  it("guided mode: placement test opens later regions", () => {
    const s = computeMapStates(topics, { mastery: new Map(), placementLevel: "INTERMEDIATE" }, "guided");
    expect(s.get("x")).toBe("AVAILABLE");
  });
});

describe("mastery scoring", () => {
  it("assigns tiers at 70% and 90%", () => {
    expect(tierFor(0.69)).toBe("NOT_PASSED");
    expect(tierFor(0.7)).toBe("CLEARED");
    expect(tierFor(0.89)).toBe("CLEARED");
    expect(tierFor(0.9)).toBe("MASTERED");
    expect(accuracy(18, 20)).toBe(0.9);
  });
  it("keeps the best score across retakes", () => {
    expect(mergeBest({ bestAccuracy: 0.95, tier: "MASTERED" }, { accuracy: 0.5, tier: "NOT_PASSED" })).toMatchObject({ bestAccuracy: 0.95, tier: "MASTERED", improved: false });
    expect(mergeBest({ bestAccuracy: 0.75, tier: "CLEARED" }, { accuracy: 0.92, tier: "MASTERED" })).toMatchObject({ tier: "MASTERED", improved: true });
    expect(mergeBest(null, { accuracy: 0.4, tier: "NOT_PASSED" }).improved).toBe(false);
  });
  it("selects 15-20 production-heavy items deterministically", () => {
    const pool = Array.from({ length: 30 }, (_, i) => ({ id: `e${i}`, type: i % 3 === 0 ? "LISTEN_TAP" : "TYPE_TRANSLATION" }));
    const a = selectQuizItems(pool, "seed");
    expect(a.length).toBeGreaterThanOrEqual(MASTERY.minItems);
    expect(a.length).toBeLessThanOrEqual(MASTERY.maxItems);
    expect(selectQuizItems(pool, "seed")).toEqual(a);
    const prod = a.filter((id) => pool.find((p) => p.id === id)!.type === "TYPE_TRANSLATION");
    expect(prod.length).toBe(a.length);
  });
  it("loses lives on wrong answers only", () => {
    expect(livesAfter(3, false)).toBe(2);
    expect(livesAfter(3, true)).toBe(3);
    expect(livesAfter(0, false)).toBe(0);
  });
});

describe("SRS scheduler", () => {
  const now = new Date("2026-11-14T00:00:00Z");
  const fresh = { state: "NEW" as const, ease: 2.5, interval: 0, reps: 0, lapses: 0, dueAt: now };
  it("grows intervals and moves through states", () => {
    const r1 = review(fresh, "good", now);
    expect(r1).toMatchObject({ interval: 1, state: "FADING", reps: 1 });
    const r2 = review(r1, "good", now);
    expect(r2).toMatchObject({ interval: 4, state: "REINFORCING" });
    const r3 = review(r2, "good", now);
    expect(r3.interval).toBe(10);
    let c = r3;
    for (let i = 0; i < 3; i++) c = review(c, "good", now);
    expect(c.state).toBe("MASTERED");
  });
  it("lapses reset to FADING and lower ease", () => {
    const r = review({ ...fresh, state: "REINFORCING", interval: 10, reps: 3 }, "again", now);
    expect(r).toMatchObject({ state: "FADING", interval: 1, lapses: 1, ease: 2.3 });
    expect(r.dueAt.toISOString()).toBe("2026-11-15T00:00:00.000Z");
  });
  it("ease never drops below the minimum", () => {
    let c: SrsCardState = { ...fresh, ease: 1.35 };
    c = review(c, "again", now);
    expect(c.ease).toBe(1.3);
  });
  it("maps intervals to states and orders the due queue", () => {
    expect(stateForInterval(2)).toBe("FADING");
    expect(stateForInterval(3)).toBe("REINFORCING");
    expect(stateForInterval(21)).toBe("MASTERED");
    const cards = [
      { id: 1, state: "REINFORCING", dueAt: new Date("2026-11-10") },
      { id: 2, state: "FADING", dueAt: new Date("2026-11-13") },
      { id: 3, state: "FADING", dueAt: new Date("2026-11-20") },
    ];
    expect(dueQueue(cards, now).map((c) => c.id)).toEqual([2, 1]);
  });
});
