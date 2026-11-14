import "server-only";
import * as z from "zod/v4";
import { COURSES } from "../../../data/content";
import { aiEnabled, cached, streamChat, structuredCall, type ChatTurn } from "./client";
import { normalize, stripAccents } from "@/lib/judge/normalize";
import { displayText } from "@/lib/content/types";

const LANG_NAME: Record<string, string> = { es: "Spanish", ja: "Japanese", en: "English" };

// ─────────────── Tutor ───────────────

export interface TutorContext {
  languageId: string;
  level: string;
  recentMistakes: { prompt: string; answer: string; correct: string }[];
  tips: { title: string; body: string }[];
  /** optional Writing Coach hand-off ("Ask the Tutor") */
  feedbackIssue?: { original: string; fix: string; explanation: string } | null;
}

export function tutorSystemPrompt(c: TutorContext): string {
  const lang = LANG_NAME[c.languageId] ?? c.languageId;
  return `You are the LinguaQuest Tutor, a friendly ${lang} teacher. The learner is at ${c.level} level.
Scope: only help with learning ${lang} (vocabulary, grammar, pronunciation, culture, practice conversations, their recent mistakes). Politely refuse anything else in one sentence and steer back to ${lang}.
Keep answers short (under 150 words), use simple English, and give ${lang} examples with translations.
Recent mistakes: ${JSON.stringify(c.recentMistakes.slice(0, 8))}
Current unit Learning Tips: ${JSON.stringify(c.tips.slice(0, 3))}
${c.feedbackIssue ? `The learner is asking about this Writing Coach correction: ${JSON.stringify(c.feedbackIssue)}` : ""}`;
}

const OFF_TOPIC = /\b(homework|math|code|program|python|javascript|politic|election|bitcoin|stock|weapon|hack|password|essay for me)\b/i;

/** Streams the Tutor's reply. Offline: a scoped rule-based helper. */
export async function* tutorReply(c: TutorContext, messages: ChatTurn[]): AsyncGenerator<string> {
  if (aiEnabled()) {
    yield* streamChat({ system: tutorSystemPrompt(c), messages, effort: "low" });
    return;
  }
  const last = messages[messages.length - 1]?.content ?? "";
  const lang = LANG_NAME[c.languageId] ?? c.languageId;
  let reply: string;
  if (OFF_TOPIC.test(last)) {
    reply = `I can only help with learning ${lang}. Want to practise some ${lang} instead? Try asking me how to say something!`;
  } else if (c.feedbackIssue) {
    reply = `About “${c.feedbackIssue.original}” → “${c.feedbackIssue.fix}”: ${c.feedbackIssue.explanation} Try writing one more sentence using the corrected form and I'll check it.`;
  } else {
    const word = findWordIn(last, c.languageId);
    if (word) {
      reply = `“${word.en}” in ${lang} is “${word.t}”${word.r ? ` (${word.r})` : ""}. Try using it in a sentence!`;
    } else if (/\b(why|grammar|rule|explain|how do)\b/i.test(last) && c.tips[0]) {
      reply = `Here's the key rule — ${c.tips[0].title}: ${c.tips[0].body.replace(/\*\*/g, "").replace(/\*/g, "")}`;
    } else if (c.recentMistakes[0]) {
      const m = c.recentMistakes[0];
      reply = `Let's look at a recent mistake: for “${m.prompt}” you wrote “${m.answer}”; the answer is “${m.correct}”. Try saying it out loud three times, then write a new sentence with it.`;
    } else {
      reply = `Let's practise! Tell me about your day in ${lang} — even one short sentence is great. (The Tutor is running in offline mode; add an LLM key for full conversations.)`;
    }
  }
  for (const chunk of reply.match(/.{1,24}(\s|$)/g) ?? [reply]) yield chunk;
}

