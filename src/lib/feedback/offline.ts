import { COURSES } from "../../../data/content";
import { stripAccents } from "@/lib/judge/normalize";
import type { ContentNote } from "./schema";
import type { RawIssue } from "./validate";

/**
 * Offline Writing Coach: a small, conservative rule engine used when no LLM
 * key is configured (and in tests/E2E). It only flags patterns it is sure
 * about — wrong feedback is worse than none.
 */

type Gender = "m" | "f";
type Num = "s" | "p";

const ARTICLE: Record<string, { g: Gender; n: Num }> = {
  el: { g: "m", n: "s" },
  la: { g: "f", n: "s" },
  los: { g: "m", n: "p" },
  las: { g: "f", n: "p" },
  un: { g: "m", n: "s" },
  una: { g: "f", n: "s" },
  unos: { g: "m", n: "p" },
  unas: { g: "f", n: "p" },
};
const ARTICLE_FOR: Record<string, string> = { "m.s": "el", "f.s": "la", "m.p": "los", "f.p": "las" };
const INDEF_FOR: Record<string, string> = { "m.s": "un", "f.s": "una", "m.p": "unos", "f.p": "unas" };

/** Noun → gender, from the course vocabulary ("la manzana") plus common extras. */
const NOUN_GENDER: Map<string, Gender> = (() => {
  const m = new Map<string, Gender>();
  const es = COURSES.find((c) => c.id === "es");
  for (const w of es?.regions.flatMap((r) => r.topics.flatMap((t) => t.words)) ?? []) {
    const [art, ...rest] = w.t.split(" ");
    const a = ARTICLE[art];
    if (a && rest.length === 1) {
      const noun = rest[0];
      m.set(noun, a.g);
      m.set(pluralize(noun), a.g);
    }
  }
  const extra: [string, Gender][] = [
    ["casa", "f"], ["coche", "m"], ["libro", "m"], ["mesa", "f"], ["ciudad", "f"], ["agua", "f"],
    ["cielo", "m"], ["perro", "m"], ["fruta", "f"], ["mercado", "m"], ["camisa", "f"], ["zapato", "m"],
    ["bota", "f"], ["pared", "f"], ["puerta", "f"], ["cuarto", "m"], ["tienda", "f"], ["comida", "f"],
    ["mano", "f"], ["día", "m"], ["problema", "m"], ["idea", "f"], ["noche", "f"], ["amigo", "m"], ["amiga", "f"],
  ];
  for (const [n, g] of extra) {
    m.set(n, g);
    m.set(pluralize(n), g);
  }
  return m;
})();

function pluralize(n: string): string {
  if (/z$/.test(n)) return n.replace(/z$/, "ces");
  if (/[aeiouáéó]$/.test(n)) return n + "s";
  return n.replace(/ón$/, "on") + "es";
}

/** Adjectives in masculine singular form. Invariable ones end in -e or a consonant. */
const ADJECTIVES = [
  "rojo", "amarillo", "negro", "blanco", "caro", "barato", "bonito", "nuevo", "pequeño", "alto", "bajo",
  "cansado", "contento", "rico", "delicioso", "largo", "limpio", "sano", "frío", "viejo", "feo", "divertido",
  "aburrido", "tranquilo", "famoso", "antiguo", "dulce", "grande", "verde", "azul", "gris", "fácil", "difícil",
];
const COLOR_ADJ = new Set(["rojo", "amarillo", "negro", "blanco", "verde", "azul", "gris"]);

function adjForm(base: string, g: Gender, n: Num): string {
  let f = base;
  if (/o$/.test(base) && g === "f") f = base.replace(/o$/, "a");
  if (n === "p") f = /[aeiou]$/.test(f) ? f + "s" : f.replace(/í(\w)$/, "i$1") + "es";
  return f;
}

/** form → {base, g, n} for every adjective form we know. */
const ADJ_FORMS: Map<string, { base: string; g: Gender | "*"; n: Num }> = (() => {
  const m = new Map<string, { base: string; g: Gender | "*"; n: Num }>();
  for (const b of ADJECTIVES) {
    const variable = /o$/.test(b);
    for (const g of ["m", "f"] as Gender[])
      for (const n of ["s", "p"] as Num[]) m.set(adjForm(b, g, n), { base: b, g: variable ? g : "*", n });
  }
  return m;
})();

