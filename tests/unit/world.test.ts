import { describe, expect, it } from "vitest";
import { COURSES } from "../../data/content";
import { WORLDS, locationOfTopic, roads } from "@/lib/map/world";

describe("open-world layouts", () => {
  for (const course of COURSES) {
    const world = WORLDS[course.mapTheme];
    it(`${course.id}: every topic lives in exactly one location`, () => {
      expect(world).toBeDefined();
      for (const t of course.regions.flatMap((r) => r.topics)) {
        const homes = world.locations.filter((l) => l.topics.includes(t.slug));
        expect(homes.length, t.slug).toBe(1);
        expect(locationOfTopic(world, t.slug)?.id).toBe(homes[0].id);
      }
      const all = new Set(course.regions.flatMap((r) => r.topics.map((t) => t.slug)));
      for (const l of world.locations) for (const s of l.topics) expect(all.has(s), `${l.id}:${s}`).toBe(true);
    });

    it(`${course.id}: locations stay inside the map and don't overlap`, () => {
      const ls = world.locations;
      for (const l of ls) {
        expect(Math.abs(l.x) + l.w / 2).toBeLessThanOrEqual(world.half);
        expect(Math.abs(l.z) + l.d / 2).toBeLessThanOrEqual(world.half);
      }
      for (let i = 0; i < ls.length; i++)
        for (let j = i + 1; j < ls.length; j++) {
          const a = ls[i], b = ls[j];
          const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
          expect(overlap, `${a.id} × ${b.id}`).toBe(false);
        }
    });

    it(`${course.id}: a road reaches every location`, () => {
      expect(roads(world)).toHaveLength((world.locations.length - 1) * 2);
    });
  }
});

describe("roads avoid other compounds", () => {
  for (const world of Object.values(WORLDS)) {
    it(`${world.theme}: no road runs through a non-hub location it doesn't lead to`, () => {
      const segs = roads(world);
      for (const l of world.locations) {
        if (l.id === world.hub) continue;
        const inside = (x: number, z: number) => Math.abs(x - l.x) < l.w / 2 - 0.3 && Math.abs(z - l.z) < l.d / 2 - 0.3;
        for (const s of segs) {
          for (let t = 0; t <= 1; t += 0.02) {
            const x = s.x1 + (s.x2 - s.x1) * t;
            const z = s.z1 + (s.z2 - s.z1) * t;
            expect(inside(x, z), `${world.theme}: road (${s.x1},${s.z1})→(${s.x2},${s.z2}) crosses ${l.id}`).toBe(false);
          }
        }
      }
    });
  }
});
