import { addDays } from "./time";

/**
 * Spaced repetition (SM-2 flavoured) with LingoDeer-style mastery states:
 *   NEW → FADING (interval < 3d) → REINFORCING (3–20d) → MASTERED (≥ 21d)
 * A lapse drops the card back to FADING and resets its interval to 1 day.
 */
export type SrsState = "NEW" | "FADING" | "REINFORCING" | "MASTERED";
export type Grade = "again" | "hard" | "good" | "easy";

export interface SrsCardState {
  state: SrsState;
  ease: number;
  interval: number; // days
  reps: number;
  lapses: number;
  dueAt: Date;
}

export const MIN_EASE = 1.3;

export function stateForInterval(interval: number): SrsState {
  if (interval >= 21) return "MASTERED";
  if (interval >= 3) return "REINFORCING";
  return "FADING";
}

export function review(card: SrsCardState, grade: Grade, now: Date = new Date()): SrsCardState {
  if (grade === "again") {
    const ease = Math.max(MIN_EASE, card.ease - 0.2);
    return { state: "FADING", ease, interval: 1, reps: 0, lapses: card.lapses + 1, dueAt: addDays(now, 1) };
  }
  const easeDelta = grade === "hard" ? -0.15 : grade === "easy" ? 0.15 : 0;
  const ease = Math.max(MIN_EASE, card.ease + easeDelta);
  let interval: number;
  if (card.reps === 0) interval = grade === "easy" ? 3 : 1;
  else if (card.reps === 1) interval = grade === "hard" ? 2 : grade === "easy" ? 6 : 4;
  else interval = Math.max(card.interval + 1, Math.round(card.interval * (grade === "hard" ? 1.2 : ease) * (grade === "easy" ? 1.3 : 1)));
  return { state: stateForInterval(interval), ease, interval, reps: card.reps + 1, lapses: card.lapses, dueAt: addDays(now, interval) };
}

export function isDue(card: { dueAt: Date }, now: Date = new Date()): boolean {
  return card.dueAt.getTime() <= now.getTime();
}

/** Due queue: most overdue first, FADING before others. */
export function dueQueue<T extends { dueAt: Date; state: string }>(cards: T[], now: Date = new Date(), limit = 20): T[] {
  const rank = (s: string) => (s === "FADING" ? 0 : s === "NEW" ? 1 : 2);
  return cards
    .filter((c) => isDue(c, now))
    .sort((a, b) => rank(a.state) - rank(b.state) || a.dueAt.getTime() - b.dueAt.getTime())
    .slice(0, limit);
}

/** Grade derived from a binary answer in review drills. */
export function gradeFromAnswer(correct: boolean, quick: boolean): Grade {
  if (!correct) return "again";
  return quick ? "easy" : "good";
}