function findWordIn(text: string, langId: string) {
  const course = COURSES.find((c) => c.id === langId);
  const words = course?.regions.flatMap((r) => r.topics.flatMap((t) => t.words)) ?? [];
  const m = text.toLowerCase().match(/(?:say|is|for|translate)\s+["“']?([a-z ]+?)["”']?(?:\s+in\b|\?|$)/);
  if (!m) return null;
  const q = m[1].trim();
  return words.find((w) => normalize(w.en, { lang: "en", dropArticles: true }) === normalize(q, { lang: "en", dropArticles: true })) ?? null;
}

// ─────────────── Translate ───────────────

const TranslationSchema = z.object({
  translation: z.string(),
  romanization: z.string().nullable(),
});

export interface TranslationOut {
  translation: string;
  romanization: string | null;
  offline: boolean;
}

export async function translate(text: string, from: string, to: string): Promise<TranslationOut> {
  if (aiEnabled()) {
    const r = await cached("translate", { text, from, to }, () =>
      structuredCall({
        schema: TranslationSchema,
        system: `Translate from ${LANG_NAME[from] ?? from} to ${LANG_NAME[to] ?? to} naturally. If the target is Japanese, also give Hepburn romanization; otherwise romanization is null.`,
        user: text,
        effort: "low",
        maxTokens: 4000,
      }),
    );
    return { ...r, offline: false };
  }
  return { ...offlineTranslate(text, from, to), offline: true };
}

/** Offline: exact lookup in the course's words and sentences (both directions). */
export function offlineTranslate(text: string, from: string, to: string): { translation: string; romanization: string | null } {
  const target = from === "en" ? to : from;
  const course = COURSES.find((c) => c.id === target);
  if (!course) return { translation: "(Offline mode: this language pair isn't available.)", romanization: null };
  const items = course.regions.flatMap((r) => r.topics.flatMap((t) => [...t.words, ...t.sentences]));
  const key = (s: string, lang: string) => stripAccents(normalize(s, { lang, dropArticles: lang !== "ja" }));
  const q = key(text, from);
  for (const it of items) {
    const tgt = displayText(it.t, course.spaceless);
    if (from === "en") {
      const ens = [it.en, ...(it.enAlt ?? [])];
      if (ens.some((e) => key(e, "en") === q)) return { translation: tgt, romanization: it.r ?? null };
    } else if (key(tgt, from) === q || (it.r && key(it.r, "en") === q)) {
      return { translation: it.en, romanization: it.r ?? null };
    }
  }
  return { translation: "(Offline mode: phrase not in the course dictionary. Add an LLM key for full translation.)", romanization: null };
}

// ─────────────── Explain this (on tap only) ───────────────

const ExplainSchema = z.object({ explanation: z.string() });

export async function explainAnswer(input: {
  languageId: string;
  prompt: string;
  learnerAnswer: string;
  correctAnswer: string;
  tip?: { title: string; body: string } | null;
}): Promise<string> {
  if (aiEnabled()) {
    const r = await cached("explain", input, () =>
      structuredCall({
        schema: ExplainSchema,
        system: `You explain mistakes to a ${LANG_NAME[input.languageId] ?? input.languageId} learner in 2-3 short English sentences: what was wrong in their answer and the rule to remember. Be kind and concrete.`,
        user: JSON.stringify(input),
        effort: "low",
        maxTokens: 3000,
      }),
    );
    return r.explanation;
  }
  const tip = input.tip ? ` Remember — ${input.tip.title}: ${input.tip.body.replace(/\*\*?/g, "")}` : "";
  const ans = input.learnerAnswer.trim() ? `You answered “${input.learnerAnswer}”, ` : "You left this blank; ";
  return `${ans}but the expected answer is “${input.correctAnswer}”. Compare the two word by word to spot the difference.${tip}`;
}

// ─────────────── Plaza check (judge + moderation) ───────────────

export interface PlazaItemIn {
  id: string;
  type: string;
  prompt: string;
  answers: string[];
  distractors: string[];
}

export interface PlazaVerdict {
  id: string;
  status: "VERIFIED" | "FLAGGED" | "REJECTED";
  note: string | null;
  suggestedFix: string | null;
  mature: boolean;
}

const PlazaCheckSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["VERIFIED", "FLAGGED", "REJECTED"]),
      note: z.string().nullable(),
      suggested_fix: z.string().nullable(),
      mature: z.boolean(),
    }),
  ),
});

