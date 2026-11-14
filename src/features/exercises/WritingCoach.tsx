"use client";

import Link from "next/link";
import { useState } from "react";
import type { FeedbackResult, FeedbackIssueOut } from "@/lib/feedback/schema";
import { CATEGORY_LABEL } from "@/lib/feedback/schema";

/**
 * On-demand Writing Coach. Nothing is sent until the learner taps
 * "Get feedback"; results show colour-coded underlines per category.
 */
export function WritingCoach({
  text,
  context,
  exerciseId,
  languageId,
  disabled,
}: {
  text: string;
  context: string;
  exerciseId?: string;
  languageId?: string;
  disabled?: boolean;
}) {
  const [result, setResult] = useState<FeedbackResult | null>(null);
  const [forText, setForText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<"yours" | "corrected">("yours");
  const [open, setOpen] = useState<number | null>(null);
  const [natural, setNatural] = useState<string | null | undefined>(undefined);

  const run = async (wantMoreNatural = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, context, exerciseId, languageId, wantMoreNatural }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Feedback failed");
      if (wantMoreNatural) setNatural(j.moreNatural ?? null);
      else {
        setResult(j);
        setForText(text);
        setOpen(null);
        setView("yours");
        setNatural(undefined);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Feedback failed");
    } finally {
      setLoading(false);
    }
  };

  const stale = result && forText !== text;

  return (
    <div className="flex flex-col gap-2">
      <button type="button" className="btn-secondary text-sm" onClick={() => run()} disabled={disabled || loading || !text.trim()} data-testid="get-feedback">
        {loading ? "Checking your writing…" : stale ? "✍️ Get feedback again" : "✍️ Get feedback"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
      {result && !stale && (
        <section className="card flex flex-col gap-3" aria-label="Writing feedback" data-testid="feedback-panel">
          {result.noErrors ? (
            <p className="font-semibold text-good">✅ No errors found — nice writing!</p>
          ) : (
            <>
              <div role="tablist" aria-label="Text view" className="flex gap-2">
                <button role="tab" aria-selected={view === "yours"} className="chip aria-selected:bg-brand aria-selected:text-white" onClick={() => setView("yours")}>
                  Your text
                </button>
                <button role="tab" aria-selected={view === "corrected"} className="chip aria-selected:bg-brand aria-selected:text-white" onClick={() => setView("corrected")}>
                  Corrected
                </button>
              </div>
              {view === "yours" ? (
                <p className="text-lg leading-loose" data-testid="feedback-text">
                  <Underlined text={forText} issues={result.issues} onOpen={setOpen} open={open} />
                </p>
              ) : (
                <p className="text-lg leading-loose" data-testid="corrected-text">
                  {result.correctedText}
                </p>
              )}
              <Legend issues={result.issues} />
              {open !== null && result.issues[open] && <IssueCard issue={result.issues[open]} onClose={() => setOpen(null)} />}
            </>
          )}
          {result.contentNotes.length > 0 && (
            <div>
              <h4 className="font-bold">Summary check</h4>
              <ul className="list-disc pl-5 text-sm">
                {result.contentNotes.map((n, i) => (
                  <li key={i} data-kind={n.kind}>
                    {n.text}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!result.noErrors &&
            (natural === undefined ? (
              <button type="button" className="btn-ghost self-start text-sm" onClick={() => run(true)} disabled={loading}>
                Show a more natural version
              </button>
            ) : (
              <p className="rounded-2xl bg-slate-50 p-3 text-sm">{natural ?? "A more natural version needs the online AI coach (no LLM key configured)."}</p>
            ))}
        </section>
      )}
    </div>
  );
}

function Underlined({ text, issues, onOpen, open }: { text: string; issues: FeedbackIssueOut[]; onOpen: (i: number) => void; open: number | null }) {
  const sorted = issues.map((iss, idx) => ({ iss, idx })).sort((a, b) => a.iss.start - b.iss.start);
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const { iss, idx } of sorted) {
    if (iss.start > pos) out.push(text.slice(pos, iss.start));
    out.push(
      <button
        key={idx}
        type="button"
        onClick={() => onOpen(idx)}
        aria-expanded={open === idx}
        aria-label={`${CATEGORY_LABEL[iss.category]} issue: ${iss.original}`}
        data-category={iss.category}
        data-subcategory={iss.subcategory}
        className={`cat-${iss.category} rounded px-0.5 underline decoration-wavy decoration-2 underline-offset-4`}
      >
        {text.slice(iss.start, iss.end)}
      </button>,
    );
    pos = iss.end;
  }
  out.push(text.slice(pos));
  return <>{out}</>;
}

function Legend({ issues }: { issues: FeedbackIssueOut[] }) {
  const cats = [...new Set(issues.map((i) => i.category))];
  return (
    <ul className="flex flex-wrap gap-2 text-xs" aria-label="Categories">
      {cats.map((c) => (
        <li key={c} className={`cat-${c} rounded-full px-2 py-0.5 font-semibold`}>
          {CATEGORY_LABEL[c]} ({issues.filter((i) => i.category === c).length})
        </li>
      ))}
    </ul>
  );
}

function IssueCard({ issue, onClose }: { issue: FeedbackIssueOut; onClose: () => void }) {
  return (
    <div className={`rounded-2xl border-2 p-3 cat-${issue.category}`} role="dialog" aria-label="Mistake details" data-testid="issue-card">
      <div className="flex items-start justify-between">
        <p className="text-xs font-bold tracking-wide uppercase">
          {CATEGORY_LABEL[issue.category]} · {issue.subcategory.replace(/_/g, " ")}
        </p>
        <button type="button" onClick={onClose} aria-label="Close" className="px-2 font-bold">
          ×
        </button>
      </div>
      <p className="mt-1">
        <span className="line-through">{issue.original}</span> → <strong>{issue.fix}</strong>
      </p>
      <p className="mt-1 text-sm">{issue.explanation}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {issue.tipId && issue.tipTopicId && (
          <Link className="chip bg-white" href={`/topic/${issue.tipTopicId}#tip-${issue.tipId}`} data-testid="learn-more">
            📘 Learn more{issue.tipTitle ? `: ${issue.tipTitle}` : ""}
          </Link>
        )}
        {issue.id && (
          <Link className="chip bg-white" href={`/tutor?issue=${issue.id}`}>
            💬 Ask the Tutor
          </Link>
        )}
      </div>
    </div>
  );
}
