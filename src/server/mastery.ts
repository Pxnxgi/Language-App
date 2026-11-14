import "server-only";
import { db, parseJson } from "@/lib/db";
import { MASTERY, accuracy, livesAfter, mergeBest, selectQuizItems, tierFor, type Tier } from "@/lib/mastery";
import { XP } from "@/lib/progress";
import { awardXp, gradeExercise, touchStreak } from "./progress";

export async function startMasteryQuiz(userId: string, topicId: string) {
  const pool = await db.exercise.findMany({ where: { topicId, lessonId: null }, select: { id: true, type: true } });
  if (pool.length === 0) throw new Error("This topic has no Mastery Quiz yet.");
  const ids = selectQuizItems(pool, `${userId}:${topicId}:${Date.now()}`);
  return db.masteryAttempt.create({ data: { userId, topicId, exerciseIds: JSON.stringify(ids), livesLeft: MASTERY.lives } });
}

export async function answerMastery(userId: string, attemptId: string, exerciseId: string, answer: string) {
  const attempt = await db.masteryAttempt.findFirstOrThrow({ where: { id: attemptId, userId }, include: { answers: true } });
  if (attempt.submittedAt) throw new Error("This quiz has already been submitted.");
  const ids = parseJson<string[]>(attempt.exerciseIds, []);
  if (!ids.includes(exerciseId)) throw new Error("Exercise is not part of this quiz.");
  if (attempt.answers.some((a) => a.exerciseId === exerciseId)) throw new Error("Already answered.");
  if (attempt.livesLeft <= 0) throw new Error("No lives left.");
  const ex = await db.exercise.findUniqueOrThrow({ where: { id: exerciseId } });
  const v = await gradeExercise(exerciseId, answer);
  await db.attemptAnswer.create({
    data: {
      attemptId,
      exerciseId,
      rawAnswer: answer.slice(0, 500),
      correct: v.correct,
      judgeMethod: v.method,
      flagged: v.flagged,
      correctAnswer: v.correctAnswer,
      prompt: ex.prompt.split("\n")[0],
    },
  });
  const lives = livesAfter(attempt.livesLeft, v.correct);
  if (lives !== attempt.livesLeft) await db.masteryAttempt.update({ where: { id: attemptId }, data: { livesLeft: lives } });
  const answered = attempt.answers.length + 1;
  return { verdict: v, livesLeft: lives, done: lives === 0 || answered >= ids.length };
}

export interface MasteryOutcome {
  accuracy: number;
  tier: Tier;
  bestTier: Tier;
  newCosmeticId: string | null;
  newTitle: string | null;
  xp: number;
}

/**
 * Idempotent reward grant: the cosmetic and title are granted once per user,
 * no matter how many times the quiz is passed.
 */
export async function grantRewards(userId: string, topicId: string, tier: Tier) {
  let newCosmeticId: string | null = null;
  let newTitle: string | null = null;
  const topic = await db.topic.findUniqueOrThrow({ where: { id: topicId }, include: { cosmetic: true, title: true } });
  if (tier === "CLEARED" || tier === "MASTERED") {
    const badgeId = `badge-${topic.regionId}`;
    const badge = await db.title.findUnique({ where: { id: badgeId } });
    if (badge)
      await db.userTitle.upsert({ where: { userId_titleId: { userId, titleId: badgeId } }, create: { userId, titleId: badgeId }, update: {} });
  }
  if (tier === "MASTERED") {
    if (topic.cosmetic) {
      const had = await db.userCosmetic.findUnique({ where: { userId_cosmeticId: { userId, cosmeticId: topic.cosmetic.id } } });
      if (!had) {
        await db.userCosmetic.create({ data: { userId, cosmeticId: topic.cosmetic.id } });
        newCosmeticId = topic.cosmetic.id;
      }
    }
    if (topic.title) {
      const had = await db.userTitle.findUnique({ where: { userId_titleId: { userId, titleId: topic.title.id } } });
      if (!had) {
        await db.userTitle.create({ data: { userId, titleId: topic.title.id } });
        newTitle = topic.title.text;
      }
    }
  }
  return { newCosmeticId, newTitle };
}

export async function submitMasteryQuiz(userId: string, attemptId: string): Promise<MasteryOutcome> {
  const attempt = await db.masteryAttempt.findFirstOrThrow({ where: { id: attemptId, userId }, include: { answers: true } });
  const total = parseJson<string[]>(attempt.exerciseIds, []).length;
  const correct = attempt.answers.filter((a) => a.correct).length;
  const acc = accuracy(correct, total); // unanswered items count as wrong
  const tier = tierFor(acc);
  if (attempt.submittedAt) {
    const m = await db.mastery.findUnique({ where: { userId_topicId: { userId, topicId: attempt.topicId } } });
    return { accuracy: acc, tier, bestTier: (m?.tier as Tier) ?? "NOT_PASSED", newCosmeticId: null, newTitle: null, xp: 0 };
  }
  await db.masteryAttempt.update({ where: { id: attemptId }, data: { submittedAt: new Date(), accuracy: acc, tier } });

  const existing = await db.mastery.findUnique({ where: { userId_topicId: { userId, topicId: attempt.topicId } } });
  const merged = mergeBest(existing ? { bestAccuracy: existing.bestAccuracy, tier: existing.tier as Tier } : null, { accuracy: acc, tier });
  if (merged.tier !== "NOT_PASSED") {
    const now = new Date();
    await db.mastery.upsert({
      where: { userId_topicId: { userId, topicId: attempt.topicId } },
      create: { userId, topicId: attempt.topicId, bestAccuracy: merged.bestAccuracy, tier: merged.tier, clearedAt: now, masteredAt: merged.tier === "MASTERED" ? now : null },
      update: {
        bestAccuracy: merged.bestAccuracy,
        tier: merged.tier,
        masteredAt: merged.tier === "MASTERED" && !existing?.masteredAt ? now : existing?.masteredAt,
      },
    });
  }
  const rewards = await grantRewards(userId, attempt.topicId, tier);
  const xp = tier === "MASTERED" ? XP.masteryMastered : tier === "CLEARED" ? XP.masteryCleared : 0;
  await awardXp(userId, xp + correct, "MASTERY");
  await touchStreak(userId);
  return { accuracy: acc, tier, bestTier: merged.tier, ...rewards, xp: xp + correct };
}
