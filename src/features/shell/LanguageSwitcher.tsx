"use client";

import { switchLanguage } from "./actions";

const FLAG: Record<string, string> = { es: "🇪🇸", ja: "🇯🇵" };

export function LanguageSwitcher({ languages, current }: { languages: { id: string; name: string }[]; current: string }) {
  return (
    <form action={switchLanguage}>
      <label className="sr-only" htmlFor="lang-switch">
        Course language
      </label>
      <select
        id="lang-switch"
        name="languageId"
        defaultValue={current}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="rounded-xl border-2 border-slate-200 bg-white px-2 py-1 font-bold"
      >
        {languages.map((l) => (
          <option key={l.id} value={l.id}>
            {FLAG[l.id] ?? "🌐"} {l.name}
          </option>
        ))}
      </select>
    </form>
  );
}
