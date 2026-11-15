"use client";

import { switchLanguage } from "./actions";

const SHORT: Record<string, string> = { es: "ES", ja: "JA" };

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
        className="max-w-[7.5rem] cursor-pointer rounded-full border border-line bg-paper py-1 pr-1 pl-2.5 text-sm font-extrabold text-ink outline-none focus-visible:ring-4 focus-visible:ring-honey-soft"
      >
        {languages.map((l) => (
          <option key={l.id} value={l.id}>
            {SHORT[l.id] ?? l.id.toUpperCase()} {l.name}
          </option>
        ))}
      </select>
    </form>
  );
}
