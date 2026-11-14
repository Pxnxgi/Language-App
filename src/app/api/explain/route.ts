import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import { explainAnswer } from "@/lib/ai/services";

const Body = z.union([
  z.object({ attemptAnswerId: z.string() }),
  z.object({ exerciseId: z.string(), answer: z.string().max(500) }),
]);

/**
 * "Explain this" — the only path to an AI explanation of a wrong answer.
 * For Mastery Quiz answers the explanation is generated once and stored.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  let exerciseId: string;
  let answer: string;
  let attemptAnswerId: string | null = null;
  if ("attemptAnswerId" in parsed.data) {
    const aa = await db.attemptAnswer.findFirst({ where: { id: parsed.data.attemptAnswerId, attempt: { userId: user.id } } });
    if (!aa) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (aa.explanation) return NextResponse.json({ explanation: aa.explanation });
    exerciseId = aa.exerciseId;
    answer = aa.rawAnswer;
    attemptAnswerId = aa.id;
  } else {
    exerciseId = parsed.data.exerciseId;
    answer = parsed.data.answer;
  }
  const ex = await db.exercise.findUnique({ where: { id: exerciseId }, include: { topic: { include: { region: true, tips: true } } } });
  if (!ex) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const tip = ex.topic.tips[0];
  try {
    const explanation = await explainAnswer({
      languageId: ex.topic.region.languageId,
      prompt: ex.prompt,
      learnerAnswer: answer,
      correctAnswer: parseJson<string[]>(ex.answers, [])[0] ?? "",
      tip: tip ? { title: tip.title, body: tip.body } : null,
    });
    if (attemptAnswerId) await db.attemptAnswer.update({ where: { id: attemptAnswerId }, data: { explanation } });
    return NextResponse.json({ explanation });
  } catch {
    return NextResponse.json({ error: "Couldn't get an explanation right now." }, { status: 503 });
  }
}
