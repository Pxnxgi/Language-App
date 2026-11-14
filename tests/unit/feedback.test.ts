import { describe, expect, it, vi } from "vitest";
import { applyFixes, countPatterns, linkTips, repairIssues } from "@/lib/feedback/validate";
import { japaneseIssues, spanishIssues, summaryNotes } from "@/lib/feedback/offline";
import { LlmFeedbackSchema, SUBCATEGORIES } from "@/lib/feedback/schema";
import { checkPlazaItems, offlinePlazaCheck, offlineTranslate } from "@/lib/ai/services";

describe("writing coach: offset validation", () => {
  const text = "Las fresas son caro.";
  it("keeps correct offsets, repairs shifted ones, drops unknown spans", () => {
    const out = repairIssues(text, [
      { start: 15, end: 19, original: "caro", subcategory: "agreement", fix: "caras", explanation: "x" },
      { start: 0, end: 3, original: "fresas", subcategory: "spelling", fix: "frezas", explanation: "shifted" },
      { start: 2, end: 6, original: "manzana", subcategory: "gender", fix: "la manzana", explanation: "not in text" },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ start: 15, end: 19, category: "GRAMMAR" });
    expect(out[1]).toMatchObject({ start: 4, end: 10, original: "fresas" });
  });
  it("drops no-op fixes, unknown categories, overlaps, and caps at 8", () => {
    const out = repairIssues(text, [
      { start: 15, end: 19, original: "caro", subcategory: "agreement", fix: "caro", explanation: "no-op" },
      { start: 15, end: 19, original: "caro", subcategory: "made_up", fix: "caras", explanation: "bad cat" },
      { start: 15, end: 19, original: "caro", subcategory: "agreement", fix: "caras", explanation: "ok" },
      { start: 16, end: 19, original: "aro", subcategory: "spelling", fix: "x", explanation: "overlap" },
    ]);
    expect(out.map((o) => o.explanation)).toEqual(["ok"]);
    const many = "a b c d e f g h i j";
    const issues = many.split(" ").map((w, i) => ({ start: i * 2, end: i * 2 + 1, original: w, subcategory: "spelling", fix: w + "x", explanation: "" }));
    expect(repairIssues(many, issues)).toHaveLength(8);
  });
  it("applies fixes to produce a lightly corrected text", () => {
    expect(applyFixes(text, [{ start: 15, end: 19, fix: "caras" }])).toBe("Las fresas son caras.");
  });
});

describe("writing coach: category mapping, tips and patterns", () => {
  it("maps every subcategory to one of the four categories", () => {
    for (const c of Object.values(SUBCATEGORIES)) expect(["GRAMMAR", "SEQUENCING", "SPELLING", "WORD_CHOICE"]).toContain(c);
    expect(SUBCATEGORIES.word_order).toBe("SEQUENCING");
    expect(SUBCATEGORIES.accents).toBe("SPELLING");
  });
  it("links issues to Learning Tips by tag, preferring the current topic", () => {
    const tips = [
      { id: "t1", title: "Gender", tags: ["agreement", "gender"], topicId: "es-fruits" },
      { id: "t2", title: "Possessives", tags: ["agreement"], topicId: "es-family" },
    ];
    const [a, b] = linkTips([{ subcategory: "agreement" }, { subcategory: "particles" }], tips, "es-family");
    expect(a.tipId).toBe("t2");
    expect(b.tipId).toBeNull();
  });
  it("counts recurring mistakes per subcategory", () => {
    const m = countPatterns([
      { subcategory: "agreement", category: "GRAMMAR" },
      { subcategory: "agreement", category: "GRAMMAR" },
      { subcategory: "accents", category: "SPELLING" },
    ]);
    expect(m.get("agreement")).toEqual({ category: "GRAMMAR", count: 2 });
    expect(m.get("accents")?.count).toBe(1);
  });
  it("validates the LLM schema, including a no-errors response", () => {
    const ok = LlmFeedbackSchema.safeParse({ no_errors: true, issues: [], corrected_text: "Hola.", more_natural: null, content_notes: [] });
    expect(ok.success).toBe(true);
    const bad = LlmFeedbackSchema.safeParse({ no_errors: false, issues: [{ start: 0 }], corrected_text: "", more_natural: null, content_notes: [] });
    expect(bad.success).toBe(false);
  });
});

