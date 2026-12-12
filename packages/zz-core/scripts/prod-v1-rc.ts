// The prod-v1 release candidate: the D-2026-10-13-07 build with what is
// decided so far, for review and for the field bench. It is never minted
// from: production accepts only prod-v1, and candidate files live in
// wordlists/candidates/, which the bundled-lists module does not read.
import type { ListConfig, ShapeTable } from "./wordlist-pipeline.ts";

export const RC_VERSION = "prod-v1-rc1";
export const RC_DIR = "candidates";
export const SHAPES_FILE = "confusable-draft-1.json";

// Every English cardinal number word (D-2026-10-13-07, filter 3).
export const CARDINAL_WORDS: readonly string[] = [
  ...["zero", "one", "two", "three", "four", "five", "six", "seven"],
  ...["eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen"],
  ...["fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"],
  ...["thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"],
  ...["hundred", "thousand", "million", "billion", "trillion"],
];

// Words that already mean something on a military radio net: procedure
// words (ACP 125), precedence and emergency words, report words, and the
// NATO phonetic alphabet (D-2026-12-08-01, PROPOSED). Most are not in the
// source list; listing them all keeps the rule plain.
export const RADIO_WORDS: readonly string[] = [
  ...["acknowledge", "affirm", "affirmative", "again", "authenticate"],
  ...["break", "correction", "disregard", "exempt", "figures", "flash"],
  ...["immediate", "mayday", "negative", "out", "over", "pan", "priority"],
  ...["relay", "roger", "routine", "silence", "spell", "verify", "wait"],
  ...["wilco", "emergency", "contact", "grid", "niner"],
  ...["alfa", "alpha", "bravo", "charlie", "delta", "echo", "foxtrot"],
  ...["golf", "hotel", "india", "juliet", "juliett", "kilo", "lima", "mike"],
  ...["november", "oscar", "papa", "quebec", "romeo", "sierra", "tango"],
  ...["uniform", "victor", "whiskey", "whisky", "xray", "yankee", "zulu"],
];

export function rcConfig(shapes: ShapeTable): ListConfig {
  return {
    version: RC_VERSION,
    reserved: ["zz", "fn", "run", ...CARDINAL_WORDS, ...RADIO_WORDS],
    reservedRule:
      "not zz, fn, run, an English cardinal number word, or a radio word (D-2026-12-08-01, proposed)",
    shapes,
    shapeRule: `equal shape keys collide, earlier word kept; table ${shapes.version} (draft, pending Michael)`,
    soundRule:
      "skipped: the Double Metaphone package awaits dependency review (D-2026-10-13-07)",
  };
}
