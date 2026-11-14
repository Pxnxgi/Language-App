"use client";

import { useEffect, useMemo, useState } from "react";
import type { ExerciseDTO } from "@/server/course";
import { seededShuffle } from "@/lib/content/generator";
import { speak, useSpeechRecognition } from "./speech";
import { useSettings } from "./settings-store";

export interface AnswerState {
  answer: string;
  ready: boolean;
}

interface Props {
  ex: ExerciseDTO;
  mode: "lesson" | "practice" | "mastery";
  locale: string;
  spaceless: boolean;
  locked: boolean;
  onChange: (s: AnswerState) => void;
}

const TITLES: Record<string, string> = {
  PICTURE_SELECT: "Select the correct picture",
  TAP_PAIRS: "Tap the matching pairs",
  LISTEN_TAP: "Tap what you hear",
  MISSING_WORD: "Select the missing word",
  WORD_BANK: "Translate this sentence",
  TYPE_TRANSLATION: "Write this in",
  SPEAK: "Speak this sentence",
  CHARACTER_DRILL: "What sound does this character make?",
  WRITE: "Write",
  SUMMARIZE: "Read and summarize",
};

export function AudioButton({ text, locale, size = "md" }: { text: string; locale: string; size?: "md" | "lg" }) {
  const { captions } = useSettings();
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={`btn-primary ${size === "lg" ? "h-20 w-20 text-4xl" : "h-11 w-11 p-0 text-xl"}`}
          aria-label="Play audio"
          onClick={() => speak(text, locale)}
        >
          🔊
        </button>
        <button type="button" className="chip" onClick={() => speak(text, locale, 0.6)} aria-label="Play slowly">
          🐢
        </button>
        {captions && (
          <button type="button" className="chip" onClick={() => setShown((s) => !s)} aria-expanded={shown}>
            CC
          </button>
        )}
      </div>
      {captions && shown && (
        <p className="rounded-xl bg-slate-100 px-2 py-1 text-sm" aria-live="polite">
          {text}
        </p>
      )}
    </div>
  );
}

export function ExerciseView({ ex, mode, locale, spaceless, locked, onChange }: Props) {
  const title = TITLES[ex.type] ?? "Exercise";
  const langName = locale.startsWith("ja") ? "Japanese" : locale.startsWith("es") ? "Spanish" : "the target language";
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-extrabold">
        {ex.type === "TYPE_TRANSLATION" ? `${title} ${ex.answerLang === "en" ? "English" : langName}` : title}
      </h2>
      <Body ex={ex} mode={mode} locale={locale} spaceless={spaceless} locked={locked} onChange={onChange} />
    </div>
  );
}

function Body(p: Props) {
  const { ex } = p;
  switch (ex.type) {
    case "PICTURE_SELECT":
      return <Choice {...p} header={<PromptWithAudio text={ex.prompt} locale={p.locale} />} grid />;
    case "LISTEN_TAP":
      return <Choice {...p} header={<AudioButton text={ex.audioText ?? ""} locale={p.locale} size="lg" />} />;
    case "MISSING_WORD": {
      const [sentence, hint] = ex.prompt.split("\n");
      return (
        <Choice
          {...p}
          header={
            <div>
              <p className="text-2xl font-bold">{sentence}</p>
              {hint && <p className="text-slate-500">{hint}</p>}
            </div>
          }
        />
      );
    }
    case "CHARACTER_DRILL":
      return p.mode === "mastery" ? (
        <TypeAnswer {...p} header={<p className="text-center text-7xl">{ex.prompt}</p>} placeholder="Type the romaji" />
      ) : (
        <Choice {...p} header={<div className="flex flex-col items-center gap-2"><p className="text-7xl">{ex.prompt}</p>{ex.audioText && <AudioButton text={ex.audioText} locale={p.locale} />}</div>} grid />
      );
    case "TAP_PAIRS":
      return <Pairs {...p} />;
    case "WORD_BANK":
      return <WordBank {...p} tiles={ex.tiles ?? []} header={<p className="text-xl font-semibold">{ex.prompt}</p>} />;
    case "TYPE_TRANSLATION":
      return <TypeOrHelp {...p} />;
    case "SPEAK":
      return <Speak {...p} />;
    case "WRITE":
      return <FreeText {...p} header={<p className="text-lg">{ex.prompt}</p>} />;
    case "SUMMARIZE":
      return (
        <FreeText
          {...p}
          header={
            <div className="flex flex-col gap-2">
              <p className="text-slate-600">{ex.prompt}</p>
              <blockquote className="rounded-2xl bg-amber-50 p-4 text-lg leading-relaxed" data-testid="source-text">
                {ex.sourceText}
              </blockquote>
              {ex.sourceText && <AudioButton text={ex.sourceText} locale={p.locale} />}
            </div>
          }
        />
      );
    default:
      return <p>Unsupported exercise.</p>;
  }
}

