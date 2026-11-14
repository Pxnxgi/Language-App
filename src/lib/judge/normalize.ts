/**
 * Answer normalization, step one of the Answer Judge.
 * Order: case → accents (optional) → punctuation → articles → whitespace.
 */

const ARTICLES: Record<string, string[]> = {
  en: ["the", "a", "an"],
  es: ["el", "la", "los", "las", "un", "una", "unos", "unas"],
  ja: [],
};

const CONTRACTIONS: [RegExp, string][] = [
  [/\bi'm\b/g, "i am"],
  [/\byou're\b/g, "you are"],
  [/\bit's\b/g, "it is"],
  [/\bthat's\b/g, "that is"],
  [/\bdon't\b/g, "do not"],
  [/\bdoesn't\b/g, "does not"],
  [/\bisn't\b/g, "is not"],
  [/\bi'll\b/g, "i will"],
  [/\bi'd\b/g, "i would"],
  [/\bwe're\b/g, "we are"],
  [/\bi've\b/g, "i have"],
  [/\bcan't\b/g, "cannot"],
  [/\bwhat's\b/g, "what is"],
  [/\bfavourite\b/g, "favorite"],
  [/\bcolour\b/g, "color"],
];

export function stripAccents(s: string): string {
  // Keep ñ distinct from n (it is a different letter in Spanish).
  return s
    .replace(/ñ/g, "\u0000")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\u0000/g, "ñ");
}

export interface NormalizeOptions {
  lang: string;
  stripAccents?: boolean;
  dropArticles?: boolean;
}

export function normalize(input: string, opts: NormalizeOptions): string {
  let s = input.normalize("NFC").toLowerCase().trim();
  // full-width → half-width, katakana long vowel kept
  s = s.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  s = s.replace(/[’‘`´]/g, "'");
  if (opts.lang === "en") for (const [re, rep] of CONTRACTIONS) s = s.replace(re, rep);
  if (opts.stripAccents) s = stripAccents(s);
  s = s.replace(/[¿?¡!.,;:"“”«»()\[\]…。、！？「」・-]/g, " ");
  if (opts.lang === "ja") s = s.replace(/\s+/g, "");
  const words = s.split(/\s+/).filter(Boolean);
  const arts = ARTICLES[opts.lang] ?? [];
  const kept = opts.dropArticles ? words.filter((w) => !arts.includes(w)) : words;
  return kept.join(" ");
}

/** Levenshtein distance (small strings). */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

export function sortedWords(s: string): string {
  return s.split(" ").sort().join(" ");
}

export type MatchMethod = "EXACT" | "NORMALIZED" | "ACCENTS" | "REFERENCE" | "WORD_ORDER" | "TYPO";

export interface MatchResult {
  correct: boolean;
  method?: MatchMethod;
  matched?: string;
  /** a near-miss the LLM should look at (or that counts as a typo offline) */
  nearMiss?: boolean;
  note?: string;
}

/**
 * Deterministic matching against reference answers.
 * - accent-less spellings are accepted (with a note)
 * - articles are optional
 * - alternate word order is accepted when the bag of words is identical
 *   (only for English answers, where it is usually still correct)
 */
export function matchAnswer(raw: string, accepted: string[], lang: string): MatchResult {
  if (!raw.trim()) return { correct: false };
  for (const a of accepted) if (raw.trim() === a.trim()) return { correct: true, method: "EXACT", matched: a };

  const base = { lang };
  const n = normalize(raw, base);
  for (const a of accepted) if (normalize(a, base) === n) return { correct: true, method: "NORMALIZED", matched: a };

  const na = normalize(raw, { ...base, stripAccents: true, dropArticles: true });
  for (const a of accepted) {
    const ref = normalize(a, { ...base, stripAccents: true, dropArticles: true });
    if (ref === na) {
      const accentsDiffer = normalize(a, { ...base, dropArticles: true }) !== normalize(raw, { ...base, dropArticles: true });
      return {
        correct: true,
        method: "REFERENCE",
        matched: a,
        note: accentsDiffer ? `Watch the accents: ${a}` : undefined,
      };
    }
  }
  if (lang === "en") {
    for (const a of accepted) {
      const ref = normalize(a, { ...base, stripAccents: true, dropArticles: true });
      if (sortedWords(ref) === sortedWords(na) && ref.includes(" "))
        return { correct: true, method: "WORD_ORDER", matched: a };
    }
  }
  // near miss: a small typo relative to the closest reference
  let best = Infinity;
  let bestRef = "";
  for (const a of accepted) {
    const ref = normalize(a, { ...base, stripAccents: true, dropArticles: true });
    const d = editDistance(ref, na);
    if (d < best) {
      best = d;
      bestRef = a;
    }
  }
  const len = Math.max(1, normalize(bestRef, { ...base, stripAccents: true, dropArticles: true }).length);
  if (best <= Math.max(1, Math.floor(len * 0.12)) && len >= 4) {
    return { correct: false, nearMiss: true, matched: bestRef };
  }
  return { correct: false, nearMiss: best <= len * 0.4, matched: bestRef };
}