const ACCENTED = [
  "adiós", "plátano", "película", "también", "estación", "médico", "pájaro", "después", "sábado", "música",
  "café", "aquí", "allí", "fácil", "difícil", "árbol", "inglés", "japonés", "autobús", "teléfono", "número",
  "día", "jamás", "lápiz", "fútbol", "mamá", "papá", "rápido", "útil", "próximo", "último", "miércoles",
];
const ACCENT_FIX = new Map(ACCENTED.map((w) => [stripAccents(w), w]));
// words where the accent-less spelling is also a real word → never flag
for (const ambiguous of ["papa", "mama", "esta", "este", "el", "si", "tu", "mas", "solo"]) ACCENT_FIX.delete(ambiguous);

const YO_CONJ: Record<string, string> = {
  es: "soy", eres: "soy", tiene: "tengo", tienes: "tengo", va: "voy", vas: "voy", está: "estoy", esta: "estoy",
  come: "como", vive: "vivo", habla: "hablo", quiere: "quiero", puede: "puedo", hace: "hago", sale: "salgo",
};

interface Tok {
  w: string;
  lw: string;
  start: number;
  end: number;
}

function tokenize(text: string): Tok[] {
  const toks: Tok[] = [];
  const re = /[\p{L}]+/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) toks.push({ w: m[0], lw: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length });
  return toks;
}

function matchCase(src: string, out: string): string {
  return src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase() ? out[0].toUpperCase() + out.slice(1) : out;
}

const POSSESSIVE: Record<string, Num> = { mi: "s", tu: "s", su: "s", mis: "p", tus: "p", sus: "p" };

const COPULAS = new Set(["es", "son", "está", "están", "era", "eran", "parece", "parecen", "estaba", "estaban"]);

export function spanishIssues(text: string): RawIssue[] {
  const toks = tokenize(text);
  const issues: RawIssue[] = [];
  const span = (a: Tok, b: Tok) => ({ start: a.start, end: b.end, original: text.slice(a.start, b.end) });

  /** Noun + adjective agreement, attributive ("gato negra") or after a copula ("es caro"). */
  const checkAdjective = (j: number, noun: Tok, g: Gender, n: Num) => {
    if (toks[j] && COPULAS.has(toks[j].lw)) j++;
    if (toks[j] && toks[j].lw === "muy") j++;
    const adjTok = toks[j];
    const adj = adjTok && ADJ_FORMS.get(adjTok.lw);
    if (!adjTok || !adj) return;
    const expected = adjForm(adj.base, g, n);
    if (expected !== adjTok.lw && !(adj.g === "*" && adj.n === n)) {
      issues.push({
        start: adjTok.start,
        end: adjTok.end,
        original: adjTok.w,
        subcategory: "agreement",
        fix: expected,
        explanation: `The adjective must match “${noun.w}” (${g === "f" ? "feminine" : "masculine"}, ${n === "p" ? "plural" : "singular"}): “${expected}”.`,
      });
    }
  };

  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const art = ARTICLE[t.lw];

    // Adjective placement: article + colour adjective + noun → article + noun + adjective
    if (art && toks[i + 2]) {
      const adj = ADJ_FORMS.get(toks[i + 1].lw);
      const noun = toks[i + 2];
      if (adj && COLOR_ADJ.has(adj.base) && NOUN_GENDER.has(noun.lw)) {
        const g = NOUN_GENDER.get(noun.lw)!;
        const fixedAdj = adjForm(adj.base, g, art.n);
        const s = span(toks[i + 1], noun);
        issues.push({
          ...s,
          subcategory: "adjective_placement",
          fix: `${noun.w} ${fixedAdj}`,
          explanation: `In Spanish, colour adjectives come after the noun: “${noun.w} ${fixedAdj}”, not “${s.original}”.`,
        });
        i += 2;
        continue;
      }
    }

    // Article–noun gender agreement
    if (art && toks[i + 1] && NOUN_GENDER.has(toks[i + 1].lw)) {
      const noun = toks[i + 1];
      const g = NOUN_GENDER.get(noun.lw)!;
      if (g !== art.g) {
        const key = `${g}.${art.n}`;
        const fixed = matchCase(t.w, (["un", "una", "unos", "unas"].includes(t.lw) ? INDEF_FOR : ARTICLE_FOR)[key]);
        issues.push({
          start: t.start,
          end: t.end,
          original: t.w,
          subcategory: "gender",
          fix: fixed,
          explanation: `“${noun.w}” is ${g === "f" ? "feminine" : "masculine"}, so the article is “${fixed.toLowerCase()}”.`,
        });
      }
      checkAdjective(i + 2, noun, g, art.n);
    }

    // Possessive (mi/tu/su + noun): number from the possessive, gender from the noun
    const poss = POSSESSIVE[t.lw];
    if (poss && toks[i + 1] && NOUN_GENDER.has(toks[i + 1].lw)) {
      checkAdjective(i + 2, toks[i + 1], NOUN_GENDER.get(toks[i + 1].lw)!, poss);
    }

    // yo + wrong person
    if (t.lw === "yo" && toks[i + 1] && YO_CONJ[toks[i + 1].lw]) {
      const v = toks[i + 1];
      issues.push({
        start: v.start,
        end: v.end,
        original: v.w,
        subcategory: "conjugation",
        fix: YO_CONJ[v.lw],
        explanation: `With “yo” the verb takes the first-person form: “${YO_CONJ[v.lw]}”.`,
      });
    }

    // soy/es + number + años → tener for age
    if ((t.lw === "soy" || t.lw === "es") && toks[i + 2]?.lw === "años") {
      const fix = t.lw === "soy" ? "tengo" : "tiene";
      issues.push({
        start: t.start,
        end: t.end,
        original: t.w,
        subcategory: "word_choice",
        fix: matchCase(t.w, fix),
        explanation: `Age uses “tener” in Spanish: “${fix} … años”.`,
      });
    }

    // Missing accents on unambiguous words
    const accent = ACCENT_FIX.get(t.lw);
    if (accent && accent !== t.lw) {
      issues.push({
        start: t.start,
        end: t.end,
        original: t.w,
        subcategory: "accents",
        fix: matchCase(t.w, accent),
        explanation: `This word needs an accent: “${accent}”.`,
      });
    }
  }
  return issues;
}

