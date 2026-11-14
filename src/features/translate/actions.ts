"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { translate } from "@/lib/ai/services";
import { addFlashcard } from "@/server/progress";

const Langs = z.enum(["en", "es", "ja"]);

export async function translateText(text: string, from: string, to: string) {
  const user = await requireUser();
  const t = z.string().trim().min(1).max(500).safeParse(text);
  const f = Langs.safeParse(from);
  const g = Langs.safeParse(to);
  if (!t.success || !f.success || !g.success || f.data === g.data) return { error: "Enter some text and pick two different languages." };
  try {
    const r = await translate(t.data, f.data, g.data);
    await db.translationHistory.create({
      data: { userId: user.id, sourceLang: f.data, targetLang: g.data, input: t.data, output: r.translation, romanization: r.romanization },
    });
    return { ...r };
  } catch {
    return { error: "Translation is unavailable right now. Please try again." };
  }
}

export async function saveToFlashcards(front: string, back: string, languageId: string) {
  const user = await requireUser();
  if (!["es", "ja"].includes(languageId) || !front.trim() || !back.trim()) return { error: "Nothing to save." };
  await addFlashcard(user.id, languageId, front.slice(0, 200), back.slice(0, 200));
  return { ok: true };
}
