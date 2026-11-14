import * as z from "zod/v4";

export const CATEGORIES = ["GRAMMAR", "SEQUENCING", "SPELLING", "WORD_CHOICE"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Subcategory → category. Subcategories double as Learning Tip tags. */
export const SUBCATEGORIES: Record<string, Category> = {
  agreement: "GRAMMAR",
  gender: "GRAMMAR",
  conjugation: "GRAMMAR",
  tense: "GRAMMAR",
  articles: "GRAMMAR",
  particles: "GRAMMAR",
  prepositions: "GRAMMAR",
  word_order: "SEQUENCING",
  clause_order: "SEQUENCING",
  adjective_placement: "SEQUENCING",
  connectors: "SEQUENCING",
  spelling: "SPELLING",
  accents: "SPELLING",
  false_friends: "WORD_CHOICE",
  register: "WORD_CHOICE",
  word_choice: "WORD_CHOICE",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  GRAMMAR: "Grammar",
  SEQUENCING: "Sequencing",
  SPELLING: "Spelling & accents",
  WORD_CHOICE: "Word choice",
};

/** Schema the LLM must return (validated; offsets are then repaired). */
export const LlmFeedbackSchema = z.object({
  no_errors: z.boolean(),
  issues: z.array(
    z.object({
      start: z.number().int(),
      end: z.number().int(),
      original: z.string(),
      subcategory: z.enum(Object.keys(SUBCATEGORIES) as [string, ...string[]]),
      fix: z.string(),
      explanation: z.string(),
    }),
  ),
  corrected_text: z.string(),
  more_natural: z.string().nullable(),
  content_notes: z.array(
    z.object({ kind: z.enum(["missing", "invented", "order"]), text: z.string() }),
  ),
});
export type LlmFeedback = z.infer<typeof LlmFeedbackSchema>;

export interface FeedbackIssueOut {
  start: number;
  end: number;
  original: string;
  category: Category;
  subcategory: string;
  fix: string;
  explanation: string;
  tipId?: string | null;
  tipTitle?: string | null;
  tipTopicId?: string | null;
  /** FeedbackIssue row id (for "Ask the Tutor") */
  id?: string;
}

export interface ContentNote {
  kind: "missing" | "invented" | "order";
  text: string;
}

export interface FeedbackResult {
  requestId?: string;
  noErrors: boolean;
  issues: FeedbackIssueOut[];
  correctedText: string;
  moreNatural: string | null;
  contentNotes: ContentNote[];
  model: string;
}

export const MAX_ISSUES = 8;
