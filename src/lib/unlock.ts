/**
 * Topic availability.
 *
 * "free" (default): open-world exploration. Every topic can be studied at any
 * time; nodes only show the learner's progress (available / cleared / mastered).
 *
 * "guided": the optional recommended path (future feature). Topics unlock in
 * order inside a level, and a level opens after REGION_GATE topics are cleared
 * in the one below, unless the placement test already reached it.
 */
export const LEVEL_ORDER = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
export const REGION_GATE = 3;

export type NodeState = "LOCKED" | "AVAILABLE" | "CLEARED" | "MASTERED";
export type ProgressionMode = "free" | "guided";

export interface MapTopic {
  id: string;
  regionOrder: number;
  kind: string;
  unlockAfter: string[];
}

export interface Progress {
  /** topicId → tier */
  mastery: Map<string, "CLEARED" | "MASTERED">;
  placementLevel: string;
}

export function regionUnlocked(regionOrder: number, topics: MapTopic[], p: Progress): boolean {
  if (regionOrder === 0) return true;
  if (LEVEL_ORDER.indexOf(p.placementLevel as (typeof LEVEL_ORDER)[number]) >= regionOrder) return true;
  const prev = topics.filter((t) => t.regionOrder === regionOrder - 1 && t.kind !== "SCRIPT_DOJO");
  const cleared = prev.filter((t) => p.mastery.has(t.id)).length;
  return cleared >= Math.min(REGION_GATE, prev.length);
}

export function topicState(t: MapTopic, topics: MapTopic[], p: Progress, mode: ProgressionMode = "free"): NodeState {
  const tier = p.mastery.get(t.id);
  if (tier) return tier;
  if (mode === "free" || t.kind === "SCRIPT_DOJO") return "AVAILABLE";
  if (!regionUnlocked(t.regionOrder, topics, p)) return "LOCKED";
  return t.unlockAfter.every((id) => p.mastery.has(id)) ? "AVAILABLE" : "LOCKED";
}

export function computeMapStates(topics: MapTopic[], p: Progress, mode: ProgressionMode = "free"): Map<string, NodeState> {
  return new Map(topics.map((t) => [t.id, topicState(t, topics, p, mode)]));
}

/** Guided mode only: a level is fogged until at least one of its topics is reachable. */
export function regionFogged(regionOrder: number, topics: MapTopic[], states: Map<string, NodeState>): boolean {
  return !topics.some((t) => t.regionOrder === regionOrder && t.kind !== "SCRIPT_DOJO" && states.get(t.id) !== "LOCKED");
}

/**
 * Recommended next topic (for a future guided track): the first topic at the
 * learner's level that isn't cleared yet.
 */
export function recommendedNext(topics: (MapTopic & { level?: string })[], p: Progress): string | null {
  const levelIdx = Math.max(0, LEVEL_ORDER.indexOf(p.placementLevel as (typeof LEVEL_ORDER)[number]));
  const ordered = [...topics].filter((t) => t.kind !== "SCRIPT_DOJO").sort((a, b) => a.regionOrder - b.regionOrder);
  return ordered.find((t) => t.regionOrder >= levelIdx && !p.mastery.has(t.id))?.id ?? ordered.find((t) => !p.mastery.has(t.id))?.id ?? null;
}
