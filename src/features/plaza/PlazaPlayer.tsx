"use client";

import { useState, useTransition } from "react";
import { finishPlazaQuiz, gradePlazaItem, rateQuiz, reportContent } from "./actions";
import { seededShuffle } from "@/lib/content/generator";

export interface PlazaItemDTO {
  id: string;
  type: string;
  prompt: string;
  options: string[];
}

export function PlazaPlayer({ quizId, items, myRating }: { quizId: string; items: PlazaItemDTO[]; myRating: number | null }) {
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<{ correct: boolean; correctAnswer: string } | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [stars, setStars] = useState(myRating ?? 0);
  const [reported, setReported] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [pending, start] = useTransition();
  const item = items[i];

  const check = () =>
    start(async () => {
      const r = await gradePlazaItem(item.id, answer);
      setVerdict(r);
      if (r.correct) setScore((s) => s + 1);
    });
  const next = () => {
    setVerdict(null);
    setAnswer("");
    if (i + 1 >= items.length) {
      setFinished(true);
      start(() => finishPlazaQuiz(quizId, score / items.length));
    } else setI(i + 1);
  };

  const reportBox = (
    <div className="card flex flex-col gap-2">
      {reported ? (
        <p className="text-good" role="status">
          Thanks — a moderator will review it.
        </p>
      ) : reportOpen ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            start(async () => {
              await reportContent({ targetType: "PLAZA_QUIZ", targetId: quizId, reason: String(f.get("reason")) as "OTHER", details: String(f.get("details") ?? "") });
              setReported(true);
            });
          }}
        >
          <label htmlFor="reason" className="font-semibold">
            Why are you reporting this quiz?
          </label>
          <select id="reason" name="reason" className="input text-base">
            <option value="WRONG_ANSWER">Wrong answer</option>
            <option value="OFFENSIVE">Offensive content</option>
            <option value="MATURE_UNLABELED">Mature but not labelled</option>
            <option value="SPAM">Spam</option>
            <option value="OTHER">Other</option>
          </select>
          <label htmlFor="details" className="sr-only">
            Details
          </label>
          <textarea id="details" name="details" className="input text-base" maxLength={500} placeholder="Details (optional)" />
          <button className="btn-danger" disabled={pending}>
            Send report
          </button>
        </form>
      ) : (
        <button className="btn-ghost text-sm" onClick={() => setReportOpen(true)} data-testid="report-btn">
          🚩 Report this quiz
        </button>
      )}
    </div>
  );

  if (finished) {
    return (
      <div className="flex flex-col gap-3">
        <div className="card text-center" data-testid="plaza-done">
          <p className="text-5xl">🎊</p>
          <p className="h1">
            {score}/{items.length} correct
          </p>
        </div>
        <div className="card text-center">
          <p className="font-semibold">Rate this quiz</p>
          <div className="flex justify-center gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                role="radio"
                aria-checked={stars === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                className="text-3xl"
                onClick={() => {
                  setStars(n);
                  start(() => rateQuiz(quizId, n));
                }}
                data-testid={`star-${n}`}
              >
                {n <= stars ? "★" : "☆"}
              </button>
            ))}
          </div>
        </div>
        {reportBox}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-500">
        Question {i + 1} of {items.length}
      </p>
      <h2 className="text-xl font-bold">{item.prompt}</h2>
      {item.type === "MULTIPLE_CHOICE" ? (
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Choices">
          {seededShuffle(item.options, item.id).map((o) => (
            <button key={o} role="radio" aria-checked={answer === o} className="option" disabled={Boolean(verdict)} onClick={() => setAnswer(o)}>
              {o}
            </button>
          ))}
        </div>
      ) : (
        <>
          <label htmlFor="plaza-answer" className="sr-only">
            Your answer
          </label>
          <input id="plaza-answer" className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={Boolean(verdict)} data-testid="plaza-answer" />
        </>
      )}
      {verdict ? (
        <div className={`rounded-3xl p-4 ${verdict.correct ? "bg-green-100" : "bg-red-100"}`} role="status">
          <p className="font-extrabold">{verdict.correct ? "✅ Correct!" : "❌ Not quite"}</p>
          {!verdict.correct && <p className="text-sm">Correct answer: {verdict.correctAnswer}</p>}
          <button className="btn-primary mt-2 w-full" onClick={next}>
            Continue
          </button>
        </div>
      ) : (
        <button className="btn-primary" disabled={!answer.trim() || pending} onClick={check} data-testid="plaza-check">
          Check
        </button>
      )}
      {reportBox}
    </div>
  );
}
