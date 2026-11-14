import type { ParsedCourse, ParsedTopic, Sentence, Word } from "./types";
import { displayText } from "./types";

export const EXERCISE_TYPES = [
  "TAP_PAIRS",
  "WORD_BANK",
  "TYPE_TRANSLATION",
  "MISSING_WORD",
  "LISTEN_TAP",
  "PICTURE_SELECT",
  "SPEAK",
  "CHARACTER_DRILL",
  "WRITE",
  "SUMMARIZE",
] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export interface GeneratedExercise {
  id: string;
  type: ExerciseType;
  order: number;
  prompt: string;
  /** language code the prompt is written in ("en" or the course language) */
  promptLang: string;
  /** Accepted answers, canonical first. For SUMMARIZE these are the story's key points. */
  answers: string[];
  distractors: string[];
  pairs?: [string, string][];
  audioText?: string;
  image?: string;
  sourceText?: string;
  tipTag?: string;
}

export interface GeneratedLesson {
  id: string;
  order: number;
  title: string;
  kind: "LESSON" | "STORY";
  exercises: GeneratedExercise[];
}

export interface GeneratedTopic {
  lessons: GeneratedLesson[];
  /** Production-heavy items reserved for the Mastery Quiz (not in lessons). */
  mastery: GeneratedExercise[];
}

/** Deterministic string hash → 32-bit int (FNV-1a). */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic shuffle seeded by a string so seeds/tests are reproducible. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  let s = hash(seed) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function uniq(xs: string[]): string[] {
  return [...new Set(xs.filter((x) => x.trim().length > 0))];
}

function pickOthers(pool: string[], exclude: string[], n: number, seed: string): string[] {
  const ex = new Set(exclude.map((x) => x.toLowerCase()));
  return seededShuffle(
    uniq(pool).filter((x) => !ex.has(x.toLowerCase())),
    seed,
  ).slice(0, n);
}

