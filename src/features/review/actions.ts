"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { submitReview } from "@/server/progress";
import type { Grade } from "@/lib/srs";

const GRADES: Grade[] = ["again", "hard", "good", "easy"];

export async function reviewCard(cardId: string, grade: Grade) {
  const user = await requireUser();
  if (!GRADES.includes(grade)) throw new Error("Bad grade");
  const next = await submitReview(user.id, cardId, grade);
  revalidatePath("/training");
  return { state: next.state, interval: next.interval };
}
