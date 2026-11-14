"use server";

import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { completeLesson, gradeExercise } from "@/server/progress";

export interface CheckResult {
  correct: boolean;
  correctAnswer: string;
  note?: string;
}

/** Grade a lesson answer. Returns only ✅/❌ + the correct answer (no AI explanation). */
export async function checkLessonAnswer(lessonId: string, exerciseId: string, answer: string): Promise<CheckResult> {
  await requireUser();
  const ex = await db.exercise.findFirst({ where: { id: exerciseId, lessonId } });
  if (!ex) throw new Error("Exercise not found in this lesson.");
  const v = await gradeExercise(exerciseId, answer);
  return { correct: v.correct, correctAnswer: v.correctAnswer, note: v.note };
}

/** Practice mode (5-min quiz, drills): any exercise, no lesson progress. */
export async function checkPracticeAnswer(exerciseId: string, answer: string): Promise<CheckResult> {
  await requireUser();
  const v = await gradeExercise(exerciseId, answer);
  return { correct: v.correct, correctAnswer: v.correctAnswer, note: v.note };
}

export async function finishLesson(lessonId: string, correct: number, total: number, wrongExerciseIds: string[]) {
  const user = await requireUser();
  return completeLesson(user.id, lessonId, { correct, total, wrongExerciseIds });
}