export function japaneseIssues(text: string): RawIssue[] {
  const issues: RawIssue[] = [];
  const compact = text;
  // X を すき → X が すき
  for (const m of compact.matchAll(/を\s*(すき|きらい|じょうず|へた)/g)) {
    const start = m.index!;
    issues.push({
      start,
      end: start + 1,
      original: "を",
      subcategory: "particles",
      fix: "が",
      explanation: `With “${m[1]}”, the thing you like/dislike takes が, not を.`,
    });
  }
  // わたし わ → わたし は
  for (const m of compact.matchAll(/(わたし|これ|それ|きょう|あした|かぞく)\s*わ/g)) {
    const start = m.index! + m[0].length - 1;
    issues.push({
      start,
      end: start + 1,
      original: "わ",
      subcategory: "particles",
      fix: "は",
      explanation: "The topic particle is written は (pronounced “wa”).",
    });
  }
  return issues;
}

// ── Summary content check ──

const STOP = new Set(
  "el la los las un una unos unas y o de del a al en con por para que se su sus es son muy pero the a an and of to in is are on at with".split(" "),
);

function contentWords(s: string): string[] {
  return stripAccents(s.toLowerCase())
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length >= 3 && !STOP.has(w))
    .map((w) => w.slice(0, 5));
}

/** Is a key point covered, and in which learner sentence (for order checks)? */
function coverage(point: string, sentences: string[]): { covered: boolean; pos: number } {
  const pw = contentWords(point);
  if (pw.length === 0) return { covered: true, pos: -1 };
  let best = 0;
  let pos = -1;
  sentences.forEach((s, idx) => {
    const tw = contentWords(s);
    const score = pw.filter((w) => tw.includes(w)).length / pw.length;
    if (score > best) {
      best = score;
      pos = idx;
    }
  });
  const all = contentWords(sentences.join(" "));
  const total = pw.filter((w) => all.includes(w)).length / pw.length;
  return { covered: total >= 0.5, pos };
}

/** Missing key points, points told out of order, and sentences not in the source. */
export function summaryNotes(summary: string, keyPoints: string[], sourceText: string, spaceless: boolean): ContentNote[] {
  if (spaceless) return []; // key points for ja are written in English; skip offline
  const notes: ContentNote[] = [];
  const sentences = summary.split(/[.!?]+/).map((x) => x.trim()).filter(Boolean);
  const results = keyPoints.map((p) => ({ p, ...coverage(p, sentences) }));
  for (const r of results) if (!r.covered) notes.push({ kind: "missing", text: `Missing key point: “${r.p}”.` });
  const covered = results.filter((r) => r.covered && r.pos >= 0).map((r) => r.pos);
  if (covered.some((pos, i) => i > 0 && pos < covered[i - 1]))
    notes.push({ kind: "order", text: "Some events are told in a different order from the story." });
  const srcWords = new Set(contentWords(sourceText));
  for (const sentence of sentences) {
    const w = contentWords(sentence);
    if (w.length >= 3 && w.filter((x) => srcWords.has(x)).length / w.length < 0.2)
      notes.push({ kind: "invented", text: `This idea isn't in the story: “${sentence}”.` });
  }
  return notes;
}

export function offlineIssues(text: string, lang: string): RawIssue[] {
  if (lang === "es") return spanishIssues(text);
  if (lang === "ja") return japaneseIssues(text);
  return [];
}
