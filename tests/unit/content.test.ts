import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { COURSES } from "../../data/content";
import { EXERCISE_TYPES, generateTopic } from "@/lib/content/generator";
import {
  cefrToLevel,
  groupByCategory,
  levelsByFrequency,
  parseKaikkiJsonl,
  parseKelly,
  parseTatoeba,
} from "@/lib/content/importers";

describe("course content", () => {
  it("has Spanish and Japanese with 3 regions each and 30+ topics", () => {
    expect(COURSES.map((c) => c.id)).toEqual(["es", "ja"]);
    const topics = COURSES.flatMap((c) => c.regions.flatMap((r) => r.topics));
    expect(topics.length).toBeGreaterThanOrEqual(30);
    for (const c of COURSES)
      expect(c.regions.map((r) => r.level)).toEqual(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
  });

  it("every course records a source and license", () => {
    for (const c of COURSES) {
      expect(c.source.license).toBeTruthy();
      expect(c.source.dataset).toBeTruthy();
    }
  });

  it("topic slugs are unique per language and cosmetic names are unique", () => {
    const names = new Set<string>();
    for (const c of COURSES) {
      const slugs = c.regions.flatMap((r) => r.topics.map((t) => t.slug));
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const t of c.regions.flatMap((r) => r.topics)) {
        expect(names.has(t.cosmetic.name)).toBe(false);
        names.add(t.cosmetic.name);
      }
    }
  });
});

describe("exercise generator", () => {
  const all = COURSES.flatMap((c) =>
    c.regions.flatMap((r) => r.topics.map((t) => ({ c, t, g: generateTopic(c, t) }))),
  );

  it("covers every exercise type across each course", () => {
    for (const c of COURSES) {
      const types = new Set(
        all
          .filter((x) => x.c.id === c.id)
          .flatMap((x) => x.g.lessons.flatMap((l) => l.exercises.map((e) => e.type))),
      );
      const expected = EXERCISE_TYPES.filter((t) => t !== "CHARACTER_DRILL" || c.scriptType !== "LATIN");
      for (const t of expected) expect(types, `${c.id} missing ${t}`).toContain(t);
    }
  });

  it("each regular topic has recognition, production, SPEAK, WRITE and SUMMARIZE", () => {
    for (const { t, g } of all.filter((x) => x.t.kind === "TOPIC")) {
      const types = new Set(g.lessons.flatMap((l) => l.exercises.map((e) => e.type)));
      for (const need of [
        "PICTURE_SELECT",
        "TAP_PAIRS",
        "WORD_BANK",
        "TYPE_TRANSLATION",
        "MISSING_WORD",
        "LISTEN_TAP",
        "SPEAK",
        "WRITE",
        "SUMMARIZE",
      ]) {
        expect(types, `${t.slug} missing ${need}`).toContain(need);
      }
    }
  });

  it("ids are unique and answers are never listed as distractors", () => {
    const ids = new Set<string>();
    for (const { g } of all) {
      for (const e of [...g.lessons.flatMap((l) => l.exercises), ...g.mastery]) {
        expect(ids.has(e.id)).toBe(false);
        ids.add(e.id);
        if (["PICTURE_SELECT", "LISTEN_TAP", "MISSING_WORD"].includes(e.type)) {
          expect(e.answers.length).toBeGreaterThan(0);
          for (const d of e.distractors)
            expect(e.answers.map((a) => a.toLowerCase())).not.toContain(d.toLowerCase());
          expect(e.distractors.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("word bank tiles contain every character of the canonical answer", () => {
    for (const { g } of all) {
      for (const e of g.lessons.flatMap((l) => l.exercises).filter((e) => e.type === "WORD_BANK")) {
        const joined = e.distractors.join("");
        for (const ch of e.answers[0].replace(/[\s¿?¡!.,。、]/g, "")) expect(joined).toContain(ch);
      }
    }
  });

  it("mastery pools are large and production-heavy", () => {
    for (const { t, g } of all) {
      expect(g.mastery.length, t.slug).toBeGreaterThanOrEqual(13);
      const production = g.mastery.filter((e) =>
        ["TYPE_TRANSLATION", "SPEAK", "CHARACTER_DRILL", "WORD_BANK"].includes(e.type),
      );
      expect(production.length / g.mastery.length).toBeGreaterThan(0.6);
    }
  });

  it("is deterministic", () => {
    const c = COURSES[0];
    const t = c.regions[0].topics[1];
    expect(generateTopic(c, t)).toEqual(generateTopic(c, t));
  });
});

describe("dataset importers", () => {
  it("parses Kaikki JSONL and skips bad lines", () => {
    const { words, skipped } = parseKaikkiJsonl(
      readFileSync("data/fixtures/kaikki-sample.jsonl", "utf8"),
      "es",
    );
    expect(words.map((w) => w.word)).toEqual(["manzana", "fresa", "rojo", "correr"]);
    expect(skipped).toBe(1);
    expect(words[0]).toMatchObject({ gloss: "apple", ipa: "/manˈθana/", license: "CC BY-SA 4.0" });
    expect(groupByCategory(words).Fruits.map((w) => w.word)).toEqual(["manzana", "fresa"]);
  });

  it("aligns Tatoeba sentence pairs", () => {
    const pairs = parseTatoeba(
      readFileSync("data/fixtures/tatoeba-sentences.tsv", "utf8"),
      readFileSync("data/fixtures/tatoeba-links.tsv", "utf8"),
      "spa",
      "eng",
    );
    expect(pairs).toHaveLength(2);
    expect(pairs[0]).toMatchObject({
      text: "La manzana es roja.",
      translation: "The apple is red.",
      license: "CC BY 2.0 FR",
    });
  });

  it("maps KELLY CEFR to regions and falls back to frequency", () => {
    const e = parseKelly(readFileSync("data/fixtures/kelly-sample.csv", "utf8"));
    expect(e.map((x) => x.level)).toEqual(["BEGINNER", "BEGINNER", "INTERMEDIATE", "ADVANCED"]);
    expect(cefrToLevel("C2")).toBe("ADVANCED");
    const lv = levelsByFrequency([
      { word: "a", frequency: 9 },
      { word: "b", frequency: 5 },
      { word: "c", frequency: 1 },
    ]);
    expect([lv.get("a"), lv.get("b"), lv.get("c")]).toEqual(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
  });
});
