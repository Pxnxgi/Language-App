import { ExplainButton } from "@/features/exercises/ExplainButton";

export interface AnswerRow {
  id: string;
  prompt: string;
  rawAnswer: string;
  correct: boolean;
  correctAnswer: string;
  explanation: string | null;
  flagged: boolean;
}

/**
 * ✅/❌ list. Wrong answers show the learner's answer next to the correct one.
 * An AI explanation only appears after tapping "Explain this" (or if one was
 * already requested earlier and stored).
 */
export function AnswerList({ rows }: { rows: AnswerRow[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {rows.map((a) => (
        <li key={a.id} className={`card ${a.correct ? "" : "border-red-200"}`} data-testid="answer-row" data-correct={a.correct}>
          <p className="font-semibold">
            <span aria-label={a.correct ? "correct" : "wrong"}>{a.correct ? "✅" : "❌"}</span> {a.prompt}
          </p>
          <p className="text-sm">
            Your answer: <span className={a.correct ? "text-good" : "text-bad line-through"}>{a.rawAnswer || "(blank)"}</span>
            {a.flagged && <span className="chip ml-1 text-xs">accepted, under review</span>}
          </p>
          {!a.correct && (
            <>
              <p className="text-sm">
                Correct answer: <strong>{a.correctAnswer}</strong>
              </p>
              {a.explanation ? <p className="mt-2 rounded-2xl bg-sky-50 p-3 text-sm">🤖 {a.explanation}</p> : <ExplainButton attemptAnswerId={a.id} />}
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
