"use client";

import { useState, useTransition } from "react";
import { applySuggestedFix, checkAndPublish, saveQuiz, type QuizInput } from "./actions";

export interface BuilderItem {
  id?: string;
  type: "MULTIPLE_CHOICE" | "TYPE_TRANSLATION" | "FREE_RESPONSE";
  prompt: string;
  answers: string[];
  distractors: string[];
  judgeStatus?: string;
  judgeNote?: string | null;
  suggestedFix?: string | null;
}

const blank = (): BuilderItem => ({ type: "MULTIPLE_CHOICE", prompt: "", answers: [""], distractors: ["", ""] });

export function QuizBuilder(p: {
  quizId: string;
  status: string;
  title: string;
  description: string;
  level: string;
  languageId: string;
  tags: string[];
  items: BuilderItem[];
  contentRating: string;
}) {
  const [title, setTitle] = useState(p.title);
  const [description, setDescription] = useState(p.description);
  const [level, setLevel] = useState(p.level);
  const [languageId, setLanguageId] = useState(p.languageId);
  const [tags, setTags] = useState(p.tags.join(", "));
  const [items, setItems] = useState<BuilderItem[]>(p.items.length ? p.items : [blank()]);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [dirty, setDirty] = useState(false);

  const update = (i: number, patch: Partial<BuilderItem>) => {
    setDirty(true);
    setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch, judgeStatus: "PENDING", judgeNote: null, suggestedFix: null } : x)));
  };

  const payload = (): QuizInput => ({
    title,
    description,
    level: level as QuizInput["level"],
    languageId: languageId as QuizInput["languageId"],
    tags: tags.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean),
    items: items.map((it) => ({ type: it.type, prompt: it.prompt, answers: it.answers.filter((a) => a.trim()), distractors: it.type === "MULTIPLE_CHOICE" ? it.distractors.filter((d) => d.trim()) : [] })),
  });

  const save = () =>
    start(async () => {
      const r = await saveQuiz(p.quizId, payload());
      setMsg(r.error ? { kind: "err", text: r.error } : { kind: "ok", text: "Draft saved." });
      if (!r.error) setDirty(false);
    });

  const publish = () =>
    start(async () => {
      const r1 = await saveQuiz(p.quizId, payload());
      if (r1.error) return setMsg({ kind: "err", text: r1.error });
      const r = await checkAndPublish(p.quizId);
      setDirty(false);
      if (r.status === "PUBLISHED") setMsg({ kind: "ok", text: "✅ Published! Every question passed the AI check." });
      else if (r.status === "BLOCKED") setMsg({ kind: "err", text: "Publishing isn't available for this account." });
      else setMsg({ kind: "err", text: `${r.flagged} question(s) need fixes — see the notes below.` });
      // reload to show the judge's notes
      window.location.reload();
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="chip self-start" data-testid="quiz-status">
        Status: {p.status.replace("_", " ").toLowerCase()} {p.contentRating === "MATURE" && "· MATURE"}
      </p>
      <div className="card flex flex-col gap-2">
        <label htmlFor="qtitle" className="font-semibold">
          Title
        </label>
        <input id="qtitle" className="input" value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} data-testid="quiz-title" />
        <label htmlFor="qdesc" className="font-semibold">
          Description
        </label>
        <textarea id="qdesc" className="input text-base" value={description} onChange={(e) => { setDescription(e.target.value); setDirty(true); }} />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="qlang" className="font-semibold">
              Language
            </label>
            <select id="qlang" className="input text-base" value={languageId} onChange={(e) => { setLanguageId(e.target.value); setDirty(true); }}>
              <option value="es">Spanish</option>
              <option value="ja">Japanese</option>
            </select>
          </div>
          <div>
            <label htmlFor="qlevel" className="font-semibold">
              Level
            </label>
            <select id="qlevel" className="input text-base" value={level} onChange={(e) => { setLevel(e.target.value); setDirty(true); }}>
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </select>
          </div>
        </div>
        <label htmlFor="qtags" className="font-semibold">
          Tags (comma separated)
        </label>
        <input id="qtags" className="input text-base" value={tags} onChange={(e) => { setTags(e.target.value); setDirty(true); }} placeholder="slang, mexico" />
      </div>

      {items.map((it, i) => (
        <fieldset
          key={i}
          className={`card flex flex-col gap-2 ${it.judgeStatus === "FLAGGED" ? "border-amber-400" : it.judgeStatus === "REJECTED" ? "border-red-500" : it.judgeStatus === "VERIFIED" ? "border-green-300" : ""}`}
          data-testid={`item-${i}`}
          data-judge={it.judgeStatus ?? "PENDING"}
        >
          <legend className="px-1 font-bold">
            Question {i + 1} {it.judgeStatus === "VERIFIED" && "✅"}
          </legend>
          <label className="text-sm font-semibold" htmlFor={`type-${i}`}>
            Type
          </label>
          <select id={`type-${i}`} className="input text-base" value={it.type} onChange={(e) => update(i, { type: e.target.value as BuilderItem["type"] })}>
            <option value="MULTIPLE_CHOICE">Multiple choice</option>
            <option value="TYPE_TRANSLATION">Type the translation</option>
            <option value="FREE_RESPONSE">Free response</option>
          </select>
          <label className="text-sm font-semibold" htmlFor={`prompt-${i}`}>
            Question
          </label>
          <input id={`prompt-${i}`} className="input text-base" value={it.prompt} onChange={(e) => update(i, { prompt: e.target.value })} placeholder="e.g. Translate: manzana" data-testid={`prompt-${i}`} />
          <label className="text-sm font-semibold" htmlFor={`answer-${i}`}>
            Correct answer
          </label>
          <input id={`answer-${i}`} className="input text-base" value={it.answers[0] ?? ""} onChange={(e) => update(i, { answers: [e.target.value] })} data-testid={`answer-${i}`} />
          {it.type === "MULTIPLE_CHOICE" &&
            it.distractors.map((d, j) => (
              <div key={j}>
                <label className="text-sm font-semibold" htmlFor={`wrong-${i}-${j}`}>
                  Wrong option {j + 1}
                </label>
                <input
                  id={`wrong-${i}-${j}`}
                  className="input text-base"
                  value={d}
                  onChange={(e) => update(i, { distractors: it.distractors.map((x, k) => (k === j ? e.target.value : x)) })}
                  data-testid={`wrong-${i}-${j}`}
                />
              </div>
            ))}
          {(it.judgeStatus === "FLAGGED" || it.judgeStatus === "REJECTED") && (
            <div className="rounded-2xl bg-amber-50 p-3 text-sm" role="alert" data-testid={`flag-${i}`}>
              <p className="font-bold">{it.judgeStatus === "REJECTED" ? "⛔ Rejected" : "⚠️ Flagged"}: {it.judgeNote}</p>
              {it.suggestedFix && it.id && (
                <button className="btn-secondary mt-2 px-3 py-1 text-sm" onClick={() => start(async () => { await applySuggestedFix(it.id!); window.location.reload(); })} data-testid={`apply-fix-${i}`}>
                  Use suggested fix: “{it.suggestedFix}”
                </button>
              )}
            </div>
          )}
          <button className="btn-ghost self-end text-sm text-bad" onClick={() => { setDirty(true); setItems((xs) => xs.filter((_, j) => j !== i)); }} disabled={items.length === 1}>
            Remove
          </button>
        </fieldset>
      ))}
      <button className="btn-secondary" onClick={() => { setDirty(true); setItems((x) => [...x, blank()]); }} data-testid="add-item">
        ➕ Add question
      </button>
      {msg && (
        <p role="status" className={msg.kind === "ok" ? "text-good" : "text-bad"} data-testid="builder-msg">
          {msg.text}
        </p>
      )}
      <div className="sticky bottom-20 flex gap-2">
        <button className="btn-secondary flex-1" onClick={save} disabled={pending}>
          {dirty ? "Save draft" : "Saved"}
        </button>
        <button className="btn-primary flex-1" onClick={publish} disabled={pending} data-testid="publish">
          {pending ? "Checking…" : "Check & publish"}
        </button>
      </div>
    </div>
  );
}
