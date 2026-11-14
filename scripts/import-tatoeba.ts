/**
 * Usage: npx tsx scripts/import-tatoeba.ts <sentences.tsv> <links.tsv> <from:spa> <to:eng> [out.json]
 * Only sentence text is imported; per-contributor audio licenses must be checked separately.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseTatoeba } from "../src/lib/content/importers";

const [s, l, from, to, out = `data/imported/tatoeba-${from}-${to}.json`] = process.argv.slice(2);
if (!s || !l || !from || !to) {
  console.error("usage: import-tatoeba <sentences.tsv> <links.tsv> <from> <to> [out.json]");
  process.exit(1);
}
const pairs = parseTatoeba(readFileSync(s, "utf8"), readFileSync(l, "utf8"), from, to);
writeFileSync(out, JSON.stringify(pairs, null, 2));
console.log(`imported ${pairs.length} sentence pairs -> ${out}`);
