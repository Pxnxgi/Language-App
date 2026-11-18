"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

export function Chat({ initial, threadId: initialThread, issue, languageName }: { initial: Msg[]; threadId?: string; issue?: { id: string; original: string; fix: string } | null; languageName: string }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [threadId, setThreadId] = useState(initialThread);
  const [input, setInput] = useState(issue ? `Why is “${issue.original}” wrong here? Why “${issue.fix}”?` : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const [issueId, setIssueId] = useState(issue?.id);
  const router = useRouter();

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setError(null);
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);
    try {
      const res = await fetch("/api/tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: text, threadId, issueId }) });
      if (!res.ok || !res.body) throw new Error((await res.text()) || "The Tutor couldn't reply.");
      setThreadId(res.headers.get("x-thread-id") ?? threadId);
      setIssueId(undefined);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = dec.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: copy[copy.length - 1].content + chunk };
          return copy;
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The Tutor couldn't reply.");
      setMessages((m) => m.slice(0, -1));
    } finally {
      setBusy(false);
      // refresh the "Previous chats" list (a new chat now has a title)
      router.refresh();
    }
  };

  return (
    <div className="flex h-[calc(100dvh-200px)] flex-col gap-3">
      <div className="flex-1 overflow-y-auto rounded-3xl border border-line bg-card p-3" aria-live="polite" aria-label="Conversation" data-testid="chat-log">
        {messages.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-4 text-center text-slate-500">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
              <Icon name="chat" size={24} />
            </span>
            <p>Ask me anything about {languageName}: words, grammar, your recent mistakes — or practise a conversation!</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`my-2 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[85%] rounded-3xl px-4 py-2 whitespace-pre-wrap ${m.role === "user" ? "bg-brand text-card" : "bg-paper-deep"}`} data-role={m.role}>
              {m.content || (busy && i === messages.length - 1 ? "…" : "")}
            </p>
          </div>
        ))}
        <div ref={end} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Message the Tutor
        </label>
        <input id="chat-input" className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything…" maxLength={1000} data-testid="chat-input" />
        <button className="btn-primary" disabled={busy || !input.trim()} aria-label="Send">
          <Icon name="send" size={18} />
        </button>
      </form>
    </div>
  );
}
