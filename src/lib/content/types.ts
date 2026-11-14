import { z } from "zod";

export const SLOTS = ["HEAD", "FACE", "BODY", "HAND", "BACK", "AURA"] as const;
export const RARITIES = ["COMMON", "RARE", "EPIC", "LEGENDARY"] as const;
export const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;

/** A vocabulary item. `t` = target-language text, `en` = English gloss. */
export const WordSchema = z.object({
  t: z.string().min(1),
  en: z.string().min(1),
  e: z.string().optional(), // emoji used for PICTURE_SELECT
  r: z.string().optional(), // romanization (also accepted when typing)
  enAlt: z.array(z.string()).optional(),
});

/**
 * A sentence. For languages written without spaces (ja) `t` uses single spaces
 * as token boundaries for word-bank tiles; they are stripped for display.
 */
export const SentenceSchema = z.object({
  t: z.string().min(1),
  en: z.string().min(1),
  alt: z.array(z.string()).optional(), // other accepted target-language answers
  enAlt: z.array(z.string()).optional(), // other accepted English answers
  r: z.string().optional(),
});

export const TipSchema = z.object({
  title: z.string(),
  body: z.string(),
  table: z.object({ headers: z.array(z.string()), rows: z.array(z.array(z.string())) }).optional(),
  tags: z.array(z.string()),
});

export const CardSchema = z.object({ front: z.string(), back: z.string(), example: z.string().optional() });

export const CosmeticSchema = z.object({
  name: z.string(),
  slot: z.enum(SLOTS),
  shape: z.string(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  rarity: z.enum(RARITIES),
});

export const TopicSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  emoji: z.string(),
  cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  words: z.array(WordSchema).min(4),
  sentences: z.array(SentenceSchema).min(2),
  tip: TipSchema,
  cards: z.array(CardSchema).min(1),
  story: z.object({ text: z.string(), en: z.string(), keyPoints: z.array(z.string()).min(1) }),
  writePrompt: z.string(),
  cosmetic: CosmeticSchema,
  kind: z.enum(["TOPIC", "SCRIPT_DOJO"]).default("TOPIC"),
});

export const RegionSchema = z.object({
  level: z.enum(LEVELS),
  name: z.string(),
  color: z.string(),
  topics: z.array(TopicSchema).min(1),
});

export const SourceSchema = z.object({
  id: z.string(),
  dataset: z.string(),
  license: z.string(),
  url: z.string().optional(),
  attribution: z.string().optional(),
});

export const CourseSchema = z.object({
  id: z.string(),
  name: z.string(),
  nativeName: z.string(),
  mapTheme: z.string(),
  scriptType: z.enum(["LATIN", "KANA", "HANGUL", "HANZI", "CYRILLIC"]),
  ttsLocale: z.string(),
  spaceless: z.boolean().default(false),
  source: SourceSchema,
  regions: z.array(RegionSchema).length(3),
});

export type Word = z.infer<typeof WordSchema>;
export type Sentence = z.infer<typeof SentenceSchema>;
export type TopicContent = z.input<typeof TopicSchema>;
export type Course = z.input<typeof CourseSchema>;
export type ParsedCourse = z.output<typeof CourseSchema>;
export type ParsedTopic = z.output<typeof TopicSchema>;
export type Slot = (typeof SLOTS)[number];
export type Level = (typeof LEVELS)[number];

/** Remove token-boundary spaces for display in spaceless scripts. */
export function displayText(t: string, spaceless: boolean): string {
  return spaceless ? t.replace(/ /g, "") : t;
}
