"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { answerMastery, startMasteryQuiz, submitMasteryQuiz } from "@/server/mastery";
import { topicStateFor } from "@/server/course";

export async function startQuiz(form: FormData) {
  const user = await requireUser();
  const topicId = String(form.get("topicId"));
  if ((await topicStateFor(user.id, topicId, user.placementLevel)) === "LOCKED") redirect(`/topic/${topicId}`);
  const attempt = await startMasteryQuiz(user.id, topicId);
  redirect(`/mastery/${attempt.id}`);
}

export async function answerQuizItem(attemptId: string, exerciseId: string, answer: string) {
  const user = await requireUser();
  const r = await answerMastery(user.id, attemptId, exerciseId, answer);
  return { correct: r.verdict.correct, correctAnswer: r.verdict.correctAnswer, note: r.verdict.note, livesLeft: r.livesLeft, done: r.done };
}

export async function submitQuiz(attemptId: string) {
  const user = await requireUser();
  const out = await submitMasteryQuiz(user.id, attemptId);
  const q = new URLSearchParams();
  if (out.newCosmeticId) q.set("unlocked", out.newCosmeticId);
  redirect(`/mastery/${attemptId}/result${q.size ? `?${q}` : ""}`);
}
