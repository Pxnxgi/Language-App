"use client";

import { useState, useTransition } from "react";
import {
  BODY_OPTIONS,
  Chibi,
  EYE_OPTIONS,
  HAIR_COLORS,
  HAIR_OPTIONS,
  SKIN_OPTIONS,
  type Loadout,
} from "@/features/avatar/Chibi";
import { completeOnboarding, getPlacementTest, type PlacementQuestion } from "./actions";

const LANGS = [
  { id: "es", name: "Spanish", native: "Español", flag: "🇪🇸", theme: "Coastal plaza town" },
  { id: "ja", name: "Japanese", native: "日本語", flag: "🇯🇵", theme: "Mountain shrine village" },
];

export function Onboarding({ defaultName }: { defaultName: string }) {
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<string | null>(null);
  const [placement, setPlacement] = useState<PlacementQuestion[] | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [look, setLook] = useState<Loadout>({ skin: SKIN_OPTIONS[0], hair: "none", hairColor: HAIR_COLORS[0], eyes: "tall", body: "round" });
  const [name, setName] = useState(defaultName);
  const [birthYear, setBirthYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const finish = () =>
    start(async () => {
      setError(null);
      const r = await completeOnboarding({
        languageId: (lang ?? "es") as "es" | "ja",
        displayName: name,
        birthYear: Number(birthYear),
        placementAnswers: answers.length ? answers : undefined,
        ...look,
      });
      if (r?.error) setError(r.error);
    });

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm font-semibold text-slate-500" aria-live="polite">
        Step {Math.min(step + 1, 3)} of 3
      </p>

      {step === 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="pick-lang">
          <h1 id="pick-lang" className="h1">
            Which language will you explore?
          </h1>
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={lang === l.id}
              onClick={() => setLang(l.id)}
              className="option flex items-center gap-3"
            >
              <span className="text-4xl" aria-hidden>
                {l.flag}
              </span>
              <span>
                {l.name} <span className="text-slate-400">· {l.native}</span>
                <span className="block text-sm font-normal text-slate-500">{l.theme}</span>
              </span>
            </button>
          ))}
          <button className="btn-primary" disabled={!lang} onClick={() => setStep(1)}>
            Continue
          </button>
        </section>
      )}

      {step === 1 && !placement && (
        <section className="flex flex-col gap-3">
          <h1 className="h1">Where should you start?</h1>
          <button className="option" onClick={() => { setAnswers([]); setStep(2); }}>
            🌱 Start from zero
            <span className="block text-sm font-normal text-slate-500">Begin in the Beginner Meadows.</span>
          </button>
          <button className="option" onClick={() => lang && getPlacementTest(lang).then(setPlacement)}>
            🧭 Take a quick placement test
            <span className="block text-sm font-normal text-slate-500">5 questions. Score 4+ to unlock the Intermediate Highlands.</span>
          </button>
        </section>
      )}

      {step === 1 && placement && (
        <section className="flex flex-col gap-4">
          <h1 className="h1">Placement test</h1>
          {placement.map((q) => (
            <fieldset key={q.id} className="card">
              <legend className="mb-2 font-bold">What does “{q.prompt}” mean?</legend>
              <div className="grid grid-cols-2 gap-2">
                {q.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    className="option text-base"
                    aria-pressed={answers[q.id] === o}
                    onClick={() => setAnswers((a) => Object.assign([...a], { [q.id]: o }))}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <button className="btn-primary" disabled={answers.filter(Boolean).length < placement.length} onClick={() => setStep(2)}>
            Finish test
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="flex flex-col gap-4">
          <h1 className="h1">Create your chibi</h1>
          <div className="mx-auto rounded-3xl bg-sky p-2">
            <Chibi loadout={look} size={170} />
          </div>
          <OptionRow label="Skin" values={SKIN_OPTIONS} current={look.skin} swatch onPick={(v) => setLook({ ...look, skin: v })} />
          <OptionRow label="Hair" values={HAIR_OPTIONS} current={look.hair} onPick={(v) => setLook({ ...look, hair: v })} />
          {look.hair !== "none" && (
            <OptionRow label="Hair colour" values={HAIR_COLORS} current={look.hairColor} swatch onPick={(v) => setLook({ ...look, hairColor: v })} />
          )}
          <OptionRow label="Eyes" values={EYE_OPTIONS} current={look.eyes} onPick={(v) => setLook({ ...look, eyes: v })} />
          <OptionRow label="Body" values={BODY_OPTIONS} current={look.body} onPick={(v) => setLook({ ...look, body: v })} />
          <label className="font-semibold" htmlFor="displayName">
            Display name
          </label>
          <input id="displayName" className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
          <label className="font-semibold" htmlFor="birthYear">
            Birth year <span className="text-sm font-normal text-slate-500">(used for age-appropriate settings)</span>
          </label>
          <input
            id="birthYear"
            className="input"
            inputMode="numeric"
            placeholder="e.g. 2005"
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
          />
          {error && (
            <p role="alert" className="text-bad">
              {error}
            </p>
          )}
          <button className="btn-primary" disabled={pending || !name.trim() || birthYear.length !== 4} onClick={finish}>
            {pending ? "Saving…" : "Start exploring"}
          </button>
        </section>
      )}
    </div>
  );
}

function OptionRow({ label, values, current, onPick, swatch }: { label: string; values: string[]; current: string; onPick: (v: string) => void; swatch?: boolean }) {
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={current === v}
            aria-label={`${label} ${v}`}
            onClick={() => onPick(v)}
            className={`rounded-full border-2 px-3 py-1 font-semibold capitalize aria-pressed:border-brand aria-pressed:ring-2 aria-pressed:ring-brand ${swatch ? "h-9 w-9 p-0" : "border-slate-200 bg-white"}`}
            style={swatch ? { background: v } : undefined}
          >
            {swatch ? "" : v}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
