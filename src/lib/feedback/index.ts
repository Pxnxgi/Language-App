import "server-only";
import { createHash } from "node:crypto";
import { db, parseJson } from "@/lib/db";
import { aiEnabled, cached, modelName, structuredCall } from "@/lib/ai/client";
import { LlmFeedbackSchema, MAX_ISSUES, type FeedbackResult, type LlmFeedback } from "./schema";
import { applyFixes, countPatterns, linkTips, repairIssues } from "./validate";
import { offlineIssues, summaryNotes } from "./offline";

export const FEEDBACK_RATE_LIMIT_PER_HOUR = 40;

export class RateLimitedError extends Error {}

export interface FeedbackRequestInput {
  userId: string;
  languageId: string;
  context: string; // "exercise:<id>", "tutor", "plaza:<itemId>", "translate"
  text: string;
  sourceText?: string | null;
  keyPoints?: string[];
  topicId?: string | null;
  learnerLevel?: string;
  nativeLang?: string;
  wantMoreNatural?: boolean;
}

const LANG_NAME: Record<string, string> = { es: "Spanish", ja: "Japanese", en: "English" };

function systemPrompt(i: FeedbackRequestInput): string {
  const native = LANG_NAME[i.nativeLang ?? "en"] ?? "English";
  return `You are the Writing Coach in a language-learning app. The learner is writing in ${LANG_NAME[i.languageId] ?? i.languageId} at ${i.learnerLevel ?? "BEGINNER"} level; their native language is ${native}.
Rules:
- Only flag real errors. Do not restyle text that is already correct. If you are unsure whether something is an error, leave it out.
- Return at most ${MAX_ISSUES} issues, most important first.
- For each issue give exact character offsets [start, end) into the learner's text, the original span, a minimal fix for just that span, a subcategory, and a one- or two-sentence explanation written in ${native}, pitched at the learner's level.
- corrected_text keeps the learner's own wording and only applies your fixes.
- more_natural: ${i.wantMoreNatural ? "a more natural rewrite" : "null (the learner did not ask for it)"}.
- If there are no errors, set no_errors to true and return an empty issues list.
${i.sourceText ? "- This is a summary of the source text. In content_notes, list key points that are missing (kind \"missing\"), ideas not in the source (\"invented\"), and points told in the wrong order (\"order\")." : "- content_notes must be empty."}`;
}

async function llmFeedback(i: FeedbackRequestInput): Promise<LlmFeedback> {
  return cached("feedback", { text: i.text, src: i.sourceText ?? null, lang: i.languageId, natural: !!i.wantMoreNatural, lvl: i.learnerLevel }, () =>
    structuredCall({
      schema: LlmFeedbackSchema,
      system: systemPrompt(i),
      effort: "medium",
      maxTokens: 12000,
      user: JSON.stringify({ learner_text: i.text, source_text: i.sourceText ?? null, key_points: i.keyPoints ?? [] }),
    }),
  );
}

/** Pure part (no DB): produce validated feedback for a text. */
export async function analyzeText(i: FeedbackRequestInput): Promise<Omit<FeedbackResult, "requestId">> {
  if (aiEnabled()) {
    const out = await llmFeedback(i);
    const issues = repairIssues(i.text, out.issues);
    return {
      noErrors: issues.length === 0,
      issues,
      correctedText: issues.length ? applyFixes(i.text, issues) : i.text,
      moreNatural: i.wantMoreNatural ? out.more_natural : null,
      contentNotes: i.sourceText ? out.content_notes : [],
      model: modelName(),
    };
  }
  const issues = repairIssues(i.text, offlineIssues(i.text, i.languageId));
  const contentNotes =
    i.sourceText && i.keyPoints?.length ? summaryNotes(i.text, i.keyPoints, i.sourceText, i.languageId === "ja") : [];
  return {
    noErrors: issues.length === 0,
    issues,
    correctedText: applyFixes(i.text, issues),
    moreNatural: null,
    contentNotes,
    model: modelName(),
  };
}

/**
 * Called only when the learner taps "Get feedback". Rate-limited per user,
 * cached by text hash, persisted as FeedbackRequest/FeedbackIssue, and feeds
 * MistakePattern counts ("Your common mistakes").
 */
export async function requestWritingFeedback(i: FeedbackRequestInput): Promise<FeedbackResult> {
  const text = i.text.trim();
  if (!text) throw new Error("Write something first.");
  if (text.length > 2000) throw new Error("That text is too long for feedback (max 2000 characters).");
  const since = new Date(Date.now() - 3600_000);
  const recent = await db.feedbackRequest.count({ where: { userId: i.userId, createdAt: { gte: since } } });
  if (recent >= FEEDBACK_RATE_LIMIT_PER_HOUR) throw new RateLimitedError("You've asked for a lot of feedback this hour. Try again later.");

  const textHash = createHash("sha256").update(`${i.languageId}|${text}|${i.sourceText ?? ""}|${i.wantMoreNatural ? 1 : 0}`).digest("hex");
  const result = await analyzeText({ ...i, text });

  const tips = await db.learningTip.findMany({
    where: { topic: { region: { languageId: i.languageId } } },
    select: { id: true, title: true, tags: true, topicId: true },
  });
  const linked = linkTips(
    result.issues,
    tips.map((t) => ({ ...t, tags: parseJson<string[]>(t.tags, []) })),
    i.topicId,
  );

  const req = await db.feedbackRequest.create({
    data: {
      userId: i.userId,
      languageId: i.languageId,
      context: i.context,
      learnerText: text,
      sourceText: i.sourceText ?? null,
      textHash,
      model: result.model,
      noErrors: result.noErrors,
      correctedText: result.correctedText,
      contentNotes: JSON.stringify(result.contentNotes),
      issues: {
        create: linked.map((x) => ({
          start: x.start,
          end: x.end,
          category: x.category,
          subcategory: x.subcategory,
          original: x.original,
          fix: x.fix,
          explanation: x.explanation,
          tipId: x.tipId,
        })),
      },
    },
    include: { issues: true },
  });

  for (const [subcategory, { category, count }] of countPatterns(linked)) {
    const tip = linked.find((x) => x.subcategory === subcategory && x.tipId);
    const tipTopic = tip ? tips.find((t) => t.id === tip.tipId)?.topicId : undefined;
    await db.mistakePattern.upsert({
      where: { userId_languageId_subcategory: { userId: i.userId, languageId: i.languageId, subcategory } },
      create: { userId: i.userId, languageId: i.languageId, subcategory, category, count, drillTopicId: tipTopic ?? null },
      update: { count: { increment: count }, lastSeen: new Date(), ...(tipTopic ? { drillTopicId: tipTopic } : {}) },
    });
  }

  const withIds = linked.map((x) => {
    const row = req.issues.find((r) => r.start === x.start && r.end === x.end);
    return { ...x, id: row?.id, tipTopicId: x.tipId ? tips.find((t) => t.id === x.tipId)?.topicId ?? null : null };
  });
  return { ...result, issues: withIds, requestId: req.id };
}
