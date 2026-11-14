/**
 * Unlock rules for the world map.
 * - Topics inside a region unlock in order (each lists the topics it needs in `unlockAfter`).
 * - A region's first topic needs REGION_GATE topics cleared in the previous region,
 *   unless the learner's placement test already reached that region.
 * - Script Dojo nodes are always available.
 * - Fog of war covers regions that have no available topic yet.
 */
export const LEVEL_ORDER = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
export const REGION_GATE = 3;

export type NodeState = "LOCKED" | "AVAILABLE" | "CLEARED" | "MASTERED";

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

export function topicState(t: MapTopic, topics: MapTopic[], p: Progress): NodeState {
  const tier = p.mastery.get(t.id);
  if (tier) return tier;
  if (t.kind === "SCRIPT_DOJO") return "AVAILABLE";
  if (!regionUnlocked(t.regionOrder, topics, p)) return "LOCKED";
  return t.unlockAfter.every((id) => p.mastery.has(id)) ? "AVAILABLE" : "LOCKED";
}

export function computeMapStates(topics: MapTopic[], p: Progress): Map<string, NodeState> {
  return new Map(topics.map((t) => [t.id, topicState(t, topics, p)]));
}

/** A region is fogged until at least one of its topics is reachable. */
export function regionFogged(regionOrder: number, topics: MapTopic[], states: Map<string, NodeState>): boolean {
  return !topics.some((t) => t.regionOrder === regionOrder && t.kind !== "SCRIPT_DOJO" && states.get(t.id) !== "LOCKED");
}
