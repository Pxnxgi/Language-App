import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import { RateLimitedError, requestWritingFeedback } from "@/lib/feedback";

const Body = z.object({
  text: z.string().max(2000),
  context: z.string().max(100),
  exerciseId: z.string().optional(),
  languageId: z.string().optional(),
  wantMoreNatural: z.boolean().optional(),
});

/** Writing Coach — only ever called when the learner taps "Get feedback". */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const b = parsed.data;

  let languageId = b.languageId ?? user.activeLangId ?? "es";
  let sourceText: string | null = null;
  let keyPoints: string[] | undefined;
  let topicId: string | null = null;
  let level = "BEGINNER";
  if (b.exerciseId) {
    const ex = await db.exercise.findUnique({ where: { id: b.exerciseId }, include: { topic: { include: { region: true } } } });
    if (ex) {
      languageId = ex.topic.region.languageId;
      topicId = ex.topicId;
      level = ex.topic.region.level;
      if (ex.type === "SUMMARIZE") {
        sourceText = ex.sourceText;
        keyPoints = parseJson<string[]>(ex.answers, []);
      }
    }
  }
  try {
    const result = await requestWritingFeedback({
      userId: user.id,
      languageId,
      context: b.context,
      text: b.text,
      sourceText,
      keyPoints,
      topicId,
      learnerLevel: level,
      nativeLang: user.nativeLang,
      wantMoreNatural: b.wantMoreNatural,
    });
    return NextResponse.json(result);
  } catch (e) {
    const status = e instanceof RateLimitedError ? 429 : 400;
    return NextResponse.json({ error: e instanceof Error ? e.message : "Feedback failed" }, { status });
  }
}
