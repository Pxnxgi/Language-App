import { seededShuffle } from "@/lib/content/generator";

/** Mastery Quiz rules (Legendary-style challenge). */
export const MASTERY = {
  minItems: 15,
  maxItems: 20,
  lives: 3,
  clearedAt: 0.7,
  masteredAt: 0.9,
} as const;

export type Tier = "NOT_PASSED" | "CLEARED" | "MASTERED";

export function tierFor(accuracy: number): Tier {
  if (accuracy >= MASTERY.masteredAt) return "MASTERED";
  if (accuracy >= MASTERY.clearedAt) return "CLEARED";
  return "NOT_PASSED";
}

export function accuracy(correct: number, total: number): number {
  return total === 0 ? 0 : correct / total;
}

const TIER_RANK: Record<Tier, number> = { NOT_PASSED: 0, CLEARED: 1, MASTERED: 2 };

/** Best score counts: a retake never lowers the stored result. */
export function mergeBest(
  existing: { bestAccuracy: number; tier: Tier } | null,
  attempt: { accuracy: number; tier: Tier },
): { bestAccuracy: number; tier: Tier; improved: boolean } {
  if (!existing) return { bestAccuracy: attempt.accuracy, tier: attempt.tier, improved: attempt.tier !== "NOT_PASSED" };
  const bestAccuracy = Math.max(existing.bestAccuracy, attempt.accuracy);
  const tier = TIER_RANK[attempt.tier] > TIER_RANK[existing.tier] ? attempt.tier : existing.tier;
  return { bestAccuracy, tier, improved: tier !== existing.tier || bestAccuracy > existing.bestAccuracy };
}

export interface PoolItem {
  id: string;
  type: string;
}

/**
 * Pick 15–20 items from the mastery pool, production-heavy (typing and speaking first),
 * shuffled deterministically per attempt seed.
 */
export function selectQuizItems(pool: PoolItem[], seed: string): string[] {
  const production = pool.filter((e) => ["TYPE_TRANSLATION", "SPEAK", "CHARACTER_DRILL", "WORD_BANK"].includes(e.type));
  const other = pool.filter((e) => !production.includes(e));
  const ordered = [...seededShuffle(production, seed), ...seededShuffle(other, seed + "o")];
  const n = Math.min(MASTERY.maxItems, Math.max(MASTERY.minItems, ordered.length));
  return seededShuffle(ordered.slice(0, n), seed + "final").map((e) => e.id);
}

/** Lives: each wrong answer costs one; at zero the quiz ends and unanswered items count as wrong. */
export function livesAfter(lives: number, correct: boolean): number {
  return correct ? lives : Math.max(0, lives - 1);
}
