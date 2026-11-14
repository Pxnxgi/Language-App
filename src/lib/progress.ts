import { daysBetween } from "./time";

/** XP rules (kept simple and transparent). */
export const XP = {
  perCorrectLessonAnswer: 2,
  lessonCompleteBonus: 10,
  perfectLessonBonus: 5,
  masteryCleared: 30,
  masteryMastered: 60,
  reviewPerCard: 1,
  plazaPlay: 5,
} as const;

export function lessonXp(correct: number, total: number): number {
  if (total <= 0) return 0;
  return correct * XP.perCorrectLessonAnswer + XP.lessonCompleteBonus + (correct === total ? XP.perfectLessonBonus : 0);
}

export interface StreakState {
  current: number;
  longest: number;
  lastActiveDay: string | null;
}

/**
 * Daily streak: activity on consecutive UTC days extends it; a missed day
 * resets to 1; multiple activities on the same day count once.
 */
export function updateStreak(s: StreakState, today: string): StreakState {
  if (s.lastActiveDay === today) return s;
  const gap = s.lastActiveDay ? daysBetween(s.lastActiveDay, today) : Infinity;
  const current = gap === 1 ? s.current + 1 : 1;
  return { current, longest: Math.max(s.longest, current), lastActiveDay: today };
}

/** Streak to display: shows 0 if the learner has already missed a day. */
export function displayStreak(s: StreakState, today: string): number {
  if (!s.lastActiveDay) return 0;
  return daysBetween(s.lastActiveDay, today) <= 1 ? s.current : 0;
}
