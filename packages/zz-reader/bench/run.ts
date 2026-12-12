// Score scanPhoto with the Tesseract CLI (the same engine family and English
// model the browser uses). Exits 1 on any wrong Accept.
//
// Synthetic scenes:  node bench/run.ts --scenes <dir>
// Real photos:       node bench/run.ts --photos <dir> --truth <photo,code csv> [--list <code[,item] csv>]
// Options:           --out <report.json>  --jobs <n>  --max-side <px>
//                    --wordlist <list.txt>  read on another list (default proto-v0)
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs, promisify } from "node:util";
import {
  parseListedCode,
  PROTO_V0,
  wordlistFromText,
  type ListedCode,
} from "../src/codes.ts";
import { makeMatcher } from "../src/ocrDistance.ts";
import { fitPhoto, MAX_SIDE, scanPhoto, type Engine } from "../src/pipeline.ts";

const exec = promisify(execFile);
const { values: args } = parseArgs({
  options: {
    scenes: { type: "string" },
    photos: { type: "string" },
    truth: { type: "string" },
    list: { type: "string" },
    out: { type: "string", default: "bench-report.json" },
    jobs: { type: "string", default: "2" },
    "max-side": { type: "string", default: String(MAX_SIDE) },
    wordlist: { type: "string" },
  },
});
const LIST = args.wordlist
  ? wordlistFromText(
      basename(args.wordlist, ".txt"),
      readFileSync(args.wordlist, "utf8"),
    )
  : PROTO_V0;

interface Job {
  readonly name: string;
  readonly set: string;
  readonly pgm: () => Promise<Buffer>;
  readonly truth: ReadonlySet<string>;
  readonly list: readonly ListedCode[];
  // photos of one pallet, scored together as well as one by one
  readonly sweep?: string;
}

function listed(codes: readonly (readonly [string, string])[]): ListedCode[] {
  return codes.flatMap(([code, item]) => {
    const r = parseListedCode(code, item, LIST);
    return r.ok ? [r.code] : [];
  });
}

function csvRows(path: string): string[][] {
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => l.split(",").map((c) => c.trim()));
}

function sceneJobs(dir: string): Job[] {
  const scenes = JSON.parse(readFileSync(join(dir, "scenes.json"), "utf8")) as {
    name: string;
    kind: string;
    hard: boolean;
    truth: { code: string; item: string }[];
    packing_list: string[];
    sweep?: string;
  }[];
  return scenes.map((s) => ({
    name: s.name,
    set: s.sweep
      ? "pallet sweep, per photo"
      : `${s.kind}${s.hard ? ", small and poorly lit" : ""}`,
    pgm: async () => readFileSync(join(dir, `${s.name}.pgm`)),
    truth: new Set(s.truth.map((t) => t.code)),
    list: listed(s.packing_list.map((c) => [c, ""] as const)),
    ...(s.sweep ? { sweep: s.sweep } : {}),
  }));
}

// Real photos: any format Pillow opens, turned upright by their EXIF tag.
async function toPgm(path: string): Promise<Buffer> {
  const out = join(
    tmpdir(),
    `zz-bench-${createHash("sha1").update(path).digest("hex")}.pgm`,
  );
  await exec("python3", [
    "-c",
    "import sys;from PIL import Image,ImageOps;ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('L').save(sys.argv[2])",
    path,
    out,
  ]);
  return readFileSync(out);
}

function photoJobs(dir: string, truthCsv: string, listCsv?: string): Job[] {
  const byPhoto = new Map<string, Set<string>>();
  for (const [photo, code] of csvRows(truthCsv)) {
    if (!photo || !code) continue;
    byPhoto.set(photo, (byPhoto.get(photo) ?? new Set()).add(code));
  }
  const list = listCsv
    ? listed(
        csvRows(listCsv).map(([c, item]) => [c ?? "", item ?? ""] as const),
      )
    : [];
  return [...byPhoto].map(([photo, truth]) => ({
    name: basename(photo),
    set: "real photos",
    pgm: () => toPgm(join(dir, photo)),
    truth,
    list,
  }));
}

function readPgm(buf: Buffer): { g: Uint8Array; w: number; h: number } {
  const head = buf.toString("latin1", 0, 64).split(/\s+/);
  const [w, h] = [Number(head[1]), Number(head[2])];
  return { g: new Uint8Array(buf.subarray(buf.length - w * h)), w, h };
}

const cacheDir = join(tmpdir(), "zz-bench-tsv");
mkdirSync(cacheDir, { recursive: true });
let ocrCalls = 0;
const ocr: Engine = async (g, w, h, psm) => {
  const key = createHash("sha1")
    .update(g)
    .update(`${w}x${h}p${psm}`)
    .digest("hex");
  const cached = join(cacheDir, `${key}.tsv`);
  if (existsSync(cached)) return readFileSync(cached, "utf8");
  const file = join(tmpdir(), `zz-bench-${key}.pgm`);
  writeFileSync(
    file,
    Buffer.concat([Buffer.from(`P5\n${w} ${h}\n255\n`), Buffer.from(g)]),
  );
  const { stdout } = await exec(
    "tesseract",
    [file, "stdout", "--oem", "1", "--psm", String(psm), "-l", "eng", "tsv"],
    {
      env: { ...process.env, OMP_THREAD_LIMIT: "1" },
      maxBuffer: 1 << 26,
    },
  );
  ocrCalls += 1;
  writeFileSync(cached, stdout);
  return stdout;
};

