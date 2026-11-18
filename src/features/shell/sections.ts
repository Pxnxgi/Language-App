import type { IconName } from "@/components/Icon";

/** Bottom-nav sections, left to right. `match` = path prefixes that belong to the section. */
export const SECTIONS: { href: string; label: string; icon: IconName; match: string[] }[] = [
  { href: "/map", label: "World", icon: "map", match: ["/map", "/topic", "/lesson", "/mastery", "/training", "/history", "/courses"] },
  { href: "/tutor", label: "Tutor", icon: "chat", match: ["/tutor", "/translate"] },
  { href: "/shop", label: "Shop", icon: "bag", match: ["/shop"] },
  { href: "/plaza", label: "Plaza", icon: "plaza", match: ["/plaza", "/player"] },
  { href: "/avatar", label: "Profile", icon: "avatar", match: ["/avatar", "/profile"] },
];

function startsWithSegment(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * Left-to-right position of a path, used to pick the slide direction.
 * Sub-tabs sit between sections (Translate is just right of Chat). null = not a section page.
 */
export function sectionOrder(path: string): number | null {
  if (startsWithSegment(path, "/translate")) return 1.5;
  const i = SECTIONS.findIndex((s) => s.match.some((m) => startsWithSegment(path, m)));
  return i === -1 ? null : i;
}

/** Slide direction when moving between two paths, or null when no slide should play. */
export function slideDirection(from: string, to: string): "forward" | "back" | null {
  const a = sectionOrder(from);
  const b = sectionOrder(to);
  if (a === null || b === null || a === b) return null;
  return b > a ? "forward" : "back";
}
