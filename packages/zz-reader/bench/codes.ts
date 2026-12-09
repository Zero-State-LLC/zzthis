// Issue demo codes for the synthetic bench with zz-core's issuer.
// Usage: node bench/codes.ts <count> <seed> <out.json> [<wordlist.txt>]
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { issueDemoCodes, PROTO_V0, wordlistFromText } from "../src/codes.ts";

const [count = "400", seed = "2026", out = "codes.json", file] =
  process.argv.slice(2);
const list = file
  ? wordlistFromText(basename(file, ".txt"), readFileSync(file, "utf8"))
  : PROTO_V0;
const codes = issueDemoCodes(Number(count), Number(seed), [], list).map(
  (c) => c.canonical,
);
writeFileSync(out, JSON.stringify(codes));
console.log(`wrote ${codes.length} codes to ${out}`);