const matcher = makeMatcher(LIST);
const maxSide = Number(args["max-side"]);

async function score(job: Job, withList: boolean) {
  const full = readPgm(await job.pgm());
  const photo = { ...fitPhoto(full.g, full.w, full.h, maxSide), full };
  const { detections, passes } = await scanPhoto(photo, {
    ocr,
    matcher,
    expected: withList ? job.list : [],
  });
  const best = new Map<string, string>();
  const row = {
    name: job.name,
    set: job.set,
    codes: job.truth.size,
    accept: 0,
    clarify: 0,
    missed: 0,
    wrongAccept: 0,
    wrongClarify: 0,
    passes: passes.length,
    wrong: [] as string[],
    sweep: job.sweep ?? null,
    // truth codes read, with their best band; wrong codes read as Accept
    found: {} as Record<string, string>,
    wrongAccepted: [] as string[],
  };
  for (const d of detections) {
    if (d.canonical === null || d.band === "abstain") continue;
    if (!job.truth.has(d.canonical)) {
      if (d.band === "accept") {
        row.wrongAccept += 1;
        row.wrongAccepted.push(d.canonical);
        row.wrong.push(`${d.canonical} (${d.reason}; OCR saw "${d.raw}")`);
      } else row.wrongClarify += 1;
    } else if (best.get(d.canonical) !== "accept")
      best.set(d.canonical, d.band);
  }
  for (const code of job.truth) {
    const band = best.get(code);
    if (band) row.found[code] = band;
    if (band === "accept") row.accept += 1;
    else if (band === "clarify") row.clarify += 1;
    else row.missed += 1;
  }
  return row;
}

async function pool<T, R>(
  items: readonly T[],
  n: number,
  fn: (t: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!);
      }
    }),
  );
  return out;
}

type Row = Awaited<ReturnType<typeof score>>;
function summary(rows: readonly Row[]) {
  const sets = [...new Set(rows.map((r) => r.set))];
  const sum = (
    rs: readonly Row[],
    k:
      | "codes"
      | "accept"
      | "clarify"
      | "missed"
      | "wrongAccept"
      | "wrongClarify",
  ) => rs.reduce((a, r) => a + r[k], 0);
  return sets.map((set) => {
    const rs = rows.filter((r) => r.set === set);
    return {
      set,
      photos: rs.length,
      codes: sum(rs, "codes"),
      accept: sum(rs, "accept"),
      clarify: sum(rs, "clarify"),
      missed: sum(rs, "missed"),
      wrongAccept: sum(rs, "wrongAccept"),
      wrongClarify: sum(rs, "wrongClarify"),
    };
  });
}

// A sweep counts each code once, from whichever photo read it best.
function sweeps(rows: readonly Row[], jobs: readonly Job[]) {
  const names = [...new Set(jobs.flatMap((j) => (j.sweep ? [j.sweep] : [])))];
  return names.map((sweep) => {
    const rs = rows.filter((r) => r.sweep === sweep);
    const truth = new Set(
      jobs.filter((j) => j.sweep === sweep).flatMap((j) => [...j.truth]),
    );
    const bands = rs.flatMap((r) => Object.entries(r.found));
    const best = (code: string) => {
      const b = bands.filter(([c]) => c === code).map(([, band]) => band);
      return b.includes("accept") ? "accept" : b[0];
    };
    const got = [...truth].map(best);
    return {
      sweep,
      photos: rs.length,
      codes: truth.size,
      accept: got.filter((b) => b === "accept").length,
      clarify: got.filter((b) => b === "clarify").length,
      missed: got.filter((b) => b === undefined).length,
      wrongAccept: new Set(rs.flatMap((r) => r.wrongAccepted)).size,
    };
  });
}

const jobs = args.scenes
  ? sceneJobs(args.scenes)
  : args.photos && args.truth
    ? photoJobs(args.photos, args.truth, args.list)
    : null;
if (!jobs) {
  console.error(
    "usage: node bench/run.ts --scenes <dir> | --photos <dir> --truth <csv> [--list <csv>]",
  );
  process.exit(2);
}
const t0 = Date.now();
const plain = await pool(jobs, Number(args.jobs), (j) => score(j, false));
const hasList = jobs.some((j) => j.list.length > 0);
const withList = hasList
  ? await pool(jobs, Number(args.jobs), (j) => score(j, true))
  : [];
const report = {
  date: new Date().toISOString().slice(0, 10),
  wordlist: LIST.version,
  maxSide,
  plain: summary(plain),
  withList: summary(withList),
  sweeps: { plain: sweeps(plain, jobs), withList: sweeps(withList, jobs) },
  ocrCalls,
  seconds: Math.round((Date.now() - t0) / 1000),
  rows: { plain, withList },
};
writeFileSync(args.out!, JSON.stringify(report, null, 1));
console.log("\nno packing list");
console.table(report.plain);
if (hasList) {
  console.log("with packing list");
  console.table(report.withList);
}
if (report.sweeps.plain.length) {
  console.log("pallet sweeps, each code once (no list, then with list)");
  console.table(report.sweeps.plain);
  if (hasList) console.table(report.sweeps.withList);
}
const wrong = [...plain, ...withList].flatMap((r) =>
  r.wrong.map((w) => `${r.name}: ${w}`),
);
if (wrong.length) {
  console.error(`\n${wrong.length} wrong Accept:\n${wrong.join("\n")}`);
  process.exit(1);
}
