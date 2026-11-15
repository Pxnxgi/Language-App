import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Flag, flagFor } from "@/components/Flag";
import { languageName } from "@/lib/courses";

describe("Flag", () => {
  it("maps course languages to flags instead of codes", () => {
    expect(flagFor("es")).toBe("es");
    expect(flagFor("ja")).toBe("jp");
    expect(flagFor("zz")).toBeNull();
  });

  it("renders an svg with an accessible name and no language code text", () => {
    const html = renderToStaticMarkup(<Flag lang="ja" round label="Japanese" />);
    expect(html).toContain("<svg");
    expect(html).toContain('aria-label="Japanese"');
    expect(html).not.toMatch(/>JA</i);
  });

  it("names languages", () => {
    expect(languageName("ja")).toBe("Japanese");
    expect(languageName("fr")).toBe("French");
  });
});
