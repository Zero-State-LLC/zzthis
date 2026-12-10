// Compare wordlists for review (ticket 015): size, word lengths, how long a
// code is to write, radio and number words left in, and word pairs the batch
// reader could mistake for each other on a printed or photographed label.
// Usage: node bench/listcheck.ts <list.txt> [<list.txt> ...]   (markdown out)
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import {
  CARDINAL_WORDS,
  RADIO_WORDS,
} from "../../zz-core/scripts/prod-v1-rc.ts";
import { wordlistFromText } from "../src/codes.ts";
import { ocrDistance } from "../src/ocrDistance.ts";

// Below the reader's accept margin (RULES.acceptMargin), a clean read of one
// word is not clear of the other.
const NEAR = 1.5;

const files = process.argv.slice(2);
if (!files.length) {
  console.error("usage: node bench/listcheck.ts <list.txt> [<list.txt> ...]");
  process.exit(2);
}
const lists = files.map((f) =>
  wordlistFromText(basename(f, ".txt"), readFileSync(f, "utf8")),
);

function nearPairs(words: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < words.length; i += 1)
    for (let j = i + 1; j < words.length; j += 1) {
      const a = words[i]!;
      const b = words[j]!;
      if (Math.abs(a.length - b.length) > 3) continue;
      const d = Math.min(ocrDistance(a, b), ocrDistance(b, a));
      if (d < NEAR) out.push(`${a}/${b} (${d.toFixed(2)})`);
    }
  return out;
}

const watch = new Set([...CARDINAL_WORDS, ...RADIO_WORDS]);
const first = new Set(lists[0]!.words);
const rows = lists.map((l) => {
  const n = l.words.length;
  const avg = l.words.reduce((s, w) => s + w.length, 0) / n;
  const near = nearPairs(l.words);
  return {
    version: l.version,
    n,
    space: n * n,
    upTo6: l.words.filter((w) => w.length <= 6).length,
    eight: l.words.filter((w) => w.length === 8).length,
    avg: avg.toFixed(2),
    code: (3 * avg + 8).toFixed(1),
    watched: l.words.filter((w) => watch.has(w)),
    near,
    added: l.words.filter((w) => !first.has(w)).length,
  };
});

console.log(
  "| List | N | Code space | Words of 3 to 6 letters | 8-letter words | Average word | Average code, with zz and hyphens | Number or radio words | OCR-near pairs | Words not in the first list |",
);
console.log("|---|---:|---:|---:|---:|---:|---:|---|---:|---:|");
for (const r of rows)
  console.log(
    `| ${r.version} | ${r.n} | ${r.space} | ${r.upTo6} | ${r.eight} | ${r.avg} | ${r.code} | ${r.watched.join(" ") || "none"} | ${r.near.length} | ${r.added} |`,
  );
for (const r of rows)
  console.log(`\n${r.version} OCR-near pairs: ${r.near.join(", ") || "none"}`);
