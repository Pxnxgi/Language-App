"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { ExerciseDTO } from "@/server/course";
import { ExerciseView, type AnswerState } from "./ExerciseView";
import { ExplainButton } from "./ExplainButton";
import { WritingCoach } from "./WritingCoach";
import { checkLessonAnswer, checkPracticeAnswer, finishLesson } from "@/features/lesson/actions";
import { answerQuizItem, submitQuiz } from "@/features/mastery/actions";

type Mode = "lesson" | "practice" | "mastery";

interface Verdict {
  correct: boolean;
  correctAnswer: string;
  note?: string;
}

export function Player(props: {
  mode: Mode;
  exercises: ExerciseDTO[];
  locale: string;
  spaceless: boolean;
  languageId: string;
  lessonId?: string;
  attemptId?: string;
  initialLives?: number;
  exitHref: string;
  title: string;
}) {
  const { mode, exercises, locale, spaceless, languageId, exitHref } = props;
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState<AnswerState>({ answer: "", ready: false });
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [results, setResults] = useState<{ id: string; correct: boolean; skipped?: boolean }[]>([]);
  const [lives, setLives] = useState(props.initialLives ?? 3);
  const [quizDone, setQuizDone] = useState(false);
  const [summary, setSummary] = useState<{ xp: number; streak: number; accuracy: number } | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const ex = exercises[idx];
  const continueRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (verdict) continueRef.current?.focus();
  }, [verdict]);
  const onChange = useCallback((s: AnswerState) => setAnswer(s), []);
  const freeText = ex && (ex.type === "WRITE" || ex.type === "SUMMARIZE");

  const check = () =>
    start(async () => {
      setError(null);
      try {
        if (mode === "mastery") {
          const r = await answerQuizItem(props.attemptId!, ex.id, answer.answer);
          setVerdict(r);
          setLives(r.livesLeft);
          setResults((x) => [...x, { id: ex.id, correct: r.correct }]);
          if (r.done) setQuizDone(true);
        } else {
          const r = mode === "lesson" ? await checkLessonAnswer(props.lessonId!, ex.id, answer.answer) : await checkPracticeAnswer(ex.id, answer.answer);
          setVerdict(r);
          setResults((x) => [...x, { id: ex.id, correct: r.correct }]);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong. Check your connection and try again.");
      }
    });

  const finish = (all: typeof results) =>
    start(async () => {
      if (mode === "mastery") {
        await submitQuiz(props.attemptId!);
        return;
      }
      const graded = all.filter((r) => !r.skipped);
      if (mode === "lesson") {
        const r = await finishLesson(props.lessonId!, graded.filter((r) => r.correct).length, graded.length, graded.filter((r) => !r.correct).map((r) => r.id));
        setSummary(r);
      } else {
        const c = graded.filter((r) => r.correct).length;
        setSummary({ xp: 0, streak: 0, accuracy: graded.length ? c / graded.length : 1 });
      }
    });

  const next = () => {
    setVerdict(null);
    setAnswer({ answer: "", ready: false });
    if (quizDone || idx + 1 >= exercises.length) finish(results);
    else setIdx(idx + 1);
  };

  const skip = () => {
    const all = [...results, { id: ex.id, correct: true, skipped: true }];
    setResults(all);
    setVerdict(null);
    setAnswer({ answer: "", ready: false });
    if (idx + 1 >= exercises.length) finish(all);
    else setIdx(idx + 1);
  };

  if (summary) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" data-testid="lesson-complete">
        <p className="animate-pop text-7xl">🎉</p>
        <h1 className="h1">{mode === "lesson" ? "Lesson complete!" : "Practice complete!"}</h1>
        <div className="grid w-full grid-cols-3 gap-2">
          <div className="card">
            <p className="text-2xl font-black">{Math.round(summary.accuracy * 100)}%</p>
            <p className="text-xs text-slate-500">accuracy</p>
          </div>
          <div className="card">
            <p className="text-2xl font-black">+{summary.xp}</p>
            <p className="text-xs text-slate-500">XP</p>
          </div>
          <div className="card">
            <p className="text-2xl font-black">🔥 {summary.streak}</p>
            <p className="text-xs text-slate-500">streak</p>
          </div>
        </div>
        <Link href={exitHref} className="btn-primary w-full">
          Continue
        </Link>
      </div>
    );
  }

  if (!ex) return <p className="py-10 text-center">No exercises here yet.</p>;
  const progress = (idx + (verdict ? 1 : 0)) / exercises.length;
  const showCoachAfter = verdict && mode !== "mastery" && ex.type === "TYPE_TRANSLATION" && ex.answerLang === languageId;

  return (
    <div className="flex min-h-[calc(100dvh-140px)] flex-col gap-4">
      <div className="flex items-center gap-3">
        <Link href={exitHref} aria-label="Quit" className="text-2xl text-slate-400">
          ✕
        </Link>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={idx + (verdict ? 1 : 0)} aria-label="Progress">
          <div className="h-full rounded-full bg-good transition-all" style={{ width: `${progress * 100}%` }} />
        </div>
        {mode === "mastery" && (
          <span className="font-bold text-bad" aria-label={`${lives} lives left`} data-testid="lives">
            {"❤️".repeat(lives)}
            {"🤍".repeat(Math.max(0, (props.initialLives ?? 3) - lives))}
          </span>
        )}
      </div>
      {mode === "mastery" && idx === 0 && !verdict && <p className="rounded-2xl bg-amber-50 p-2 text-center text-sm font-semibold">Mastery Quiz: no hints, no Help me!</p>}

      <div className="flex-1" key={ex.id} data-exercise-id={ex.id} data-type={ex.type}>
        <ExerciseView ex={ex} mode={mode} locale={locale} spaceless={spaceless} locked={Boolean(verdict) || pending} onChange={onChange} />
        {freeText && mode !== "mastery" && (
          <div className="mt-3">
            <WritingCoach text={answer.answer} context={`exercise:${ex.id}`} exerciseId={ex.id} />
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-bad">
          {error}
        </p>
      )}

      {verdict ? (
        <div
          className={`sticky bottom-20 rounded-3xl p-4 ${verdict.correct ? "bg-green-100" : "bg-red-100"}`}
          role="status"
          aria-live="assertive"
          data-testid="verdict"
          data-correct={verdict.correct}
        >
          <p className={`text-lg font-extrabold ${verdict.correct ? "text-good" : "text-bad"}`}>{verdict.correct ? "✅ Correct!" : "❌ Not quite"}</p>
          {!verdict.correct && verdict.correctAnswer && (
            <div className="mt-1 grid gap-1 text-sm">
              {answer.answer && answer.answer !== "*" && (
                <p>
                  Your answer: <span className="font-semibold">{answer.answer}</span>
                </p>
              )}
              <p>
                Correct answer: <span className="font-bold" data-testid="correct-answer">{verdict.correctAnswer}</span>
              </p>
            </div>
          )}
          {verdict.note && <p className="mt-1 text-sm">{verdict.note}</p>}
          {!verdict.correct && mode !== "mastery" && <ExplainButton exerciseId={ex.id} answer={answer.answer} />}
          {showCoachAfter && (
            <div className="mt-2">
              <WritingCoach text={answer.answer} context={`exercise:${ex.id}`} exerciseId={ex.id} />
            </div>
          )}
          {quizDone && lives === 0 && <p className="mt-2 font-semibold">Out of lives — the quiz ends here.</p>}
          <button className={`mt-3 w-full ${verdict.correct ? "btn-primary" : "btn-danger"}`} onClick={next} disabled={pending} data-testid="continue" ref={continueRef}>
            {quizDone || idx + 1 >= exercises.length ? (mode === "mastery" ? "See results" : "Finish") : "Continue"}
          </button>
        </div>
      ) : (
        <div className="sticky bottom-20 flex gap-2">
          {ex.type === "SPEAK" && mode !== "mastery" && (
            <button className="btn-secondary" onClick={skip} disabled={pending}>
              Can’t speak now
            </button>
          )}
          <button className="btn-primary flex-1" onClick={check} disabled={!answer.ready || pending} data-testid="check">
            {pending ? "Checking…" : freeText ? "Submit" : "Check"}
          </button>
        </div>
      )}
    </div>
  );
}
