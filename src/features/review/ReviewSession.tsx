"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { reviewCard } from "./actions";
import { AudioButton } from "@/features/exercises/ExerciseView";

export interface ReviewCardDTO {
  id: string;
  front: string;
  back: string;
  state: string;
}

const STATE_LABEL: Record<string, string> = { NEW: "New", FADING: "Fading", REINFORCING: "Reinforcing", MASTERED: "Mastered" };

/** Spaced-repetition review: flip, then grade Again / Hard / Good / Easy. */
export function ReviewSession({ cards: initialCards, locale, schedule = true }: { cards: ReviewCardDTO[]; locale: string; schedule?: boolean }) {
  // Freeze the queue for this session so a server refresh can't reshuffle it.
  const [cards] = useState(initialCards);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);
  const [pending, start] = useTransition();
  const card = cards[i];

  if (!card) {
    return (
      <div className="card flex flex-col items-center gap-3 text-center" data-testid="review-done">
        <p className="text-5xl">🏁</p>
        <h2 className="h1">{cards.length ? "Review complete!" : "Nothing due right now"}</h2>
        <p className="text-slate-600">{cards.length ? `You reviewed ${done} cards.` : "Come back later — your cards are resting."}</p>
        <Link href="/training" className="btn-primary w-full">
          Back to Training Grounds
        </Link>
      </div>
    );
  }

  const grade = (g: "again" | "hard" | "good" | "easy") =>
    start(async () => {
      if (schedule) await reviewCard(card.id, g);
      setDone((d) => d + 1);
      setFlipped(false);
      setI((x) => x + 1);
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-500" aria-live="polite">
        Card {i + 1} of {cards.length} · <span className="chip text-xs">{STATE_LABEL[card.state] ?? card.state}</span>
      </p>
      <button
        type="button"
        className="card flex min-h-56 flex-col items-center justify-center gap-3 text-center"
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? "Hide answer" : "Show answer"}
        data-testid="flashcard"
      >
        <span className="text-3xl font-black">{card.front}</span>
        {flipped ? <span className="text-xl text-brand-dark" data-testid="flashcard-back">{card.back}</span> : <span className="text-sm text-slate-400">Tap to reveal</span>}
      </button>
      <AudioButton text={card.front} locale={locale} />
      {flipped && (
        <div className="grid grid-cols-4 gap-2">
          {(["again", "hard", "good", "easy"] as const).map((g) => (
            <button key={g} className={g === "again" ? "btn-danger px-2" : g === "good" ? "btn-primary px-2" : "btn-secondary px-2"} disabled={pending} onClick={() => grade(g)} data-testid={`grade-${g}`}>
              {g[0].toUpperCase() + g.slice(1)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
