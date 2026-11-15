import "server-only";
import type { Exercise } from "@prisma/client";
import { db, parseJson } from "@/lib/db";
import { helpMeTiles, seededShuffle } from "@/lib/content/generator";
import { computeMapStates, regionFogged, type MapTopic, type NodeState } from "@/lib/unlock";

export interface ExerciseDTO {
  id: string;
  type: string;
  prompt: string;
  promptLang: string;
  /** choices for PICTURE_SELECT / LISTEN_TAP / MISSING_WORD / CHARACTER_DRILL (lesson mode) */
  options?: string[];
  /** tiles for WORD_BANK */
  tiles?: string[];
  /** LingoDeer-style "Help me!" tiles for typing exercises (lessons only) */
  helpTiles?: string[];
  pairs?: [string, string][];
  audioText?: string | null;
  image?: string | null;
  sourceText?: string | null;
  tipTag?: string | null;
  /** language the learner answers in */
  answerLang: string;
}

export function answerLangFor(e: Pick<Exercise, "type" | "promptLang">, targetLang: string): string {
  switch (e.type) {
    case "CHARACTER_DRILL":
      return "en";
    case "TYPE_TRANSLATION":
      return e.promptLang === "en" ? targetLang : "en";
    case "TAP_PAIRS":
    case "PICTURE_SELECT":
      return "en";
    default:
      return targetLang;
  }
}

/** Strip answers before sending an exercise to the browser. */
export function toDTO(e: Exercise, targetLang: string, mode: "lesson" | "mastery"): ExerciseDTO {
  const answers = parseJson<string[]>(e.answers, []);
  const distractors = parseJson<string[]>(e.distractors, []);
  const dto: ExerciseDTO = {
    id: e.id,
    type: e.type,
    prompt: e.prompt,
    promptLang: e.promptLang,
    audioText: e.audioText,
    image: e.image,
    sourceText: e.sourceText,
    tipTag: e.tipTag,
    answerLang: answerLangFor(e, targetLang),
  };
  const choice = ["PICTURE_SELECT", "LISTEN_TAP", "MISSING_WORD"].includes(e.type) || (e.type === "CHARACTER_DRILL" && mode === "lesson");
  if (choice && answers[0]) dto.options = seededShuffle([answers[0], ...distractors.slice(0, 3)], e.id);
  if (e.type === "WORD_BANK") dto.tiles = distractors;
  if (e.type === "TAP_PAIRS") dto.pairs = parseJson<[string, string][]>(e.pairs, []);
  if (mode === "lesson" && e.type === "TYPE_TRANSLATION" && answers[0] && distractors.length)
    dto.helpTiles = helpMeTiles(answers[0], distractors, e.id);
  return dto;
}

export async function getLanguages() {
  return db.language.findMany({ orderBy: { name: "asc" } });
}

export interface MapData {
  language: { id: string; name: string; nativeName: string; mapTheme: string; scriptType: string };
  regions: { id: string; level: string; name: string; order: number; color: string; x: number; y: number; w: number; h: number; fogged: boolean }[];
  topics: { id: string; slug: string; name: string; emoji: string; cefr: string; kind: string; level: string; x: number; y: number; state: NodeState; regionOrder: number; cosmeticName: string | null; bestAccuracy: number | null }[];
  dueCount: number;
}

export async function getWorldMap(userId: string, languageId: string, placementLevel: string): Promise<MapData | null> {
  const language = await db.language.findUnique({
    where: { id: languageId },
    include: { regions: { orderBy: { order: "asc" }, include: { topics: { orderBy: { order: "asc" }, include: { cosmetic: true } } } } },
  });
  if (!language) return null;
  const masteries = await db.mastery.findMany({ where: { userId, topic: { region: { languageId } } } });
  const mastery = new Map(masteries.map((m) => [m.topicId, m.tier as "CLEARED" | "MASTERED"]));
  const mapTopics: MapTopic[] = language.regions.flatMap((r) =>
    r.topics.map((t) => ({ id: t.id, regionOrder: r.order, kind: t.kind, unlockAfter: parseJson<string[]>(t.unlockAfter, []) })),
  );
  const states = computeMapStates(mapTopics, { mastery, placementLevel });
  const dueCount = await db.srsCard.count({ where: { userId, languageId, dueAt: { lte: new Date() } } });
  return {
    language: { id: language.id, name: language.name, nativeName: language.nativeName, mapTheme: language.mapTheme, scriptType: language.scriptType },
    regions: language.regions.map((r) => ({
      id: r.id,
      level: r.level,
      name: r.name,
      order: r.order,
      color: r.color,
      x: r.mapX,
      y: r.mapY,
      w: r.mapW,
      h: r.mapH,
      fogged: regionFogged(r.order, mapTopics, states),
    })),
    topics: language.regions.flatMap((r) =>
      r.topics.map((t) => ({
        id: t.id,
        slug: t.slug,
        level: r.level,
        bestAccuracy: masteries.find((m) => m.topicId === t.id)?.bestAccuracy ?? null,
        name: t.name,
        emoji: t.emoji,
        cefr: t.cefr,
        kind: t.kind,
        x: t.mapX,
        y: t.mapY,
        state: states.get(t.id) ?? "LOCKED",
        regionOrder: r.order,
        cosmeticName: t.cosmetic?.name ?? null,
      })),
    ),
    dueCount,
  };
}

/** State of a single topic for the current user (used to guard lesson/quiz access). */
export async function topicStateFor(userId: string, topicId: string, placementLevel: string): Promise<NodeState> {
  const topic = await db.topic.findUnique({ where: { id: topicId }, include: { region: true } });
  if (!topic) return "LOCKED";
  const map = await getWorldMap(userId, topic.region.languageId, placementLevel);
  return map?.topics.find((t) => t.id === topicId)?.state ?? "LOCKED";
}

export async function getTopicPage(userId: string, topicId: string) {
  const topic = await db.topic.findUnique({
    where: { id: topicId },
    include: {
      region: { include: { language: true } },
      tips: { orderBy: { order: "asc" } },
      cards: true,
      lessons: { orderBy: { order: "asc" }, include: { progress: { where: { userId } }, _count: { select: { exercises: true } } } },
      cosmetic: true,
      title: true,
      masteries: { where: { userId } },
    },
  });
  return topic;
}
