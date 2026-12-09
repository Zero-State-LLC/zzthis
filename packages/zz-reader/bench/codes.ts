// Issue demo codes for the synthetic bench with zz-core's issuer.
// Usage: node bench/codes.ts <count> <seed> <out.json>
import { writeFileSync } from "node:fs";
import { issueDemoCodes } from "../src/codes.ts";

const [count = "400", seed = "2026", out = "codes.json"] =
  process.argv.slice(2);
const codes = issueDemoCodes(Number(count), Number(seed)).map(
  (c) => c.canonical,
);
writeFileSync(out, JSON.stringify(codes));
console.log(`wrote ${codes.length} codes to ${out}`);
