import "server-only";
import { db, parseJson } from "@/lib/db";
import { judgeAnswer, type JudgeVerdict } from "@/lib/judge";
import { XP, lessonXp, updateStreak } from "@/lib/progress";
import { dayKey, weekKey } from "@/lib/time";
import { review, type Grade, type SrsState } from "@/lib/srs";
import { COURSES } from "../../data/content";
import { displayText } from "@/lib/content/types";
import { answerLangFor } from "./course";

export async function awardXp(userId: string, amount: number, reason: string) {
  if (amount <= 0) return;
  const wk = weekKey();
  await db.xpEvent.create({ data: { userId, amount, reason, weekKey: wk } });
  // join this week's league on first XP
  const league = await db.league.upsert({ where: { weekKey_tier: { weekKey: wk, tier: "Bronze" } }, create: { weekKey: wk }, update: {} });
  await db.leagueMember.upsert({
    where: { leagueId_userId: { leagueId: league.id, userId } },
    create: { leagueId: league.id, userId },
    update: {},
  });
}

export async function touchStreak(userId: string) {
  const s = await db.streak.upsert({ where: { userId }, create: { userId }, update: {} });
  const next = updateStreak({ current: s.current, longest: s.longest, lastActiveDay: s.lastActiveDay }, dayKey());
  if (next.lastActiveDay !== s.lastActiveDay)
    await db.streak.update({ where: { userId }, data: next });
  return next;
}

export interface GradeResult extends JudgeVerdict {
  exerciseId: string;
}

/** Grade one exercise answer (lesson or mastery). Silent: no explanation. */
export async function gradeExercise(exerciseId: string, answer: string): Promise<GradeResult> {
  const e = await db.exercise.findUniqueOrThrow({ where: { id: exerciseId }, include: { topic: { include: { region: true } } } });
  const accepted = parseJson<string[]>(e.answers, []);
  if (e.type === "WRITE" || e.type === "SUMMARIZE") {
    const ok = answer.trim().length >= 3;
    return { exerciseId, correct: ok, method: "EXACT", flagged: false, correctAnswer: ok ? "" : "Write at least a few words." };
  }
  if (e.type === "TAP_PAIRS") {
    return { exerciseId, correct: answer === "*", method: "CHOICE", flagged: false, correctAnswer: "All pairs matched" };
  }
  const v = await judgeAnswer({
    raw: answer,
    accepted,
    answerLang: answerLangFor(e, e.topic.region.languageId),
    prompt: e.prompt,
    exerciseType: e.type,
  });
  return { ...v, exerciseId };
}

/** Ensure SRS cards exist for a topic's words (added when its first lesson is completed). */
export async function addTopicCards(userId: string, topicId: string) {
  const topic = await db.topic.findUniqueOrThrow({ where: { id: topicId }, include: { region: true } });
  const course = COURSES.find((c) => c.id === topic.region.languageId);
  const content = course?.regions.flatMap((r) => r.topics).find((t) => `${course.id}-${t.slug}` === topicId);
  if (!course || !content) return;
  for (const w of content.words) {
    const front = displayText(w.t, course.spaceless);
    await db.srsCard.upsert({
      where: { userId_itemKey: { userId, itemKey: `${course.id}:word:${front}` } },
      create: { userId, itemKey: `${course.id}:word:${front}`, languageId: course.id, front, back: w.r ? `${w.en} (${w.r})` : w.en, dueAt: new Date() },
      update: {},
    });
  }
}

export async function completeLesson(
  userId: string,
  lessonId: string,
  result: { correct: number; total: number; wrongExerciseIds: string[] },
) {
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { _count: { select: { exercises: true } }, topic: { include: { region: true } } } });
  const total = Math.min(result.total, lesson._count.exercises);
  const correct = Math.max(0, Math.min(result.correct, total));
  const acc = total ? correct / total : 0;
  const prev = await db.lessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } });
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, completedAt: new Date(), bestAccuracy: acc, timesCompleted: 1 },
    update: { completedAt: new Date(), bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, acc), timesCompleted: { increment: 1 } },
  });
  const xp = lessonXp(correct, total);
  await awardXp(userId, xp, "LESSON");
  const streak = await touchStreak(userId);
  await addTopicCards(userId, lesson.topicId);
  // wrong answers become "weak" review cards
  const wrong = await db.exercise.findMany({ where: { id: { in: result.wrongExerciseIds.slice(0, 20) }, lessonId } });
  for (const e of wrong) {
    const answers = parseJson<string[]>(e.answers, []);
    if (!answers[0] || ["WRITE", "SUMMARIZE", "TAP_PAIRS", "PICTURE_SELECT"].includes(e.type)) continue;
    await db.srsCard.upsert({
      where: { userId_itemKey: { userId, itemKey: `mistake:${e.id}` } },
      create: { userId, itemKey: `mistake:${e.id}`, languageId: lesson.topic.region.languageId, front: e.prompt.split("\n")[0], back: answers[0], state: "FADING", source: "MISTAKE", dueAt: new Date() },
      update: { state: "FADING", dueAt: new Date(), lapses: { increment: 1 } },
    });
  }
  return { xp, streak: streak.current, accuracy: acc };
}

export async function submitReview(userId: string, cardId: string, grade: Grade) {
  const card = await db.srsCard.findFirstOrThrow({ where: { id: cardId, userId } });
  const next = review({ state: card.state as SrsState, ease: card.ease, interval: card.interval, reps: card.reps, lapses: card.lapses, dueAt: card.dueAt }, grade);
  await db.srsCard.update({ where: { id: card.id }, data: { ...next, lastReviewedAt: new Date() } });
  await awardXp(userId, XP.reviewPerCard, "REVIEW");
  await touchStreak(userId);
  return next;
}

export async function addFlashcard(userId: string, languageId: string, front: string, back: string, source = "TRANSLATE") {
  const itemKey = `flash:${languageId}:${front.toLowerCase().slice(0, 120)}`;
  return db.srsCard.upsert({
    where: { userId_itemKey: { userId, itemKey } },
    create: { userId, itemKey, languageId, front, back, source, dueAt: new Date() },
    update: { back },
  });
}

export async function xpThisWeek(userId: string): Promise<number> {
  const r = await db.xpEvent.aggregate({ where: { userId, weekKey: weekKey() }, _sum: { amount: true } });
  return r._sum.amount ?? 0;
}

export async function totalXp(userId: string): Promise<number> {
  const r = await db.xpEvent.aggregate({ where: { userId }, _sum: { amount: true } });
  return r._sum.amount ?? 0;
}
