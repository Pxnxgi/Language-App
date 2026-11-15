/** Courses shown in the catalog that are not built yet ("Coming soon"). */
export const UPCOMING_COURSES: { id: string; name: string; nativeName: string }[] = [
  { id: "fr", name: "French", nativeName: "Français" },
  { id: "ko", name: "Korean", nativeName: "한국어" },
  { id: "it", name: "Italian", nativeName: "Italiano" },
  { id: "de", name: "German", nativeName: "Deutsch" },
  { id: "zh", name: "Mandarin Chinese", nativeName: "中文" },
];

const NAMES: Record<string, string> = { es: "Spanish", ja: "Japanese", en: "English" };
for (const c of UPCOMING_COURSES) NAMES[c.id] = c.name;

/** English display name for a language id (falls back to the id). */
export function languageName(id: string): string {
  return NAMES[id] ?? id;
}