// Minimal blocklists for the offline check (ToS: hate/harassment → reject; profanity → MATURE).
const REJECT_WORDS = ["kill yourself", "nazi", "retard"];
const MATURE_WORDS = ["mierda", "joder", "puta", "coño", "cabrón", "fuck", "shit", "くそ", "ちくしょう", "mala leche"];

export async function checkPlazaItems(languageId: string, items: PlazaItemIn[]): Promise<PlazaVerdict[]> {
  if (aiEnabled()) {
    try {
      const r = await structuredCall({
        schema: PlazaCheckSchema,
        system: `You review community quiz items for a ${LANG_NAME[languageId] ?? languageId} learning app.
For each item: FLAGGED if the marked answer is wrong or a distractor is also correct (give a short note and a suggested_fix with the right answer); REJECTED if it violates the Terms of Service (hate, harassment, sexual content involving minors, personal data); otherwise VERIFIED. Slang is fine. mature=true if it contains profanity or adult themes.`,
        user: JSON.stringify(items),
        effort: "medium",
        maxTokens: 8000,
      });
      return items.map((it) => {
        const v = r.items.find((x) => x.id === it.id);
        return v
          ? { id: it.id, status: v.status, note: v.note, suggestedFix: v.suggested_fix, mature: v.mature }
          : { id: it.id, status: "FLAGGED", note: "Not reviewed — please check.", suggestedFix: null, mature: false };
      });
    } catch {
      // fall through to offline rules rather than publishing unchecked
    }
  }
  return items.map((it) => offlinePlazaCheck(languageId, it));
}

export function offlinePlazaCheck(languageId: string, it: PlazaItemIn): PlazaVerdict {
  const all = `${it.prompt} ${it.answers.join(" ")} ${it.distractors.join(" ")}`.toLowerCase();
  if (REJECT_WORDS.some((w) => all.includes(w)))
    return { id: it.id, status: "REJECTED", note: "This item breaks the community guidelines.", suggestedFix: null, mature: false };
  const mature = MATURE_WORDS.some((w) => all.includes(w));
  if (it.answers.length === 0 || !it.answers[0].trim())
    return { id: it.id, status: "FLAGGED", note: "This item has no answer.", suggestedFix: null, mature };
  if (it.type === "MULTIPLE_CHOICE" && it.distractors.some((d) => it.answers.some((a) => normalize(a, { lang: "en" }) === normalize(d, { lang: "en" }))))
    return { id: it.id, status: "FLAGGED", note: "A wrong option is the same as the answer.", suggestedFix: null, mature };

  // Dictionary check: if the prompt contains a course word, its gloss must match an answer.
  const course = COURSES.find((c) => c.id === languageId);
  const words = course?.regions.flatMap((r) => r.topics.flatMap((t) => t.words)) ?? [];
  const promptKey = stripAccents(it.prompt.toLowerCase());
  for (const w of words) {
    const bare = stripAccents(w.t.toLowerCase().replace(/^(el|la|los|las) /, ""));
    if (bare.length < 3 || !new RegExp(`(^|[^\\p{L}])${bare}([^\\p{L}]|$)`, "u").test(promptKey)) continue;
    const glosses = [w.en, ...(w.enAlt ?? [])].map((g) => normalize(g, { lang: "en", dropArticles: true }));
    const ok = it.answers.some((a) => glosses.includes(normalize(a, { lang: "en", dropArticles: true })));
    if (!ok) {
      return {
        id: it.id,
        status: "FLAGGED",
        note: `“${w.t.replace(/^(el|la|los|las) /, "")}” means “${w.en.replace(/^the /, "")}”, which doesn't match the answer.`,
        suggestedFix: w.en.replace(/^the /, ""),
        mature,
      };
    }
  }
  return { id: it.id, status: "VERIFIED", note: null, suggestedFix: null, mature };
}
