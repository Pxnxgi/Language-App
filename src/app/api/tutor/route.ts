import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { tutorReply, type TutorContext } from "@/lib/ai/services";

const Body = z.object({
  message: z.string().trim().min(1).max(1000),
  threadId: z.string().optional(),
  issueId: z.string().optional(),
});

/** Short title for the chat list, taken from the opening message. */
function chatTitle(message: string): string {
  const one = message.replace(/\s+/g, " ").trim();
  return one.length > 48 ? `${one.slice(0, 47).trimEnd()}…` : one;
}

/** Streaming Tutor chat, scoped to the learner's current language and level. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Not signed in", { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("Bad request", { status: 400 });
  const { message, issueId } = parsed.data;
  const languageId = user.activeLangId ?? "es";

  // rate limit: 60 messages / hour
  const recent = await db.chatMessage.count({ where: { role: "user", thread: { userId: user.id }, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
  if (recent >= 60) return new Response("You've sent a lot of messages this hour — take a short break!", { status: 429 });

  // Chats belong to one course: a thread from another language is never continued here.
  let thread = parsed.data.threadId ? await db.chatThread.findFirst({ where: { id: parsed.data.threadId, userId: user.id, languageId } }) : null;
  thread ??= await db.chatThread.create({ data: { userId: user.id, languageId, title: chatTitle(message) } });
  const history = await db.chatMessage.findMany({ where: { threadId: thread.id }, orderBy: { createdAt: "asc" }, take: 30 });
  await db.chatMessage.create({ data: { threadId: thread.id, role: "user", content: message } });

  const [mistakes, lastLesson, issue] = await Promise.all([
    db.attemptAnswer.findMany({ where: { correct: false, attempt: { userId: user.id } }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.lessonProgress.findFirst({ where: { userId: user.id }, orderBy: { completedAt: "desc" }, include: { lesson: { include: { topic: { include: { tips: true, region: true } } } } } }),
    issueId ? db.feedbackIssue.findFirst({ where: { id: issueId, request: { userId: user.id } } }) : null,
  ]);
  const ctx: TutorContext = {
    languageId,
    level: lastLesson?.lesson.topic.region.level ?? user.placementLevel,
    recentMistakes: mistakes.map((m) => ({ prompt: m.prompt, answer: m.rawAnswer, correct: m.correctAnswer })),
    tips: lastLesson?.lesson.topic.tips.map((t) => ({ title: t.title, body: t.body })) ?? [],
    feedbackIssue: issue ? { original: issue.original, fix: issue.fix, explanation: issue.explanation } : null,
  };
  const turns = [...history.map((h) => ({ role: h.role as "user" | "assistant", content: h.content })), { role: "user" as const, content: message }];

  const encoder = new TextEncoder();
  const threadId = thread.id;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        for await (const chunk of tutorReply(ctx, turns)) {
          full += chunk;
          controller.enqueue(encoder.encode(chunk));
        }
      } catch {
        const msg = "\n(The Tutor is unavailable right now. Please try again in a moment.)";
        full += msg;
        controller.enqueue(encoder.encode(msg));
      }
      await db.chatMessage.create({ data: { threadId, role: "assistant", content: full } });
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "x-thread-id": threadId, "cache-control": "no-store" } });
}
