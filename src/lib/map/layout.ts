/**
 * World-map geometry. The map is a 1000 × 1800 SVG canvas: Beginner region at
 * the bottom, Advanced peaks at the top, so learners climb upward.
 */
export const MAP_W = 1000;
export const MAP_H = 1800;
export const REGION_H = 600;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function regionRect(regionOrder: number): Rect {
  // order 0 = Beginner (bottom)
  return { x: 0, y: MAP_H - (regionOrder + 1) * REGION_H, w: MAP_W, h: REGION_H };
}

/** Zig-zag path of topic nodes climbing through a region. */
export function topicPosition(regionOrder: number, index: number, count: number): { x: number; y: number } {
  const r = regionRect(regionOrder);
  const xs = [260, 500, 740, 500];
  const step = (r.h - 160) / Math.max(1, count - 1);
  return { x: xs[index % xs.length], y: r.y + r.h - 90 - index * step };
}

export const SCRIPT_DOJO_POS = { x: 130, y: MAP_H - 90 };
export const TRAINING_GROUNDS_POS = { x: 870, y: MAP_H - 110 };
