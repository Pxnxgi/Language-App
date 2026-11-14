/** Age & content-rating rules (pure, unit-tested). */

interface AgeInfo {
  birthYear: number | null;
}

export function ageOf(u: AgeInfo, now: Date = new Date()): number | null {
  return u.birthYear ? now.getUTCFullYear() - u.birthYear : null;
}

/** COPPA-style: under-13 accounts get no Plaza publishing and no public profile. */
export function isUnder13(u: AgeInfo): boolean {
  const a = ageOf(u);
  return a !== null && a < 13;
}

/** MATURE Plaza quizzes: only verified adult (18+) accounts. */
export function canSeeMature(u: AgeInfo & { verifiedAdult: boolean }): boolean {
  const a = ageOf(u);
  return u.verifiedAdult && a !== null && a >= 18;
}

export function canPublishPlaza(u: AgeInfo & { suspended?: boolean }): boolean {
  return !isUnder13(u) && !u.suspended;
}

/** A quiz is visible if published (or yours) and not MATURE unless allowed + opted in. */
export function canViewQuiz(
  viewer: AgeInfo & { id: string; verifiedAdult: boolean; role?: string },
  quiz: { authorId: string; status: string; contentRating: string },
  showMature: boolean,
): boolean {
  if (viewer.role === "ADMIN") return true;
  if (quiz.authorId === viewer.id) return true;
  if (quiz.status !== "PUBLISHED") return false;
  if (quiz.contentRating === "MATURE") return canSeeMature(viewer) && showMature;
  return true;
}

/** Player cards: hidden when private or under 13. */
export function profileIsPublic(u: AgeInfo & { profile: { isPublic: boolean } | null }): boolean {
  return Boolean(u.profile?.isPublic) && !isUnder13(u);
}