function PromptWithAudio({ text, locale }: { text: string; locale: string }) {
  return (
    <div className="flex items-center gap-3">
      <p className="text-2xl font-bold">{text}</p>
      <AudioButton text={text} locale={locale} />
    </div>
  );
}

function Choice({ ex, locked, onChange, header, grid }: Props & { header: React.ReactNode; grid?: boolean }) {
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    onChange({ answer: sel ?? "", ready: sel !== null });
  }, [sel, onChange]);
  const big = ex.type === "PICTURE_SELECT";
  return (
    <div className="flex flex-col gap-4">
      {header}
      <div className={grid ? "grid grid-cols-2 gap-3" : "flex flex-col gap-2"} role="radiogroup" aria-label="Choices">
        {(ex.options ?? []).map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={sel === o}
            disabled={locked}
            className={`option ${big ? "py-6 text-center text-6xl" : ""}`}
            onClick={() => setSel(o)}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Pairs({ ex, locked, onChange }: Props) {
  const pairs = useMemo(() => ex.pairs ?? [], [ex.pairs]);
  const left = useMemo(() => seededShuffle(pairs.map((p) => p[0]), ex.id + "L"), [pairs, ex.id]);
  const right = useMemo(() => seededShuffle(pairs.map((p) => p[1]), ex.id + "R"), [pairs, ex.id]);
  const [pickL, setPickL] = useState<string | null>(null);
  const [pickR, setPickR] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrongFlash, setWrongFlash] = useState(false);

  useEffect(() => {
    if (pickL && pickR) {
      const ok = pairs.some(([a, b]) => a === pickL && b === pickR);
      if (ok) setMatched((m) => new Set(m).add(pickL));
      else {
        setWrongFlash(true);
        setTimeout(() => setWrongFlash(false), 500);
      }
      setPickL(null);
      setPickR(null);
    }
  }, [pickL, pickR, pairs]);

  useEffect(() => {
    onChange({ answer: matched.size === pairs.length ? "*" : "", ready: matched.size === pairs.length });
  }, [matched, pairs.length, onChange]);
  const rightMatched = (r: string) => pairs.some(([a, b]) => b === r && matched.has(a));

  return (
    <div className={`grid grid-cols-2 gap-3 ${wrongFlash ? "animate-pulse" : ""}`}>
      <div className="flex flex-col gap-2">
        {left.map((l) => (
          <button key={l} type="button" className="option text-center" aria-pressed={pickL === l} disabled={locked || matched.has(l)} onClick={() => setPickL(l)} data-pair-left={l}>
            {matched.has(l) ? "✓ " : ""}
            {l}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {right.map((r) => (
          <button key={r} type="button" className="option text-center" aria-pressed={pickR === r} disabled={locked || rightMatched(r)} onClick={() => setPickR(r)} data-pair-right={r}>
            {rightMatched(r) ? "✓ " : ""}
            {r}
          </button>
        ))}
      </div>
      {wrongFlash && (
        <p role="status" className="col-span-2 text-center text-bad">
          Not a pair — try again
        </p>
      )}
    </div>
  );
}

function WordBank({ ex, locked, onChange, spaceless, tiles, header }: Props & { tiles: string[]; header: React.ReactNode }) {
  const [chosen, setChosen] = useState<number[]>([]);
  const joiner = spaceless && ex.answerLang !== "en" ? "" : " ";
  useEffect(() => {
    onChange({ answer: chosen.map((i) => tiles[i]).join(joiner), ready: chosen.length > 0 });
  }, [chosen, tiles, joiner, onChange]);
  return (
    <div className="flex flex-col gap-4">
      {header}
      <div className="flex min-h-14 flex-wrap gap-2 border-b-2 border-slate-200 pb-2" aria-label="Your answer" data-testid="bank-answer">
        {chosen.map((i) => (
          <button key={i} type="button" className="tile" disabled={locked} onClick={() => setChosen((c) => c.filter((x) => x !== i))}>
            {tiles[i]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Word bank">
        {tiles.map((t, i) => (
          <button key={i} type="button" className="tile" disabled={locked || chosen.includes(i)} onClick={() => setChosen((c) => [...c, i])} data-tile={t}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function TypeAnswer({ ex, locked, onChange, header, placeholder }: Props & { header: React.ReactNode; placeholder?: string }) {
  const [v, setV] = useState("");
  useEffect(() => {
    onChange({ answer: v, ready: v.trim().length > 0 });
  }, [v, onChange]);
  return (
    <div className="flex flex-col gap-4">
      {header}
      <label htmlFor={`ans-${ex.id}`} className="sr-only">
        Your answer
      </label>
      <textarea
        id={`ans-${ex.id}`}
        className="input min-h-24"
        value={v}
        disabled={locked}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder ?? "Type your answer"}
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
        lang={ex.answerLang}
        data-testid="answer-input"
      />
    </div>
  );
}

function TypeOrHelp(p: Props) {
  const [help, setHelp] = useState(false);
  const { ex } = p;
  const header = (
    <div className="flex items-center gap-3">
      <p className="text-xl font-semibold">{ex.prompt}</p>
      {ex.promptLang !== "en" && <AudioButton text={ex.prompt} locale={p.locale} />}
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      {help && ex.helpTiles ? <WordBank {...p} tiles={ex.helpTiles} header={header} /> : <TypeAnswer {...p} header={header} />}
      {p.mode === "lesson" && ex.helpTiles && !help && !p.locked && (
        <button type="button" className="btn-ghost self-start text-sm" onClick={() => setHelp(true)}>
          🆘 Help me! (use a word bank)
        </button>
      )}
    </div>
  );
}

function Speak(p: Props) {
  const { ex, locale, locked, onChange } = p;
  const sr = useSpeechRecognition(locale);
  const [typed, setTyped] = useState("");
  const answer = sr.transcript || typed;
  useEffect(() => {
    onChange({ answer, ready: answer.trim().length > 0 });
  }, [answer, onChange]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <p className="text-2xl font-bold">{ex.prompt}</p>
        <AudioButton text={ex.audioText ?? ex.prompt} locale={locale} />
      </div>
      {sr.supported ? (
        <button
          type="button"
          className={`btn-primary h-16 text-lg ${sr.listening ? "animate-pulse" : ""}`}
          disabled={locked}
          onClick={() => (sr.listening ? sr.stop() : sr.start())}
          aria-pressed={sr.listening}
        >
          🎤 {sr.listening ? "Listening… tap to stop" : "Tap and speak"}
        </button>
      ) : (
        <p className="text-sm text-slate-500">Speech recognition isn’t available in this browser — type what you would say.</p>
      )}
      {sr.error && <p className="text-sm text-bad">{sr.error}</p>}
      {sr.transcript && <p className="rounded-xl bg-slate-100 p-2">I heard: “{sr.transcript}”</p>}
      {!sr.transcript && (
        <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={locked} placeholder="…or type it" aria-label="Type the sentence" data-testid="answer-input" />
      )}
    </div>
  );
}

function FreeText({ ex, locked, onChange, header }: Props & { header: React.ReactNode }) {
  const [v, setV] = useState("");
  useEffect(() => {
    onChange({ answer: v, ready: v.trim().length >= 3 });
  }, [v, onChange]);
  return (
    <div className="flex flex-col gap-3">
      {header}
      <label htmlFor={`free-${ex.id}`} className="sr-only">
        Your text
      </label>
      <textarea id={`free-${ex.id}`} className="input min-h-32" value={v} disabled={locked} onChange={(e) => setV(e.target.value)} placeholder="Write here…" data-testid="free-text" />
    </div>
  );
}
