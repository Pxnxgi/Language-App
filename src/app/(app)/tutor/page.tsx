import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiEnabled } from "@/lib/ai/client";
import { Chat } from "@/features/tutor/Chat";

export const metadata = { title: "Tutor" };

export default async function TutorPage({ searchParams }: { searchParams: Promise<{ issue?: string; new?: string }> }) {
  const user = await requireUser();
  const { issue: issueId, new: fresh } = await searchParams;
  const languageId = user.activeLangId ?? "es";
  const lang = await db.language.findUniqueOrThrow({ where: { id: languageId } });
  const thread = fresh || issueId ? null : await db.chatThread.findFirst({ where: { userId: user.id, languageId }, orderBy: { createdAt: "desc" }, include: { messages: { orderBy: { createdAt: "asc" }, take: 50 } } });
  const issue = issueId ? await db.feedbackIssue.findFirst({ where: { id: issueId, request: { userId: user.id } } }) : null;
  return (
    <main className="page flex flex-col gap-2 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="h1">💬 {lang.name} Tutor</h1>
        <Link href="/tutor?new=1" className="chip">
          New chat
        </Link>
      </div>
      {!aiEnabled() && <p className="text-xs text-slate-500">Offline mode: short scripted help. Add an LLM key for full conversations.</p>}
      <Chat
        key={thread?.id ?? issueId ?? "new"}
        languageName={lang.name}
        threadId={thread?.id}
        initial={thread?.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })) ?? []}
        issue={issue ? { id: issue.id, original: issue.original, fix: issue.fix } : null}
      />
    </main>
  );
}
