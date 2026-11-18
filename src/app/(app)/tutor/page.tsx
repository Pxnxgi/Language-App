import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiEnabled } from "@/lib/ai/client";
import { Chat } from "@/features/tutor/Chat";
import { ChatHistory } from "@/features/tutor/ChatHistory";
import { AssistTabs } from "@/features/shell/AssistTabs";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Chat" };

export default async function TutorPage({ searchParams }: { searchParams: Promise<{ issue?: string; new?: string; thread?: string }> }) {
  const user = await requireUser();
  const { issue: issueId, new: fresh, thread: threadParam } = await searchParams;
  const languageId = user.activeLangId ?? "es";
  const lang = await db.language.findUniqueOrThrow({ where: { id: languageId } });
  // Chats are per course: only this language's threads are listed or opened.
  const scope = { userId: user.id, languageId, messages: { some: {} } };
  const withMessages = { messages: { orderBy: { createdAt: "asc" as const }, take: 50 } };
  const thread =
    fresh || issueId
      ? null
      : threadParam
        ? await db.chatThread.findFirst({ where: { ...scope, id: threadParam }, include: withMessages })
        : await db.chatThread.findFirst({ where: scope, orderBy: { createdAt: "desc" }, include: withMessages });
  const [issue, threads] = await Promise.all([
    issueId ? db.feedbackIssue.findFirst({ where: { id: issueId, request: { userId: user.id } } }) : null,
    db.chatThread.findMany({
      where: scope,
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, title: true, createdAt: true, _count: { select: { messages: true } } },
    }),
  ]);
  return (
    <main className="page flex flex-col gap-3 pb-24">
      <AssistTabs active="tutor" />
      <div className="flex items-center justify-end gap-2">
        <ChatHistory
          currentId={thread?.id ?? null}
          threads={threads.map((t) => ({ id: t.id, title: t.title, createdAt: t.createdAt.toISOString(), messages: t._count.messages }))}
        />
        <Link href="/tutor?new=1" className="chip" data-testid="new-chat">
          <Icon name="plus" size={15} /> New chat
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
