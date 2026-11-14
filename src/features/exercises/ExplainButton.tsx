"use client";

import { useState } from "react";

/**
 * The ONLY way to get an AI explanation of a wrong answer. Nothing is fetched
 * or pre-loaded until the learner taps the button.
 */
export function ExplainButton(props: { attemptAnswerId: string } | { exerciseId: string; answer: string }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [text, setText] = useState("");
  const load = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/explain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(props) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setText(j.explanation);
      setState("done");
    } catch {
      setState("error");
    }
  };
  if (state === "done")
    return (
      <p className="mt-2 rounded-2xl bg-sky-50 p-3 text-sm" data-testid="explanation">
        🤖 {text}
      </p>
    );
  return (
    <button type="button" className="btn-ghost mt-1 text-sm" onClick={load} disabled={state === "loading"} data-testid="explain-btn">
      {state === "loading" ? "Thinking…" : state === "error" ? "Try again: Explain this" : "💡 Explain this"}
    </button>
  );
}
