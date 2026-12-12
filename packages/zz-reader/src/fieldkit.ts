// The field handwriting kit (ticket 010): stations for writers to mark and
// photograph, and the bench's truth CSV worked out from the photo names.
import type { Wordlist } from "@zzthis/zz-core/wordlist";
import {
  issueDemoCodes,
  parseListedCode,
  PROTO_V0,
  type ListedCode,
} from "./codes.ts";

export const SURFACES = ["tape", "cardboard", "painted metal", "wood crate"];
export const TOOLS = ["marker", "paint pen", "stencil", "chalk"];
export const LIGHTS = ["daylight", "warehouse light", "dusk", "rain"];
// Four of each, so 16 stations pair every surface, tool and light.
export const MIN_STATIONS = 16;

export interface Station {
  // "S07"
  readonly id: string;
  readonly surface: string;
  readonly tool: string;
  readonly light: string;
  readonly codes: readonly ListedCode[];
}

const idOf = (n: number) => `S${String(n).padStart(2, "0")}`;
const pick = (list: readonly string[], k: number) => list[k % list.length]!;

// Station i takes surface i, tool i / 4 and light (surface + tool): two
// orthogonal Latin squares, so any 16 stations in a row hold every pair.
// Past 16 the lights turn by one each round, so triples vary too.
export function planKit(
  stations: number,
  perStation: number,
  seed: number,
  list: Wordlist = PROTO_V0,
): Station[] {
  if (stations < MIN_STATIONS)
    throw new RangeError(`a kit needs at least ${MIN_STATIONS} stations`);
  if (perStation < 1) throw new RangeError("a station needs at least 1 code");
  const plan = Array.from({ length: stations }, (_, i) => {
    const s = i % 4;
    const t = Math.floor(i / 4) % 4;
    const round = Math.floor(i / 16);
    return {
      id: idOf(i + 1),
      surface: pick(SURFACES, s),
      tool: pick(TOOLS, t),
      light: pick(LIGHTS, s + t + round),
    };
  });
  const labels = plan.flatMap((p) =>
    Array<string>(perStation).fill(`${p.id} ${p.surface}`),
  );
  const codes = issueDemoCodes(stations * perStation, seed, labels, list);
  return plan.map((p, i) => ({
    ...p,
    codes: codes.slice(i * perStation, (i + 1) * perStation),
  }));
}

const STATION_HEAD = "station,code,surface,tool,light";
type Row = [string, string, string, string, string];

export function stationsCsv(kit: readonly Station[]): string {
  const rows = kit.flatMap((s) =>
    s.codes.map((c) =>
      [s.id, c.canonical, s.surface, s.tool, s.light].join(","),
    ),
  );
  return [STATION_HEAD, ...rows].join("\n");
}

export function parseStations(
  text: string,
  list: Wordlist = PROTO_V0,
): Station[] {
  const kit = new Map<string, Station & { codes: ListedCode[] }>();
  text.split(/\r?\n/).forEach((line, i) => {
    if (i === 0 || !line.trim()) return;
    const cells = line.split(",").map((c) => c.trim());
    const [id, code, surface, tool, light] = cells as Row;
    const parsed =
      cells.length === 5
        ? parseListedCode(code, `${id} ${surface}`, list)
        : null;
    if (!parsed?.ok)
      throw new Error(`stations.csv line ${i + 1} is not a station row`);
    const s = kit.get(id) ?? { id, surface, tool, light, codes: [] };
    s.codes.push(parsed.code);
    kit.set(id, s);
  });
  return [...kit.values()];
}

// The packing list for the bench (--list) and the pilot page.
export function listCsv(kit: readonly Station[]): string {
  const rows = kit.flatMap((s) =>
    s.codes.map((c) => `${c.canonical},${c.label}`),
  );
  return ["code,item", ...rows].join("\n");
}

export interface Truth {
  // [photo, code], one row per code on the photo
  readonly rows: [string, string][];
  // photos whose name names no station
  readonly unmatched: string[];
  // station IDs no photo names
  readonly unphotographed: string[];
}

// "S07-1.jpg", "s7_far.png" and "S007.heic" all belong to station S07.
export function truthFromPhotos(
  photos: readonly string[],
  kit: readonly Station[],
): Truth {
  const byId = new Map(kit.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const rows: [string, string][] = [];
  const unmatched: string[] = [];
  for (const photo of photos) {
    const n = /^s0*(\d+)(?!\d)/i.exec(photo)?.[1];
    const station = n ? byId.get(idOf(Number(n))) : undefined;
    if (!station) {
      unmatched.push(photo);
      continue;
    }
    seen.add(station.id);
    for (const c of station.codes) rows.push([photo, c.canonical]);
  }
  const unphotographed = kit.map((s) => s.id).filter((id) => !seen.has(id));
  return { rows, unmatched, unphotographed };
}

export function truthCsv(rows: readonly (readonly [string, string])[]): string {
  return ["photo,code", ...rows.map((r) => r.join(","))].join("\n");
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Printable cards, two to a page: what to write, on what, with what, and
// how to name the photos.
export function sheetsHtml(kit: readonly Station[], seed: number): string {
  const cards = kit.map(
    (s) => `<section class="card">
<h2>${esc(s.id)}</h2>
<p class="how">Write on <b>${esc(s.surface)}</b> with <b>${esc(s.tool)}</b>.
Photograph in <b>${esc(s.light)}</b>.</p>
<ol>${s.codes.map((c) => `<li><code>${esc(c.canonical)}</code></li>`).join("")}</ol>
<p class="name">Name each photo ${esc(s.id)}-1.jpg, ${esc(s.id)}-2.jpg, and so on.
Write the codes close together: every photo shows all of them.</p>
</section>`,
  );
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>zz field handwriting kit</title>
<style>
body { font: 14px/1.4 system-ui, sans-serif; margin: 1cm; }
.card { border: 2px solid #000; padding: 0.6cm; margin: 0 0 0.8cm; break-inside: avoid; }
h2 { font-size: 40px; margin: 0; }
code { font-size: 22px; }
li { margin: 0.2cm 0; }
.name { font-size: 12px; }
</style>
</head>
<body>
<p>zz field handwriting kit: ${kit.length} stations, seed ${seed}. Write each code
exactly as printed, with zz at both ends, in your own hand. Demo codes only:
no unit markings, names or faces in any photo.</p>
${cards.join("\n")}
</body>
</html>
`;
}
