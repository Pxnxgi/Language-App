"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, parseJson } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canPublishPlaza, canSeeMature, canViewQuiz } from "@/lib/auth/rules";
import { matchAnswer } from "@/lib/judge/normalize";
import { checkPlazaItems } from "@/lib/ai/services";
import { XP } from "@/lib/progress";
import { awardXp } from "@/server/progress";

export async function createQuiz() {
  const user = await requireUser();
  if (!canPublishPlaza(user)) redirect("/plaza?error=age");
  const q = await db.plazaQuiz.create({
    data: { authorId: user.id, languageId: user.activeLangId ?? "es", level: "BEGINNER", title: "Untitled quiz" },
  });
  redirect(`/plaza/quiz/${q.id}/edit`);
}

const ItemSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["MULTIPLE_CHOICE", "TYPE_TRANSLATION", "FREE_RESPONSE"]),
  prompt: z.string().trim().min(1).max(300),
  answers: z.array(z.string().trim().min(1).max(200)).min(1).max(5),
  distractors: z.array(z.string().trim().min(1).max(200)).max(5),
});

const QuizSchema = z.object({
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(300),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  languageId: z.enum(["es", "ja"]),
  tags: z.array(z.string().trim().min(1).max(24)).max(6),
  items: z.array(ItemSchema).min(1).max(30),
});

export type QuizInput = z.input<typeof QuizSchema>;

async function ownQuiz(quizId: string) {
  const user = await requireUser();
  const quiz = await db.plazaQuiz.findFirst({ where: { id: quizId, authorId: user.id } });
  if (!quiz) throw new Error("Quiz not found.");
  return { user, quiz };
}

/** Save the draft. Editing resets items to PENDING so they're re-checked before publishing. */
export async function saveQuiz(quizId: string, input: QuizInput): Promise<{ error?: string }> {
  await ownQuiz(quizId);
  const parsed = QuizSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ? `Check your quiz: ${parsed.error.issues[0].path.join(".")} — ${parsed.error.issues[0].message}` : "Invalid quiz." };
  const d = parsed.data;
  await db.$transaction([
    db.plazaItem.deleteMany({ where: { quizId } }),
    db.plazaQuiz.update({
      where: { id: quizId },
      data: { title: d.title, description: d.description, level: d.level, languageId: d.languageId, tags: JSON.stringify(d.tags), status: "DRAFT" },
    }),
    ...d.items.map((it, i) =>
      db.plazaItem.create({
        data: { quizId, order: i + 1, type: it.type, prompt: it.prompt, answers: JSON.stringify(it.answers), distractors: JSON.stringify(it.distractors), judgeStatus: "PENDING" },
      }),
    ),
  ]);
  revalidatePath(`/plaza/quiz/${quizId}/edit`);
  return {};
}

/** Run the Answer Judge + moderation on every item; publish only if all are verified. */
export async function checkAndPublish(quizId: string): Promise<{ status: string; flagged: number }> {
  const { user, quiz } = await ownQuiz(quizId);
  if (!canPublishPlaza(user)) return { status: "BLOCKED", flagged: 0 };
  const items = await db.plazaItem.findMany({ where: { quizId }, orderBy: { order: "asc" } });
  if (items.length === 0) return { status: "EMPTY", flagged: 0 };
  await db.plazaQuiz.update({ where: { id: quizId }, data: { status: "CHECKING" } });
  const verdicts = await checkPlazaItems(
    quiz.languageId,
    items.map((i) => ({ id: i.id, type: i.type, prompt: i.prompt, answers: parseJson(i.answers, []), distractors: parseJson(i.distractors, []) })),
  );
  for (const v of verdicts) {
    await db.plazaItem.update({ where: { id: v.id }, data: { judgeStatus: v.status, judgeNote: v.note, suggestedFix: v.suggestedFix } });
  }
  const flagged = verdicts.filter((v) => v.status !== "VERIFIED").length;
  const mature = verdicts.some((v) => v.mature);
  const status = flagged === 0 ? "PUBLISHED" : "NEEDS_FIXES";
  await db.plazaQuiz.update({
    where: { id: quizId },
    data: { status, contentRating: mature ? "MATURE" : "GENERAL", publishedAt: status === "PUBLISHED" ? new Date() : null },
  });
  await db.auditLog.create({ data: { actorId: user.id, action: status === "PUBLISHED" ? "PLAZA_PUBLISHED" : "PLAZA_FLAGGED", target: `quiz:${quizId}`, meta: JSON.stringify({ flagged, mature }) } });
  revalidatePath("/plaza");
  revalidatePath(`/plaza/quiz/${quizId}/edit`);
  return { status, flagged };
}

/** Accept the judge's suggested fix for a flagged item. */
export async function applySuggestedFix(itemId: string) {
  const user = await requireUser();
  const item = await db.plazaItem.findFirst({ where: { id: itemId, quiz: { authorId: user.id } } });
  if (!item?.suggestedFix) return;
  await db.plazaItem.update({ where: { id: itemId }, data: { answers: JSON.stringify([item.suggestedFix]), judgeStatus: "PENDING", judgeNote: null, suggestedFix: null } });
  await db.plazaQuiz.update({ where: { id: item.quizId }, data: { status: "DRAFT" } });
  revalidatePath(`/plaza/quiz/${item.quizId}/edit`);
}

export async function gradePlazaItem(itemId: string, answer: string) {
  const user = await requireUser();
  const item = await db.plazaItem.findUnique({ where: { id: itemId }, include: { quiz: true } });
  if (!item || !canViewQuiz(user, item.quiz, Boolean(user.profile?.showMature))) throw new Error("Not found");
  const answers = parseJson<string[]>(item.answers, []);
  const lang = item.type === "MULTIPLE_CHOICE" || /translate:/i.test(item.prompt) ? "en" : item.quiz.languageId;
  const m = matchAnswer(answer, answers, lang);
  return { correct: m.correct, correctAnswer: answers[0] ?? "" };
}

export async function finishPlazaQuiz(quizId: string, score: number) {
  const user = await requireUser();
  const s = Math.max(0, Math.min(1, score));
  await db.plazaPlay.create({ data: { quizId, userId: user.id, score: s } });
  await awardXp(user.id, XP.plazaPlay, "PLAZA");
}

export async function rateQuiz(quizId: string, stars: number) {
  const user = await requireUser();
  const n = Math.max(1, Math.min(5, Math.round(stars)));
  await db.plazaRating.upsert({ where: { quizId_userId: { quizId, userId: user.id } }, create: { quizId, userId: user.id, stars: n }, update: { stars: n } });
  revalidatePath(`/plaza/quiz/${quizId}`);
}

const ReportSchema = z.object({
  targetType: z.enum(["PLAZA_QUIZ", "PLAZA_ITEM", "USER"]),
  targetId: z.string().min(1),
  reason: z.enum(["WRONG_ANSWER", "OFFENSIVE", "SPAM", "MATURE_UNLABELED", "OTHER"]),
  details: z.string().max(500).default(""),
});

export async function reportContent(input: z.input<typeof ReportSchema>) {
  const user = await requireUser();
  const d = ReportSchema.parse(input);
  const r = await db.report.create({ data: { reporterId: user.id, ...d } });
  await db.auditLog.create({ data: { actorId: user.id, action: "REPORT_CREATED", target: `report:${r.id}` } });
  return { ok: true };
}

export async function isMatureAllowed() {
  const user = await requireUser();
  return canSeeMature(user);
}
