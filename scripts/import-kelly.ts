/**
 * Usage: npx tsx scripts/import-kelly.ts <kelly.csv> [out.json]
 * Maps CEFR A1-A2 -> Beginner, B1-B2 -> Intermediate, C1-C2 -> Advanced.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseKelly } from "../src/lib/content/importers";

const [file, out = "data/imported/kelly.json"] = process.argv.slice(2);
if (!file) {
  console.error("usage: import-kelly <kelly.csv> [out.json]");
  process.exit(1);
}
const entries = parseKelly(readFileSync(file, "utf8"));
writeFileSync(out, JSON.stringify(entries, null, 2));
console.log(`imported ${entries.length} KELLY entries -> ${out}`);
