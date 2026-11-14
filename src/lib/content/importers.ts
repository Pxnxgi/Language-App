/**
 * Parsers for the public datasets in CLAUDE.md. They turn raw dumps into
 * candidate vocabulary/sentences that a content editor (and a native speaker)
 * reviews before anything ships. Every record keeps its source + license.
 */

export interface ImportedWord {
  word: string;
  gloss: string;
  pos: string;
  categories: string[];
  ipa?: string;
  source: "kaikki";
  license: "CC BY-SA 4.0";
}

/** Kaikki/Wiktextract JSONL → words. Bad lines are skipped and counted. */
export function parseKaikkiJsonl(text: string, langCode: string): { words: ImportedWord[]; skipped: number } {
  const words: ImportedWord[] = [];
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let rec: unknown;
    try {
      rec = JSON.parse(line);
    } catch {
      skipped++;
      continue;
    }
    const r = rec as {
      word?: string;
      lang_code?: string;
      pos?: string;
      senses?: { glosses?: string[]; categories?: { name: string }[] }[];
      sounds?: { ipa?: string }[];
    };
    if (!r.word || r.lang_code !== langCode) {
      skipped++;
      continue;
    }
    const sense = r.senses?.find((s) => s.glosses && s.glosses.length > 0);
    if (!sense) {
      skipped++;
      continue;
    }
    const categories = (sense.categories ?? [])
      .map((c) => c.name.replace(/^[a-z]{2,3}:/, ""))
      .filter(Boolean);
    words.push({
      word: r.word,
      gloss: sense.glosses![0],
      pos: r.pos ?? "unknown",
      categories,
      ipa: r.sounds?.find((s) => s.ipa)?.ipa,
      source: "kaikki",
      license: "CC BY-SA 4.0",
    });
  }
  return { words, skipped };
}

/** Group Kaikki words by topic category (e.g. "Fruits"). */
export function groupByCategory(words: ImportedWord[]): Record<string, ImportedWord[]> {
  const out: Record<string, ImportedWord[]> = {};
  for (const w of words) for (const c of w.categories) (out[c] ??= []).push(w);
  return out;
}

export interface SentencePair {
  sourceId: number;
  text: string;
  translationId: number;
  translation: string;
  source: "tatoeba";
  license: "CC BY 2.0 FR";
}

/** Tatoeba sentences.csv + links.csv (tab-separated) → aligned pairs. */
export function parseTatoeba(
  sentencesTsv: string,
  linksTsv: string,
  fromLang: string,
  toLang: string,
): SentencePair[] {
  const sentences = new Map<number, { lang: string; text: string }>();
  for (const line of sentencesTsv.split(/\r?\n/)) {
    const [id, lang, ...rest] = line.split("\t");
    if (!id || !lang || rest.length === 0) continue;
    sentences.set(Number(id), { lang, text: rest.join("\t") });
  }
  const pairs: SentencePair[] = [];
  const seen = new Set<number>();
  for (const line of linksTsv.split(/\r?\n/)) {
    const [a, b] = line.split("\t").map(Number);
    if (!a || !b || seen.has(a)) continue;
    const sa = sentences.get(a);
    const sb = sentences.get(b);
    if (sa?.lang === fromLang && sb?.lang === toLang) {
      seen.add(a);
      pairs.push({ sourceId: a, text: sa.text, translationId: b, translation: sb.text, source: "tatoeba", license: "CC BY 2.0 FR" });
    }
  }
  return pairs;
}

export type AppLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export interface KellyEntry {
  word: string;
  pos: string;
  cefr: string;
  level: AppLevel;
  frequency: number;
}

export function cefrToLevel(cefr: string): AppLevel {
  const c = cefr.toUpperCase();
  if (c === "A1" || c === "A2") return "BEGINNER";
  if (c === "B1" || c === "B2") return "INTERMEDIATE";
  return "ADVANCED";
}

/** KELLY CSV (ID,Raw freq,WPM,CEFR,Source,Word,POS) → level-tagged entries. */
export function parseKelly(csv: string): KellyEntry[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim());
  const header = lines.shift()?.split(",").map((h) => h.trim().toLowerCase()) ?? [];
  const idx = (name: string) => header.indexOf(name);
  const iW = idx("word"), iP = idx("pos"), iC = idx("cefr"), iF = idx("wpm");
  return lines
    .map((l) => l.split(","))
    .filter((cols) => cols[iW] && cols[iC])
    .map((cols) => ({
      word: cols[iW].trim(),
      pos: cols[iP]?.trim() ?? "",
      cefr: cols[iC].trim(),
      level: cefrToLevel(cols[iC]),
      frequency: Number(cols[iF]) || 0,
    }));
}

/** For languages without KELLY: assign levels by frequency rank (top third → Beginner…). */
export function levelsByFrequency(words: { word: string; frequency: number }[]): Map<string, AppLevel> {
  const sorted = [...words].sort((a, b) => b.frequency - a.frequency);
  const third = Math.ceil(sorted.length / 3);
  const out = new Map<string, AppLevel>();
  sorted.forEach((w, i) => out.set(w.word, i < third ? "BEGINNER" : i < third * 2 ? "INTERMEDIATE" : "ADVANCED"));
  return out;
}
