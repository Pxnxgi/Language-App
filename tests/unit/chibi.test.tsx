import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Chibi, CosmeticIcon } from "@/features/avatar/Chibi";
import { COURSES } from "../../data/content";

describe("2D chibi avatar", () => {
  it("renders an accessible SVG with the base look", () => {
    const html = renderToStaticMarkup(<Chibi loadout={{ skin: "#fcd5b5", hair: "bob", eyes: "round" }} />);
    expect(html).toContain("<svg");
    expect(html).toContain('role="img"');
    expect(html).toContain("#fcd5b5");
  });

  it("layers equipped cosmetics and names them in the label", () => {
    const html = renderToStaticMarkup(
      <Chibi cosmetics={[{ slot: "HEAD", shape: "beret", color: "#f59e0b", name: "Mango Beret" }, { slot: "BACK", shape: "wings", color: "#22c55e", name: "Leaf Wings" }]} />,
    );
    expect(html).toContain("Mango Beret");
    expect(html).toContain("#f59e0b");
    // BACK is drawn before the head (behind), HEAD after it
    expect(html.indexOf("#22c55e")).toBeLessThan(html.indexOf("#f59e0b"));
  });

  it("can draw every seeded cosmetic shape", () => {
    for (const t of COURSES.flatMap((c) => c.regions.flatMap((r) => r.topics))) {
      const html = renderToStaticMarkup(<CosmeticIcon c={{ slot: t.cosmetic.slot, shape: t.cosmetic.shape, color: t.cosmetic.color }} />);
      expect(html, t.cosmetic.name).toMatch(/<(path|rect|circle|ellipse)/);
    }
  });
});
