"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { COURSES } from "../../../data/content";
import { seededShuffle } from "@/lib/content/generator";
import { EYE_OPTIONS, HAIR_COLORS, HAIR_OPTIONS, SKIN_OPTIONS, BODY_OPTIONS } from "@/features/avatar/Chibi";

export interface PlacementQuestion {
  id: number;
  prompt: string;
  options: string[];
}

function placementPool(languageId: string) {
  const course = COURSES.find((c) => c.id === languageId);
  const mid = course?.regions.find((r) => r.level === "INTERMEDIATE");
  const words = mid?.topics.flatMap((t) => t.words) ?? [];
  return seededShuffle(words, `placement-${languageId}`).slice(0, 5);
}

/** 5 intermediate vocabulary questions; 4/5 correct unlocks the Intermediate region. */
export async function getPlacementTest(languageId: string): Promise<PlacementQuestion[]> {
  const course = COURSES.find((c) => c.id === languageId);
  const all = course?.regions.flatMap((r) => r.topics.flatMap((t) => t.words)) ?? [];
  return placementPool(languageId).map((w, i) => ({
    id: i,
    prompt: w.t.replace(/ /g, course?.spaceless ? "" : " "),
    options: seededShuffle(
      [w.en, ...seededShuffle(all.filter((x) => x.en !== w.en), `${w.t}-d`).slice(0, 3).map((x) => x.en)],
      `${w.t}-o`,
    ),
  }));
}

const Schema = z.object({
  languageId: z.enum(["es", "ja"]),
  displayName: z.string().trim().min(1).max(24),
  birthYear: z.coerce.number().int().min(1900).max(new Date().getUTCFullYear()),
  placementAnswers: z.array(z.string()).max(5).optional(),
  skin: z.enum(SKIN_OPTIONS as [string, ...string[]]),
  hair: z.enum(HAIR_OPTIONS as [string, ...string[]]),
  hairColor: z.enum(HAIR_COLORS as [string, ...string[]]),
  eyes: z.enum(EYE_OPTIONS as [string, ...string[]]),
  body: z.enum(BODY_OPTIONS as [string, ...string[]]),
});

export type OnboardingInput = z.input<typeof Schema>;

export async function completeOnboarding(input: OnboardingInput): Promise<{ error?: string }> {
  const user = await requireUser({ allowNotOnboarded: true });
  const parsed = Schema.safeParse(input);
  if (!parsed.success) return { error: "Please complete every step." };
  const d = parsed.data;
  let placementLevel = "BEGINNER";
  if (d.placementAnswers?.length) {
    const pool = placementPool(d.languageId);
    const score = pool.filter((w, i) => d.placementAnswers![i] === w.en).length;
    if (score >= 4) placementLevel = "INTERMEDIATE";
  }
  const age = new Date().getUTCFullYear() - d.birthYear;
  await db.user.update({
    where: { id: user.id },
    data: {
      activeLangId: d.languageId,
      birthYear: d.birthYear,
      placementLevel,
      onboardedAt: new Date(),
      profile: {
        upsert: {
          create: { displayName: d.displayName, isPublic: age >= 13 },
          update: { displayName: d.displayName, isPublic: age >= 13 },
        },
      },
      avatar: {
        upsert: {
          create: { skin: d.skin, hair: d.hair, hairColor: d.hairColor, eyes: d.eyes, body: d.body },
          update: { skin: d.skin, hair: d.hair, hairColor: d.hairColor, eyes: d.eyes, body: d.body },
        },
      },
    },
  });
  redirect(`/map${placementLevel === "INTERMEDIATE" ? "?placed=1" : ""}`);
}
