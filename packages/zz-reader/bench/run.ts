// Score scanPhoto with the Tesseract CLI (the same engine family and English
// model the browser uses). Exits 1 on any wrong Accept.
//
// Synthetic scenes:  node bench/run.ts --scenes <dir>
// Options:           --out <report.json>  --jobs <n>  --max-side <px>
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { parseListedCode, PROTO_V0, type ListedCode } from "../src/codes.ts";
import { makeMatcher } from "../src/ocrDistance.ts";
import { fitPhoto, MAX_SIDE, scanPhoto, type Engine } from "../src/pipeline.ts";

const exec = promisify(execFile);
const { values: args } = parseArgs({
  options: {
    scenes: { type: "string" },
    out: { type: "string", default: "bench-report.json" },
    jobs: { type: "string", default: "2" },
    "max-side": { type: "string", default: String(MAX_SIDE) },
  },
});

interface Job {
  readonly name: string;
  readonly set: string;
  readonly pgm: () => Promise<Buffer>;
  readonly truth: ReadonlySet<string>;
  readonly list: readonly ListedCode[];
}

function listed(codes: readonly (readonly [string, string])[]): ListedCode[] {
  return codes.flatMap(([code, item]) => {
    const r = parseListedCode(code, item);
    return r.ok ? [r.code] : [];
  });
}

function sceneJobs(dir: string): Job[] {
  const scenes = JSON.parse(readFileSync(join(dir, "scenes.json"), "utf8")) as {
    name: string;
    kind: string;
    hard: boolean;
    truth: { code: string; item: string }[];
    packing_list: string[];
  }[];
  return scenes.map((s) => ({
    name: s.name,
    set: `${s.kind}${s.hard ? ", small and poorly lit" : ""}`,
    pgm: async () => readFileSync(join(dir, `${s.name}.pgm`)),
    truth: new Set(s.truth.map((t) => t.code)),
    list: listed(s.packing_list.map((c) => [c, ""] as const)),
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

const matcher = makeMatcher(PROTO_V0);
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
  };
  for (const d of detections) {
    if (d.canonical === null || d.band === "abstain") continue;
    if (!job.truth.has(d.canonical)) {
      if (d.band === "accept") {
        row.wrongAccept += 1;
        row.wrong.push(`${d.canonical} (${d.reason}; OCR saw "${d.raw}")`);
      } else row.wrongClarify += 1;
    } else if (best.get(d.canonical) !== "accept")
      best.set(d.canonical, d.band);
  }
  for (const code of job.truth) {
    const band = best.get(code);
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

const jobs = args.scenes ? sceneJobs(args.scenes) : null;
if (!jobs) {
  console.error("usage: node bench/run.ts --scenes <dir>");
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
  maxSide,
  plain: summary(plain),
  withList: summary(withList),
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
const wrong = [...plain, ...withList].flatMap((r) =>
  r.wrong.map((w) => `${r.name}: ${w}`),
);
if (wrong.length) {
  console.error(`\n${wrong.length} wrong Accept:\n${wrong.join("\n")}`);
  process.exit(1);
}