describe("offline rule engine", () => {
  it("finds agreement and adjective-placement errors in a summary", () => {
    const text = "Sofía compra fruta en el mercado. Las fresas son caro. Al final compra las verdes uvas.";
    const issues = repairIssues(text, spanishIssues(text));
    const subs = issues.map((i) => i.subcategory);
    expect(subs).toContain("agreement");
    expect(subs).toContain("adjective_placement");
    const agr = issues.find((i) => i.subcategory === "agreement")!;
    expect(agr).toMatchObject({ original: "caro", fix: "caras", category: "GRAMMAR" });
    const order = issues.find((i) => i.subcategory === "adjective_placement")!;
    expect(order).toMatchObject({ original: "verdes uvas", fix: "uvas verdes", category: "SEQUENCING" });
  });
  it("finds gender, accents, conjugation and age errors", () => {
    const issues = spanishIssues("El manzana es roja. Yo tiene un gato. Soy diez años. Adios!");
    const byS = Object.fromEntries(issues.map((i) => [i.subcategory, i]));
    expect(byS.gender).toMatchObject({ original: "El", fix: "La" });
    expect(byS.conjugation).toMatchObject({ original: "tiene", fix: "tengo" });
    expect(byS.word_choice).toMatchObject({ original: "Soy", fix: "Tengo" });
    expect(byS.accents).toMatchObject({ original: "Adios", fix: "Adiós" });
  });
  it("reports no errors for correct text", () => {
    expect(spanishIssues("La manzana es roja. Me gustan las fresas. Tengo diez años.")).toEqual([]);
    expect(japaneseIssues("すしがすきです。")).toEqual([]);
  });
  it("catches Japanese particle errors", () => {
    const issues = japaneseIssues("わたしわ すしをすきです");
    expect(issues.map((i) => i.fix).sort()).toEqual(["が", "は"]);
  });
  it("checks summary content: missing points, order and invented ideas", () => {
    const keyPoints = ["Sofía compra fruta en el mercado", "las fresas son caras", "compra uvas al final"];
    const src = "En el mercado, Sofía compra fruta. Las fresas son caras, pero las uvas son baratas. Al final compra uvas también.";
    const notes = summaryNotes("Compra uvas al final. Sofía compra fruta en el mercado. Su perro juega fútbol hoy contento.", keyPoints, src, false);
    const kinds = notes.map((n) => n.kind);
    expect(kinds).toContain("missing");
    expect(kinds).toContain("order");
    expect(kinds).toContain("invented");
  });
});

describe("plaza check and translate (offline)", () => {
  it("flags a wrong dictionary answer with a suggested fix", () => {
    const v = offlinePlazaCheck("es", { id: "1", type: "TYPE_TRANSLATION", prompt: "Translate: manzana", answers: ["orange"], distractors: [] });
    expect(v).toMatchObject({ status: "FLAGGED", suggestedFix: "apple" });
    const ok = offlinePlazaCheck("es", { id: "2", type: "TYPE_TRANSLATION", prompt: "Translate: manzana", answers: ["apple"], distractors: [] });
    expect(ok.status).toBe("VERIFIED");
  });
  it("marks profanity as mature and rejects hate speech", async () => {
    const [m, r] = await checkPlazaItems("es", [
      { id: "m", type: "MULTIPLE_CHOICE", prompt: "What does “mierda” mean?", answers: ["shit"], distractors: ["dog"] },
      { id: "r", type: "MULTIPLE_CHOICE", prompt: "nazi slogan", answers: ["x"], distractors: [] },
    ]);
    expect(m).toMatchObject({ status: "VERIFIED", mature: true });
    expect(r.status).toBe("REJECTED");
  });
  it("translates known phrases both ways offline", () => {
    expect(offlineTranslate("the apple", "en", "es").translation).toBe("la manzana");
    expect(offlineTranslate("La manzana", "es", "en").translation).toBe("the apple");
    expect(offlineTranslate("sushi", "en", "ja")).toMatchObject({ translation: "すし", romanization: "sushi" });
  });
  it("never calls the network in tests", () => {
    const spy = vi.spyOn(globalThis, "fetch");
    offlineTranslate("hello", "en", "es");
    expect(spy).not.toHaveBeenCalled();
  });
});

import { readFileSync } from "node:fs";
import { evaluateFixtures, type Fixture } from "@/lib/feedback/fixtures";
import { offlineIssues } from "@/lib/feedback/offline";

describe("writing coach fixture set (regression)", () => {
  for (const lang of ["es", "ja"]) {
    it(`${lang}: ~50 labelled sentences; offline rules catch every rule-covered error with no false alarms`, async () => {
      const fixtures = JSON.parse(readFileSync(`data/feedback-fixtures/${lang}.json`, "utf8")) as Fixture[];
      expect(fixtures.length).toBeGreaterThanOrEqual(45);
      const r = await evaluateFixtures(fixtures, async (t) => repairIssues(t, offlineIssues(t, lang)).map((i) => i.subcategory), { includeLlmOnly: false });
      expect(r.mismatches).toEqual([]);
      expect(r.falseAlarms).toBe(0);
      expect(r.recall).toBe(1);
    });
  }
});
