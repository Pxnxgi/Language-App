import { describe, expect, it } from "vitest";
import { sectionOrder, slideDirection } from "@/features/shell/sections";

describe("section slide direction", () => {
  it("orders sections World, Tutor (Chat, Translate), Shop, Plaza, Profile", () => {
    expect(sectionOrder("/map")).toBe(0);
    expect(sectionOrder("/topic/es-fruits")).toBe(0);
    expect(sectionOrder("/tutor")).toBe(1);
    expect(sectionOrder("/translate")).toBe(1.5);
    expect(sectionOrder("/shop")).toBe(2);
    expect(sectionOrder("/player/abc")).toBe(3);
    expect(sectionOrder("/profile")).toBe(4);
    expect(sectionOrder("/admin")).toBeNull();
    expect(sectionOrder("/mapping")).toBeNull();
  });

  it("slides forward to the right, back to the left, and not within a section", () => {
    expect(slideDirection("/map", "/shop")).toBe("forward");
    expect(slideDirection("/avatar", "/tutor")).toBe("back");
    expect(slideDirection("/tutor", "/translate")).toBe("forward");
    expect(slideDirection("/translate", "/tutor")).toBe("back");
    expect(slideDirection("/map", "/topic/es-fruits")).toBeNull();
    expect(slideDirection("/map", "/admin")).toBeNull();
  });
});
