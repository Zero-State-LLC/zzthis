// The receiving checklist: packing list in, photos' detections in, one row
// per code out. No DOM here, so it is tested on its own.
import type { DecisionBand } from "@zzthis/zz-core/decisionBand";
import { parseListedCode, type ListedCode } from "@zzthis/zz-reader/codes";
import { BAND_RANK } from "@zzthis/zz-reader/reader";
import type { ScanDetection } from "@zzthis/zz-reader/pipeline";

export type Confirm = "yes" | "no";
export type Shown = DecisionBand | "rejected";
export type Status = "found" | "check" | "missing" | "unlisted";

export interface PhotoResult {
  readonly detections: readonly ScanDetection[];
}

export interface Row {
  readonly canonical: string;
  readonly label: string;
  readonly status: Status;
  // where it was read: photo number (from 1) and the detection
  readonly hit: {
    readonly photo: number;
    readonly band: Shown;
    readonly d: ScanDetection;
  } | null;
}

// A person's tap wins; confirm-only mode (spec 004 FR-023) turns every
// camera Accept into a tap.
export function shownBand(
  d: ScanDetection,
  confirm: ReadonlyMap<string, Confirm>,
  confirmOnly: boolean,
): Shown {
  if (d.canonical === null || d.band === "abstain") return "abstain";
  const c = confirm.get(d.canonical);
  if (c === "yes") return "accept";
  if (c === "no") return "rejected";
  return confirmOnly && d.band === "accept" ? "clarify" : d.band;
}

export function receipt(
  photos: readonly PhotoResult[],
  list: readonly ListedCode[],
  confirm: ReadonlyMap<string, Confirm>,
  confirmOnly: boolean,
): Row[] {
  const best = new Map<string, NonNullable<Row["hit"]>>();
  photos.forEach((p, i) => {
    for (const d of p.detections) {
      const band = shownBand(d, confirm, confirmOnly);
      if (band === "abstain" || band === "rejected" || d.canonical === null)
        continue;
      const prev = best.get(d.canonical);
      if (!prev || BAND_RANK[band] > BAND_RANK[prev.band as DecisionBand])
        best.set(d.canonical, { photo: i + 1, band, d });
    }
  });
  const listed = new Set(list.map((e) => e.canonical));
  const status = (hit: Row["hit"], onList: boolean): Status => {
    if (hit?.band === "accept")
      return onList || !list.length ? "found" : "unlisted";
    return hit ? "check" : "missing";
  };
  const rows: Row[] = list.map((e) => {
    const hit = best.get(e.canonical) ?? null;
    return {
      canonical: e.canonical,
      label: e.label,
      status: status(hit, true),
      hit,
    };
  });
  for (const [canonical, hit] of best) {
    if (!listed.has(canonical))
      rows.push({ canonical, label: "", status: status(hit, false), hit });
  }
  return rows;
}

export function tally(rows: readonly Row[]): Record<Status, number> {
  const t = { found: 0, check: 0, missing: 0, unlisted: 0 };
  for (const r of rows) t[r.status] += 1;
  return t;
}

const ORDER: Record<Status, number> = {
  check: 0,
  missing: 1,
  unlisted: 2,
  found: 3,
};
export function byUrgency(rows: readonly Row[]): Row[] {
  return [...rows].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
}

// "zz-copper-cedar-anchor-zz | WATER, 24 BTL", one per line.
export function parseList(text: string): {
  list: ListedCode[];
  problems: string[];
} {
  const list: ListedCode[] = [];
  const problems: string[] = [];
  const WHY = {
    "check-mismatch": "check word does not match (typo?)",
    "unknown-word": "a word is not on the list",
    "wrong-length": "needs three words",
    "not-a-code": "not a zz code",
  };
  text.split("\n").forEach((line, i) => {
    const [code, ...rest] = line.split("|") as [string, ...string[]];
    if (!code.trim()) return;
    const r = parseListedCode(code, rest.join("|").trim());
    if (r.ok) list.push(r.code);
    else problems.push(`Line ${i + 1}: ${WHY[r.reason]}`);
  });
  return { list, problems };
}

export function listToText(list: readonly ListedCode[]): string {
  return list
    .map((e) => (e.label ? `${e.canonical} | ${e.label}` : e.canonical))
    .join("\n");
}

export function csv(rows: readonly Row[]): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    ["code", "item", "status", "photo", "ocr_saw", "how"].join(","),
  ];
  for (const r of rows)
    lines.push(
      [
        r.canonical,
        r.label,
        r.status,
        r.hit?.photo ?? "",
        r.hit?.d.raw ?? "",
        r.hit?.d.reason ?? "",
      ]
        .map(esc)
        .join(","),
    );
  return lines.join("\n");
}
