// The field handwriting kit (ticket 010; protocol in bench/FIELD.md).
//
// Plan a kit:   node bench/fieldkit.ts plan --out <dir> [--stations 24] [--per 3] [--seed 1] [--wordlist <list.txt>]
//               writes stations.csv, list.csv and sheets.html
// Score prep:   node bench/fieldkit.ts truth --photos <dir> --stations <stations.csv> [--out truth.csv] [--wordlist <list.txt>]
//               then: node bench/run.ts --photos <dir> --truth truth.csv --list list.csv [--wordlist <list.txt>]
// --wordlist issues and reads the kit's codes on another list, such as
// ../zz-core/wordlists/candidates/prod-v1-rc1.txt; the default is proto-v0.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { parseArgs } from "node:util";
import {
  listCsv,
  parseStations,
  planKit,
  sheetsHtml,
  stationsCsv,
  truthCsv,
  truthFromPhotos,
} from "../src/fieldkit.ts";
import { PROTO_V0, wordlistFromText } from "../src/codes.ts";

const PHOTO = new Set([".jpg", ".jpeg", ".png", ".heic", ".webp", ".tif"]);
const { positionals, values: args } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    stations: { type: "string" },
    per: { type: "string", default: "3" },
    seed: { type: "string", default: "1" },
    photos: { type: "string" },
    wordlist: { type: "string" },
  },
});
const list = args.wordlist
  ? wordlistFromText(
      basename(args.wordlist, ".txt"),
      readFileSync(args.wordlist, "utf8"),
    )
  : PROTO_V0;

const USAGE =
  "usage: node bench/fieldkit.ts plan --out <dir> [--stations 24] [--per 3] [--seed 1]\n" +
  "       node bench/fieldkit.ts truth --photos <dir> --stations <csv> [--out truth.csv]";

if (positionals[0] === "plan" && args.out) {
  const seed = Number(args.seed);
  const kit = planKit(
    Number(args.stations ?? 24),
    Number(args.per),
    seed,
    list,
  );
  mkdirSync(args.out, { recursive: true });
  writeFileSync(join(args.out, "stations.csv"), `${stationsCsv(kit)}\n`);
  writeFileSync(join(args.out, "list.csv"), `${listCsv(kit)}\n`);
  writeFileSync(join(args.out, "sheets.html"), sheetsHtml(kit, seed));
  const codes = kit.reduce((n, s) => n + s.codes.length, 0);
  console.log(
    `${kit.length} stations, ${codes} codes on ${list.version}, seed ${seed}: ${args.out}`,
  );
} else if (positionals[0] === "truth" && args.photos && args.stations) {
  const kit = parseStations(readFileSync(args.stations, "utf8"), list);
  const photos = readdirSync(args.photos)
    .filter((f) => PHOTO.has(extname(f).toLowerCase()))
    .sort();
  const t = truthFromPhotos(photos, kit);
  const out = args.out ?? join(args.photos, "truth.csv");
  writeFileSync(out, `${truthCsv(t.rows)}\n`);
  console.log(
    `${photos.length - t.unmatched.length} photos, ${t.rows.length} codes: ${out}`,
  );
  if (t.unmatched.length)
    console.log(`No station in the name: ${t.unmatched.join(", ")}`);
  if (t.unphotographed.length)
    console.log(`No photo yet: ${t.unphotographed.join(", ")}`);
} else {
  console.error(USAGE);
  process.exit(2);
}
