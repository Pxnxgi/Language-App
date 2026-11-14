/**
 * Usage: npx tsx scripts/import-kaikki.ts <kaikki-jsonl> <lang-code> [out.json]
 * Produces candidate words grouped by topic category for editorial review.
 * The full dump is large; download a per-language file from kaikki.org first.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { groupByCategory, parseKaikkiJsonl } from "../src/lib/content/importers";

const [file, lang, out = `data/imported/kaikki-${lang}.json`] = process.argv.slice(2);
if (!file || !lang) {
  console.error("usage: import-kaikki <file.jsonl> <lang-code> [out.json]");
  process.exit(1);
}
const { words, skipped } = parseKaikkiJsonl(readFileSync(file, "utf8"), lang);
writeFileSync(out, JSON.stringify(groupByCategory(words), null, 2));
console.log(`imported ${words.length} words (${skipped} skipped) -> ${out}`);
