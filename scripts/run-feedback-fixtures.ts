/**
 * Writing Coach regression check.
 * Usage: npm run feedback:fixtures            (offline rules; skips llmOnly items)
 *        LLM_API_KEY=... npm run feedback:fixtures   (real model; all items)
 *
 * Reports, per language: expected issues found (recall), false alarms on
 * correct sentences, and a per-item diff. Run after every prompt change.
 */
import { readFileSync } from "node:fs";
import { offlineIssues } from "../src/lib/feedback/offline";
import { repairIssues } from "../src/lib/feedback/validate";
import { evaluateFixtures, type Fixture } from "../src/lib/feedback/fixtures";

async function main() {
  const online = Boolean(process.env.LLM_API_KEY);
  let analyze: (text: string, lang: string) => Promise<string[]>;
  if (online) {
    const { analyzeText } = await import("../src/lib/feedback/index");
    analyze = async (text, lang) => (await analyzeText({ userId: "fixture", languageId: lang, context: "fixture", text })).issues.map((i) => i.subcategory);
  } else {
    analyze = async (text, lang) => repairIssues(text, offlineIssues(text, lang)).map((i) => i.subcategory);
  }
  let failed = false;
  for (const lang of ["es", "ja"]) {
    const fixtures = JSON.parse(readFileSync(`data/feedback-fixtures/${lang}.json`, "utf8")) as Fixture[];
    const r = await evaluateFixtures(fixtures, (t) => analyze(t, lang), { includeLlmOnly: online });
    console.log(`\n[${lang}] ${online ? "LLM" : "offline rules"} — ${r.checked} sentences`);
    console.log(`  recall ${(r.recall * 100).toFixed(0)}% · false alarms on correct text: ${r.falseAlarms}`);
    for (const m of r.mismatches) console.log(`  ✗ ${m.text}\n      expected [${m.expected}] got [${m.got}]`);
    if (r.falseAlarms > 0 || (!online && r.recall < 1)) failed = true;
  }
  process.exit(failed ? 1 : 0);
}

main();