function tokens(t: string): string[] {
  return t
    .replace(/[¿?¡!.,。、]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Every accepted target-language answer for a word/sentence. */
function targetAnswers(item: Word | Sentence, spaceless: boolean): string[] {
  const alt = "alt" in item && item.alt ? item.alt : [];
  return uniq([item.t, ...alt, ...(item.r ? [item.r] : [])].map((x) => displayText(x, spaceless)));
}

function englishAnswers(item: Word | Sentence): string[] {
  return uniq([item.en, ...(item.enAlt ?? [])]);
}

export function generateTopic(course: ParsedCourse, topic: ParsedTopic): GeneratedTopic {
  const lang = course.id;
  const sp = course.spaceless;
  const topicId = `${lang}-${topic.slug}`;
  const allWords = course.regions.flatMap((r) => r.topics.flatMap((t) => t.words));
  const allSentences = course.regions.flatMap((r) => r.topics.flatMap((t) => t.sentences));
  const tag = topic.tip.tags[0];
  const W = topic.words;
  const S = topic.sentences;

  let n = 0;
  const mk = (lessonKey: string, e: Omit<GeneratedExercise, "id" | "order">): GeneratedExercise => {
    n += 1;
    return { id: `${topicId}-${lessonKey}-${n}`, order: n, ...e };
  };

  const lessons: GeneratedLesson[] = [];

  if (topic.kind === "SCRIPT_DOJO") {
    n = 0;
    const drills = W.map((w) =>
      mk("L1", {
        type: "CHARACTER_DRILL",
        prompt: w.t,
        promptLang: lang,
        answers: [w.r ?? w.en],
        distractors: pickOthers(W.map((x) => x.r ?? x.en), [w.r ?? w.en], 3, w.t),
        audioText: w.t,
        tipTag: tag,
      }),
    );
    lessons.push({ id: `${topicId}-L1`, order: 1, title: "Character drills", kind: "LESSON", exercises: drills });
    n = 0;
    const l2 = [
      mk("L2", {
        type: "TAP_PAIRS",
        prompt: "Match the characters to their sounds",
        promptLang: "en",
        answers: ["*"],
        distractors: [],
        pairs: W.slice(0, 5).map((w) => [w.t, w.r ?? w.en]),
      }),
      ...W.map((w) =>
        mk("L2", {
          type: "LISTEN_TAP",
          prompt: "Tap what you hear",
          promptLang: "en",
          answers: [w.t],
          distractors: pickOthers(W.map((x) => x.t), [w.t], 3, "lt" + w.t),
          audioText: w.t,
        }),
      ),
      ...S.map((s) =>
        mk("L2", {
          type: "TYPE_TRANSLATION",
          prompt: displayText(s.t, sp),
          promptLang: lang,
          answers: uniq([s.r ?? "", ...englishAnswers(s)]),
          distractors: [],
          tipTag: tag,
        }),
      ),
    ];
    lessons.push({ id: `${topicId}-L2`, order: 2, title: "Reading practice", kind: "LESSON", exercises: l2 });
    n = 0;
    lessons.push({
      id: `${topicId}-L3`,
      order: 3,
      title: "Writing",
      kind: "STORY",
      exercises: [
        mk("L3", { type: "WRITE", prompt: topic.writePrompt, promptLang: "en", answers: [], distractors: [], tipTag: tag }),
        mk("L3", {
          type: "SUMMARIZE",
          prompt: "Read the text, then summarize it in your own words.",
          promptLang: "en",
          answers: topic.story.keyPoints,
          distractors: [],
          sourceText: displayText(topic.story.text, sp),
          audioText: displayText(topic.story.text, sp),
          tipTag: tag,
        }),
      ],
    });
    n = 0;
    const mastery = W.map((w) =>
      mk("M", { type: "CHARACTER_DRILL", prompt: w.t, promptLang: lang, answers: [w.r ?? w.en], distractors: [], tipTag: tag }),
    ).concat(
      S.map((s) =>
        mk("M", {
          type: "TYPE_TRANSLATION",
          prompt: displayText(s.t, sp),
          promptLang: lang,
          answers: uniq([s.r ?? "", ...englishAnswers(s)]),
          distractors: [],
        }),
      ),
      W.slice(0, 4).map((w) =>
        mk("M", {
          type: "LISTEN_TAP",
          prompt: "Tap what you hear",
          promptLang: "en",
          answers: [w.t],
          distractors: pickOthers(W.map((x) => x.t), [w.t], 3, "m" + w.t),
          audioText: w.t,
        }),
      ),
    );
    return { lessons, mastery };
  }

  // ── Lesson 1: Words (recognition) ──
  n = 0;
  const l1: GeneratedExercise[] = [];
  for (const w of W) {
    if (w.e) {
      l1.push(
        mk("L1", {
          type: "PICTURE_SELECT",
          prompt: displayText(w.t, sp),
          promptLang: lang,
          answers: [w.e],
          distractors: pickOthers(W.map((x) => x.e ?? ""), [w.e], 3, "ps" + w.t),
          image: w.e,
          audioText: displayText(w.t, sp),
        }),
      );
    }
  }
  l1.push(
    mk("L1", {
      type: "TAP_PAIRS",
      prompt: "Tap the matching pairs",
      promptLang: "en",
      answers: ["*"],
      distractors: [],
      pairs: W.slice(0, 5).map((w) => [displayText(w.t, sp), w.en]),
    }),
  );
  for (const w of W.slice(0, 3)) {
    l1.push(
      mk("L1", {
        type: "LISTEN_TAP",
        prompt: "Tap what you hear",
        promptLang: "en",
        answers: [displayText(w.t, sp)],
        distractors: pickOthers(W.map((x) => displayText(x.t, sp)), [w.t], 3, "lt" + w.t),
        audioText: displayText(w.t, sp),
      }),
    );
  }
  for (const w of W.slice(3)) {
    l1.push(
      mk("L1", {
        type: "TYPE_TRANSLATION",
        prompt: w.en,
        promptLang: "en",
        answers: targetAnswers(w, sp),
        distractors: pickOthers(allWords.map((x) => displayText(x.t, sp)), [w.t], 4, "tt" + w.t),
        tipTag: tag,
      }),
    );
  }
  lessons.push({ id: `${topicId}-L1`, order: 1, title: "Words", kind: "LESSON", exercises: l1 });

  // ── Lesson 2: Sentences (recognition → production) ──
  n = 0;
  const l2: GeneratedExercise[] = [];
  for (const s of S) {
    const toks = tokens(s.t);
    const blankIdx = toks.reduce((best, t, i) => (t.length > toks[best].length ? i : best), 0);
    const blank = toks[blankIdx];
    const masked = toks.map((t, i) => (i === blankIdx ? "___" : t)).join(" ");
    l2.push(
      mk("L2", {
        type: "MISSING_WORD",
        prompt: displayText(masked, sp) + `\n(${s.en})`,
        promptLang: lang,
        answers: [blank],
        distractors: pickOthers(allWords.flatMap((w) => tokens(w.t)), [blank], 3, "mw" + s.t),
        tipTag: tag,
      }),
    );
  }
  for (const s of S) {
    l2.push(
      mk("L2", {
        type: "WORD_BANK",
        prompt: s.en,
        promptLang: "en",
        answers: targetAnswers(s, sp),
        distractors: bankTiles(s.t, allSentences, "wb" + s.t),
        tipTag: tag,
      }),
    );
  }
  l2.push(
    mk("L2", {
      type: "LISTEN_TAP",
      prompt: "Tap what you hear",
      promptLang: "en",
      answers: [displayText(S[0].t, sp)],
      distractors: pickOthers(allSentences.map((x) => displayText(x.t, sp)), [displayText(S[0].t, sp)], 3, "lts" + S[0].t),
      audioText: displayText(S[0].t, sp),
    }),
  );
  for (const s of S) {
    l2.push(
      mk("L2", {
        type: "TYPE_TRANSLATION",
        prompt: displayText(s.t, sp),
        promptLang: lang,
        answers: englishAnswers(s),
        distractors: pickOthers(allSentences.flatMap((x) => tokens(x.en)), tokens(s.en), 4, "tte" + s.t),
        tipTag: tag,
      }),
    );
  }
  l2.push(
    mk("L2", {
      type: "SPEAK",
      prompt: displayText(S[0].t, sp),
      promptLang: lang,
      answers: targetAnswers(S[0], sp),
      distractors: [],
      audioText: displayText(S[0].t, sp),
    }),
  );
  lessons.push({ id: `${topicId}-L2`, order: 2, title: "Sentences", kind: "LESSON", exercises: l2 });

  // ── Lesson 3: Story & writing ──
  n = 0;
  lessons.push({
    id: `${topicId}-L3`,
    order: 3,
    title: "Story & writing",
    kind: "STORY",
    exercises: [
      mk("L3", {
        type: "SUMMARIZE",
        prompt: `Read the story, then summarize it in ${course.name}.`,
        promptLang: "en",
        answers: topic.story.keyPoints,
        distractors: [],
        sourceText: displayText(topic.story.text, sp),
        audioText: displayText(topic.story.text, sp),
        tipTag: tag,
      }),
      mk("L3", {
        type: "WRITE",
        prompt: `${topic.writePrompt} (in ${course.name})`,
        promptLang: "en",
        answers: [],
        distractors: [],
        tipTag: tag,
      }),
    ],
  });

  // ── Mastery pool: production-heavy, no hints ──
  n = 0;
  const mastery: GeneratedExercise[] = [
    ...W.map((w) =>
      mk("M", { type: "TYPE_TRANSLATION", prompt: w.en, promptLang: "en", answers: targetAnswers(w, sp), distractors: [], tipTag: tag }),
    ),
    ...S.map((s) =>
      mk("M", { type: "TYPE_TRANSLATION", prompt: s.en, promptLang: "en", answers: targetAnswers(s, sp), distractors: [], tipTag: tag }),
    ),
    ...S.map((s) =>
      mk("M", {
        type: "TYPE_TRANSLATION",
        prompt: displayText(s.t, sp),
        promptLang: lang,
        answers: englishAnswers(s),
        distractors: [],
        tipTag: tag,
      }),
    ),
    ...W.slice(0, 3).map((w) =>
      mk("M", {
        type: "LISTEN_TAP",
        prompt: "Tap what you hear",
        promptLang: "en",
        answers: [displayText(w.t, sp)],
        distractors: pickOthers(allWords.map((x) => displayText(x.t, sp)), [w.t], 3, "mlt" + w.t),
        audioText: displayText(w.t, sp),
      }),
    ),
    ...S.slice(0, 2).map((s) =>
      mk("M", {
        type: "SPEAK",
        prompt: displayText(s.t, sp),
        promptLang: lang,
        answers: targetAnswers(s, sp),
        distractors: [],
        audioText: displayText(s.t, sp),
      }),
    ),
    ...S.slice(0, 2).map((s) =>
      mk("M", {
        type: "WORD_BANK",
        prompt: s.en,
        promptLang: "en",
        answers: targetAnswers(s, sp),
        distractors: bankTiles(s.t, allSentences, "mwb" + s.t),
        tipTag: tag,
      }),
    ),
  ];
  return { lessons, mastery };
}

/**
 * WORD_BANK exercises store their complete tile set (answer tokens + 3 extra
 * tokens, shuffled) in `distractors`, because spaceless scripts lose token
 * boundaries in the display answer.
 */
function bankTiles(t: string, allSentences: Sentence[], seed: string): string[] {
  const own = tokens(t);
  const extra = pickOthers(allSentences.flatMap((x) => tokens(x.t)), own, 3, seed);
  return seededShuffle([...own, ...extra], seed + "tiles");
}

/** Tiles for "Help me!" on a typing exercise: answer tokens + distractors, shuffled. */
export function helpMeTiles(answer: string, distractors: string[], seed: string): string[] {
  return seededShuffle([...tokens(answer), ...distractors.slice(0, 4)], seed);
}

export { tokens as splitTokens };
