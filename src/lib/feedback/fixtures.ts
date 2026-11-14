export interface Fixture {
  text: string;
  /** expected subcategories (one entry per expected issue); [] = sentence is correct */
  expect: string[];
  /** only the LLM coach is expected to catch this (offline rules skip it) */
  llmOnly?: boolean;
}

export interface FixtureReport {
  checked: number;
  recall: number;
  falseAlarms: number;
  mismatches: { text: string; expected: string[]; got: string[] }[];
}

/** Compare coach output with the fixture labels (order-insensitive multiset match). */
export async function evaluateFixtures(
  fixtures: Fixture[],
  analyze: (text: string) => Promise<string[]>,
  opts: { includeLlmOnly: boolean },
): Promise<FixtureReport> {
  let expectedTotal = 0;
  let found = 0;
  let falseAlarms = 0;
  let checked = 0;
  const mismatches: FixtureReport["mismatches"] = [];
  for (const f of fixtures) {
    if (f.llmOnly && !opts.includeLlmOnly) continue;
    checked++;
    const got = await analyze(f.text);
    const pool = [...got];
    let hits = 0;
    for (const e of f.expect) {
      const i = pool.indexOf(e);
      if (i >= 0) {
        hits++;
        pool.splice(i, 1);
      }
    }
    expectedTotal += f.expect.length;
    found += hits;
    if (f.expect.length === 0) falseAlarms += got.length;
    if (hits !== f.expect.length || (f.expect.length === 0 && got.length > 0))
      mismatches.push({ text: f.text, expected: f.expect, got });
  }
  return { checked, recall: expectedTotal ? found / expectedTotal : 1, falseAlarms, mismatches };
}
