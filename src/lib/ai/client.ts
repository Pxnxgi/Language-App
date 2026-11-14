import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type * as z from "zod/v4";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Single seam for every LLM call. When LLM_API_KEY is empty the app runs on
 * the offline (rule-based) providers in each service instead.
 *
 * Requests use Claude with the server-side refusal fallback enabled
 * (`fallbacks: "default"`), so a safety decline is retried on a fallback model
 * inside the same call instead of failing the learner's request.
 */
export const DEFAULT_MODEL = "claude-opus-5-5";
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export function aiEnabled(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export function modelName(): string {
  return aiEnabled() ? process.env.LLM_MODEL || DEFAULT_MODEL : "offline-rules";
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  client ??= new Anthropic({ apiKey: process.env.LLM_API_KEY });
  return client;
}

export class AiRefusalError extends Error {}

type Effort = "low" | "medium" | "high";

/** One structured-output call, validated against a Zod (v4) schema. */
export async function structuredCall<T>(opts: {
  schema: z.ZodType<T>;
  system: string;
  user: string;
  effort?: Effort;
  maxTokens?: number;
}): Promise<T> {
  const res = await getClient().beta.messages.parse({
    model: modelName(),
    max_tokens: opts.maxTokens ?? 8000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
    output_config: { effort: opts.effort ?? "low", format: betaZodOutputFormat(opts.schema) },
  });
  if (res.stop_reason === "refusal") throw new AiRefusalError("The model declined this request.");
  if (res.parsed_output == null) throw new Error("Model output did not match the schema.");
  return res.parsed_output as T;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/** Streaming plain-text chat (Tutor). Yields text deltas. */
export async function* streamChat(opts: { system: string; messages: ChatTurn[]; effort?: Effort }): AsyncGenerator<string> {
  const stream = getClient().beta.messages.stream({
    model: modelName(),
    max_tokens: 4000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    system: opts.system,
    messages: opts.messages,
    output_config: { effort: opts.effort ?? "low" },
  });
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
  }
  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") yield "\n\n(Sorry — I can't help with that one. Let's get back to your lesson!)";
}

/** Cache keyed by sha256(purpose + model + input). */
export function cacheKey(purpose: string, input: unknown): string {
  return createHash("sha256").update(`${purpose}|${modelName()}|${JSON.stringify(input)}`).digest("hex");
}

export async function cached<T>(purpose: string, input: unknown, compute: () => Promise<T>): Promise<T> {
  const key = cacheKey(purpose, input);
  const hit = await db.aiCache.findUnique({ where: { key } });
  if (hit) return JSON.parse(hit.value) as T;
  const value = await compute();
  await db.aiCache.upsert({
    where: { key },
    create: { key, purpose, value: JSON.stringify(value) },
    update: { value: JSON.stringify(value) },
  });
  return value;
}

export { Anthropic };
