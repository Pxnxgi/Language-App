import { MAX_ISSUES, SUBCATEGORIES, type Category, type FeedbackIssueOut } from "./schema";

export interface RawIssue {
  start: number;
  end: number;
  original: string;
  subcategory: string;
  fix: string;
  explanation: string;
}

function norm(s: string) {
  return s.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Make model output safe to render:
 * - reject issues whose offsets don't match the learner's text; repair them
 *   when the `original` span occurs elsewhere (nearest occurrence wins)
 * - drop issues whose fix equals the original (no-op "corrections")
 * - drop unknown subcategories and overlapping duplicates
 * - keep at most MAX_ISSUES, in the given (importance) order
 */
export function repairIssues(text: string, issues: RawIssue[]): FeedbackIssueOut[] {
  const out: FeedbackIssueOut[] = [];
  for (const raw of issues) {
    const category: Category | undefined = SUBCATEGORIES[raw.subcategory];
    if (!category) continue;
    if (!raw.original || norm(raw.fix) === norm(raw.original)) continue;
    let { start, end } = raw;
    if (!(start >= 0 && end <= text.length && start < end && text.slice(start, end) === raw.original)) {
      const found = nearestOccurrence(text, raw.original, start);
      if (found < 0) continue;
      start = found;
      end = found + raw.original.length;
    }
    if (out.some((o) => start < o.end && end > o.start)) continue;
    out.push({ start, end, original: raw.original, category, subcategory: raw.subcategory, fix: raw.fix, explanation: raw.explanation });
    if (out.length >= MAX_ISSUES) break;
  }
  return out;
}

function nearestOccurrence(text: string, needle: string, near: number): number {
  let best = -1;
  let bestDist = Infinity;
  let i = text.indexOf(needle);
  while (i >= 0) {
    const d = Math.abs(i - (Number.isFinite(near) ? near : 0));
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
    i = text.indexOf(needle, i + 1);
  }
  return best;
}

/** Lightly corrected text: apply each fix to its span, keeping everything else. */
export function applyFixes(text: string, issues: { start: number; end: number; fix: string }[]): string {
  let out = text;
  for (const i of [...issues].sort((a, b) => b.start - a.start)) out = out.slice(0, i.start) + i.fix + out.slice(i.end);
  return out;
}

export interface TipRef {
  id: string;
  title: string;
  tags: string[];
  topicId: string;
}

/** Link each issue to a Learning Tip by tag, preferring the current topic's tip. */
export function linkTips<T extends { subcategory: string }>(
  issues: T[],
  tips: TipRef[],
  currentTopicId?: string | null,
): (T & { tipId: string | null; tipTitle: string | null })[] {
  return issues.map((i) => {
    const matches = tips.filter((t) => t.tags.includes(i.subcategory));
    const tip = matches.find((t) => t.topicId === currentTopicId) ?? matches[0];
    return { ...i, tipId: tip?.id ?? null, tipTitle: tip?.title ?? null };
  });
}

/** Count issues per subcategory (for MistakePattern updates). */
export function countPatterns(issues: { subcategory: string; category: string }[]): Map<string, { category: string; count: number }> {
  const m = new Map<string, { category: string; count: number }>();
  for (const i of issues) {
    const cur = m.get(i.subcategory) ?? { category: i.category, count: 0 };
    cur.count += 1;
    m.set(i.subcategory, cur);
  }
  return m;
}
