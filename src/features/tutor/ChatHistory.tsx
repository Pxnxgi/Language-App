"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

export interface ChatSummary {
  id: string;
  title: string;
  createdAt: string;
  messages: number;
}

function when(iso: string): string {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 1 && new Date().toDateString() === d.toDateString()) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** "Previous chats" button + panel listing this course's earlier conversations. */
export function ChatHistory({ threads, currentId }: { threads: ChatSummary[]; currentId: string | null }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        className="chip"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        data-testid="chat-history-toggle"
      >
        <Icon name="history" size={15} /> Previous chats
      </button>
      {open && (
        <div
          id={panelId}
          data-testid="chat-history"
          className="animate-rise absolute top-full right-0 z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-[1.25rem] border border-line bg-card p-2 shadow-[var(--shadow-lift)]"
        >
          <p className="eyebrow px-2 pt-1 pb-1.5">Previous chats</p>
          {threads.length === 0 ? (
            <p className="px-2 pb-2 text-sm text-muted">No chats yet in this course. Start one below.</p>
          ) : (
            <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
              {threads.map((t) => {
                const current = t.id === currentId;
                return (
                  <li key={t.id}>
                    <Link
                      href={`/tutor?thread=${t.id}`}
                      onClick={() => setOpen(false)}
                      aria-current={current ? "true" : undefined}
                      data-testid={`chat-thread-${t.id}`}
                      className={`flex items-center gap-2 rounded-xl px-2 py-2 transition ${current ? "bg-brand-soft text-brand-dark" : "hover:bg-paper"}`}
                    >
                      <Icon name="chat" size={16} className="text-muted" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{t.title}</span>
                        <span className="block text-xs text-muted">
                          {when(t.createdAt)} · {t.messages} messages
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
