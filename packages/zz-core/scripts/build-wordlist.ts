// Runs the spec 003 pipeline on the committed EFF source. The run fails
// unless the source SHA-256 matches the pin.
//
// node scripts/build-wordlist.ts              wordlists/proto-v0.txt and its reports
// node scripts/build-wordlist.ts prod-v1-rc1  wordlists/candidates/prod-v1-rc1.* (review only)
//
// After proto-v0, run npm run wordlists:module -w packages/zz-core.
// Candidates are never bundled: that module reads only wordlists/*.txt.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { rcConfig, RC_DIR, RC_VERSION, SHAPES_FILE } from "./prod-v1-rc.ts";
import {
  PROTO_V0_CONFIG,
  runPipeline,
  type ShapeTable,
} from "./wordlist-pipeline.ts";

const listDir = join(import.meta.dirname, "..", "wordlists");
const source = readFileSync(
  join(listDir, "source", "eff_large_wordlist.txt"),
  "utf8",
);
const which = process.argv[2] ?? PROTO_V0_CONFIG.version;
if (which !== PROTO_V0_CONFIG.version && which !== RC_VERSION) {
  console.error(`unknown version ${which}`);
  process.exit(2);
}
const rc = which === RC_VERSION;
const outDir = rc ? join(listDir, RC_DIR) : listDir;
const config = rc
  ? rcConfig(
      JSON.parse(
        readFileSync(join(listDir, RC_DIR, SHAPES_FILE), "utf8"),
      ) as ShapeTable,
    )
  : PROTO_V0_CONFIG;
const output = runPipeline(source, config);

writeFileSync(join(outDir, `${which}.txt`), output.list);
writeFileSync(join(outDir, `${which}.report.json`), output.reportJson);
writeFileSync(join(outDir, `${which}.report.md`), output.reportMarkdown);
for (const row of output.report.filters) {
  console.log(
    `${row.step} ${row.name}: ${row.count_in} -> ${row.count_out} (${row.status})`,
  );
}
console.log(`N = ${output.report.final_size}`);
