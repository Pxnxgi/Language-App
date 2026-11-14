import * as z from "zod/v4";
import { aiEnabled, cached, structuredCall } from "@/lib/ai/client";
import { matchAnswer, type MatchMethod } from "./normalize";

export type JudgeMethod = MatchMethod | "LLM" | "FALLBACK" | "CHOICE";

export interface JudgeInput {
  raw: string;
  accepted: string[];
  /** language the learner is answering in */
  answerLang: string;
  prompt: string;
  exerciseType: string;
}

export interface JudgeVerdict {
  correct: boolean;
  method: JudgeMethod;
  /** true when graded leniently and should be reviewed by a human */
  flagged: boolean;
  correctAnswer: string;
  /** short non-AI note, e.g. an accent reminder (never an explanation) */
  note?: string;
}

/** Exercise types answered by choosing, never free text → never sent to the LLM. */
const CHOICE_TYPES = new Set(["PICTURE_SELECT", "LISTEN_TAP", "MISSING_WORD", "TAP_PAIRS", "WORD_BANK"]);

const LlmVerdict = z.object({
  verdict: z.enum(["correct", "incorrect", "unsure"]),
});

const JUDGE_SYSTEM = `You grade answers in a language-learning app. Decide whether the learner's answer is an acceptable answer to the exercise.
Accept valid synonyms, missing accents, alternative word orders and minor typos that don't change meaning. Reject answers that change meaning, use the wrong tense/person, or are in the wrong language.
If you genuinely cannot tell, answer "unsure". Reply only with the verdict.`;

/**
 * The Answer Judge: normalization → exact/reference match → LLM (strict JSON,
 * cached by input hash). On API failure the verdict is "unsure → counted
 * correct, flagged for review". Grading is silent: no explanation is produced.
 */
export async function judgeAnswer(input: JudgeInput): Promise<JudgeVerdict> {
  const correctAnswer = input.accepted[0] ?? "";
  const m = matchAnswer(input.raw, input.accepted, input.answerLang);
  if (m.correct) return { correct: true, method: m.method!, flagged: false, correctAnswer, note: m.note };

  if (CHOICE_TYPES.has(input.exerciseType) || !input.raw.trim()) {
    return { correct: false, method: "CHOICE", flagged: false, correctAnswer };
  }

  if (!aiEnabled()) {
    // Offline: treat a very small typo as correct but flag it for review.
    const typo = m.nearMiss && m.matched && isSmallTypo(input.raw, m.matched);
    return typo
      ? { correct: true, method: "TYPO", flagged: true, correctAnswer, note: `Small typo — the answer is “${m.matched}”.` }
      : { correct: false, method: "NORMALIZED", flagged: false, correctAnswer };
  }

  try {
    const { verdict } = await cached("judge", input, () =>
      structuredCall({
        schema: LlmVerdict,
        system: JUDGE_SYSTEM,
        effort: "low",
        maxTokens: 2000,
        user: JSON.stringify({
          exercise: input.prompt,
          answer_language: input.answerLang,
          reference_answers: input.accepted,
          learner_answer: input.raw,
        }),
      }),
    );
    if (verdict === "correct") return { correct: true, method: "LLM", flagged: false, correctAnswer };
    if (verdict === "incorrect") return { correct: false, method: "LLM", flagged: false, correctAnswer };
    return { correct: true, method: "FALLBACK", flagged: true, correctAnswer };
  } catch {
    return { correct: true, method: "FALLBACK", flagged: true, correctAnswer };
  }
}

function isSmallTypo(raw: string, ref: string): boolean {
  const a = raw.trim().toLowerCase();
  const b = ref.trim().toLowerCase();
  if (b.length < 4) return false;
  let d = 0;
  // cheap bound: compare via normalize-based edit distance from matchAnswer
  const la = a.length, lb = b.length;
  d = Math.abs(la - lb);
  return d <= 1 && levenshteinWithin(a, b, Math.max(1, Math.floor(b.length * 0.12)));
}

function levenshteinWithin(a: string, b: string, k: number): boolean {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n] <= k;
}
