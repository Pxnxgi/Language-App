"use client";

import { useState, useTransition } from "react";
import { saveToFlashcards, translateText } from "./actions";
import { speak } from "@/features/exercises/speech";
import { Icon } from "@/components/Icon";

const NAMES: Record<string, string> = { en: "English", es: "Spanish", ja: "Japanese" };
const LOCALE: Record<string, string> = { en: "en-US", es: "es-ES", ja: "ja-JP" };

export function Translator({ courseLang, history }: { courseLang: string; history: { input: string; output: string; sourceLang: string; targetLang: string }[] }) {
  const [from, setFrom] = useState("en");
  const [to, setTo] = useState(courseLang);
  const [text, setText] = useState("");
  const [out, setOut] = useState<{ translation: string; romanization: string | null; offline?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const go = () =>
    start(async () => {
      setError(null);
      setSaved(false);
      const r = await translateText(text, from, to);
      if ("error" in r && r.error) {
        setError(r.error);
        setOut(null);
      } else setOut(r as { translation: string; romanization: string | null; offline?: boolean });
    });

  const target = to === "en" ? from : to; // flashcard language = the non-English side
  const swap = () => {
    setFrom(to);
    setTo(from);
    setOut(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <select aria-label="From language" className="input py-2 text-base" value={from} onChange={(e) => setFrom(e.target.value)}>
          {Object.entries(NAMES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button className="btn-secondary px-3" onClick={swap} aria-label="Swap languages">
          <Icon name="translate" size={18} />
        </button>
        <select aria-label="To language" className="input py-2 text-base" value={to} onChange={(e) => setTo(e.target.value)}>
          {Object.entries(NAMES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <label htmlFor="tr-input" className="sr-only">
        Text to translate
      </label>
      <textarea id="tr-input" className="input min-h-28" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Type in ${NAMES[from]}…`} data-testid="translate-input" />
      <button className="btn-primary" onClick={go} disabled={pending || !text.trim()} data-testid="translate-btn">
        {pending ? "Translating…" : "Translate"}
      </button>
      {error && (
        <p role="alert" className="text-bad">
          {error}
        </p>
      )}
      {out && (
        <div className="card flex flex-col gap-2" data-testid="translation">
          <p className="text-2xl font-bold">{out.translation}</p>
          {out.romanization && <p className="text-slate-500">{out.romanization}</p>}
          {out.offline && <p className="text-xs text-slate-400">Offline dictionary result</p>}
          <div className="flex gap-2">
            <button className="btn-secondary px-3 py-2 text-sm" onClick={() => speak(out.translation, LOCALE[to])}>
              <Icon name="speaker" size={16} /> Listen
            </button>
            <button
              className="btn-secondary px-3 py-2 text-sm"
              disabled={saved || target === "en"}
              onClick={() =>
                start(async () => {
                  const front = to === "en" ? text : out.translation;
                  const back = to === "en" ? out.translation : text;
                  const r = await saveToFlashcards(front, back, target);
                  if (r.ok) setSaved(true);
                })
              }
              data-testid="save-flashcard"
            >
              {saved ? (
                <>
                  <Icon name="check" size={16} /> Saved to flashcards
                </>
              ) : (
                <>
                  <Icon name="cards" size={16} /> Save to flashcards
                </>
              )}
            </button>
          </div>
        </div>
      )}
      {history.length > 0 && (
        <section>
          <h2 className="h2 mt-2">Recent</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {history.map((h, i) => (
              <li key={i} className="rounded-xl bg-card p-2">
                <span className="text-slate-500">{h.input}</span> → <span className="font-semibold">{h.output}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
