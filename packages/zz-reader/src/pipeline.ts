// One photo in, zz detections out. The OCR engine is passed in, so the page
// (Tesseract WebAssembly in a worker) and the bench (Tesseract CLI) share
// every other step.
import type { ListedCode } from "./codes.ts";
import {
  binarize,
  crop,
  resize,
  rotate90,
  sharpen,
  stretch,
  type Gray,
} from "./image.ts";
import type { Matcher } from "./ocrDistance.ts";
import type { Box, OcrWord } from "./ocrText.ts";
import { BAND_RANK, decodeWords, dedupe, type Detection } from "./reader.ts";
import { findTextLines } from "./textLines.ts";
import { parseTSV } from "./tsv.ts";

// psm: Tesseract page segmentation, 11 sparse text, 6 one block.
export type Engine = (
  g: Uint8Array,
  w: number,
  h: number,
  psm: number,
) => Promise<string>;

export interface ScanDetection extends Detection {
  readonly pass: string;
  // how many passes read this code
  readonly seen: number;
}

export interface Pass {
  readonly name: string;
  readonly ms: number;
  readonly words: number;
  readonly found: number;
}

export interface Photo extends Gray {
  // the camera-resolution photo the working copy was cut down from
  readonly full?: Gray;
}

export interface ScanOptions {
  readonly ocr: Engine;
  readonly matcher: Matcher;
  readonly expected?: readonly ListedCode[];
  // also read the photo turned a quarter each way
  readonly deep?: boolean;
  // stop once every packing-list code is accepted
  readonly fast?: boolean;
  // also read a thresholded copy of the whole photo
  readonly contrastPass?: boolean;
  readonly maxLines?: number;
  readonly onPass?: (pass: Pass, detections: readonly ScanDetection[]) => void;
  readonly now?: () => number;
}

// bench: 1600 reads as well as 2000, and OCR runs about a third faster
export const MAX_SIDE = 1600;

export function fitPhoto(
  g: Uint8Array,
  w: number,
  h: number,
  max = MAX_SIDE,
): Gray & { scale: number } {
  const s = Math.min(1, max / Math.max(w, h));
  if (s === 1) return { g, w, h, scale: 1 };
  const nw = Math.round(w * s);
  const nh = Math.round(h * s);
  return { g: resize(g, w, h, nw, nh), w: nw, h: nh, scale: s };
}

// One detection per code across passes (best band wins, then fewest fixes),
// then one per place on the photo.
export function merge(dets: readonly ScanDetection[]): ScanDetection[] {
  const byCode = new Map<string, ScanDetection>();
  const rest: ScanDetection[] = [];
  for (const d of dets) {
    if (d.canonical === null) {
      rest.push(d);
      continue;
    }
    const p = byCode.get(d.canonical);
    const better =
      !p ||
      BAND_RANK[d.band] > BAND_RANK[p.band] ||
      (BAND_RANK[d.band] === BAND_RANK[p.band] && d.edits < p.edits);
    const seen = (p?.seen ?? 0) + d.seen;
    byCode.set(d.canonical, better ? { ...d, seen } : { ...p, seen });
  }
  return dedupe([...byCode.values(), ...rest]);
}

function centreIn(box: Box, b: Box): boolean {
  const cx = (b[0] + b[2]) / 2;
  const cy = (b[1] + b[3]) / 2;
  return cx >= box[0] && cx <= box[2] && cy >= box[1] && cy <= box[3];
}

// The rest of an accepted code's label: its item and quantity lines.
function grow([x0, y0, x1, y1]: Box): Box {
  const hgt = y1 - y0;
  return [x0 - hgt, y0 - 2.5 * hgt, x1 + hgt, y1 + 2.5 * hgt];
}

type MapWords = (words: OcrWord[]) => OcrWord[];

const DEFAULTS = {
  expected: [] as readonly ListedCode[],
  deep: false,
  fast: false,
  contrastPass: false,
  maxLines: 24,
  onPass: (() => undefined) as NonNullable<ScanOptions["onPass"]>,
  now: Date.now,
};

interface Look {
  readonly img: Gray;
  readonly back: MapWords;
}

// A text line cut from the full-resolution photo (k full pixels per working
// pixel), enlarged so letters stand about 36 px tall, and sharpened; with the
// map that puts words read on it back on the working photo.
export function lineCrop(
  fullBase: Uint8Array,
  full: Gray,
  k: number,
  box: Box,
  charHeight: number,
  id: number,
): Look {
  const c = crop(
    fullBase,
    full.w,
    full.h,
    box.map((v) => v * k) as unknown as Box,
  );
  const s = Math.min(4, Math.max(1, 36 / (charHeight * k)), 2400 / c.w);
  const f = s > 1.05 ? s : 1;
  const big: Gray =
    f > 1
      ? {
          g: resize(c.g, c.w, c.h, Math.round(c.w * f), Math.round(c.h * f)),
          w: Math.round(c.w * f),
          h: Math.round(c.h * f),
        }
      : c;
  return {
    img: {
      ...big,
      g: sharpen(big.g, big.w, big.h, Math.max(1, (charHeight * k * f) / 12)),
    },
    back: (ws) =>
      ws.map((wd) => ({
        ...wd,
        line: `T${id}.${wd.line}`,
        box: wd.box.map(
          (v, j) => ((j % 2 ? c.y : c.x) + v / f) / k,
        ) as unknown as Box,
      })),
  };
}

export async function scanPhoto(
  photo: Photo,
  options: ScanOptions,
): Promise<{ detections: ScanDetection[]; passes: Pass[]; lines: Box[] }> {
  const o = { ...DEFAULTS, ...options };
  const { w, h } = photo;
  const passes: Pass[] = [];
  let all: ScanDetection[] = [];
  const run = async (name: string, img: Gray, mapWords: MapWords, psm = 11) => {
    const t0 = o.now();
    const words = mapWords(parseTSV(await o.ocr(img.g, img.w, img.h, psm)));
    const dets = decodeWords(words, {
      expected: o.expected,
      matcher: o.matcher,
    }).map((d) => ({ ...d, pass: name, seen: 1 }));
    const pass = {
      name,
      ms: o.now() - t0,
      words: words.length,
      found: dets.filter((d) => d.band !== "abstain").length,
    };
    passes.push(pass);
    all = merge([...all, ...dets]);
    o.onPass(pass, all);
  };
  const done = () =>
    o.fast &&
    o.expected.length > 0 &&
    o.expected.every((e) =>
      all.some((d) => d.band === "accept" && d.canonical === e.canonical),
    );
  const same: MapWords = (x) => x;

  const base = stretch(photo.g);
  await run("photo", { g: base, w, h }, same);
  if (o.contrastPass && !done())
    await run("contrast", { g: binarize(base, w, h), w, h }, same);

  // A second look at each text line the whole-photo read did not settle.
  const full = photo.full ?? photo;
  const fullBase = photo.full ? stretch(photo.full.g) : base;
  const k = full.w / w;
  // Slivers too small to crop (under 12 x 8 full pixels) are not lines.
  const lines = findTextLines(base, w, h).filter(
    (l) =>
      l.letters >= 12 &&
      (l.box[2] - l.box[0]) * k >= 12 &&
      (l.box[3] - l.box[1]) * k >= 8,
  );
  const settled = (box: Box) =>
    all.some(
      (d) =>
        d.band === "accept" && d.box !== null && centreIn(grow(d.box), box),
    );
  let n = 0;
  for (const line of lines) {
    if (done() || n >= o.maxLines) break;
    if (settled(line.box)) continue;
    n += 1;
    const look = lineCrop(fullBase, full, k, line.box, line.charHeight, n);
    await run(`line ${n}`, look.img, look.back, 6);
  }
  if (o.deep) {
    // turned right: (x, y) went to (h - 1 - y, x)
    const r = rotate90(base, w, h);
    await run("turned right", r, (ws) =>
      ws.map((wd) => ({
        ...wd,
        box: [wd.box[1], h - wd.box[2], wd.box[3], h - wd.box[0]],
      })),
    );
    const r180 = rotate90(r.g, r.w, r.h);
    // turned left: (x, y) went to (y, w - 1 - x)
    await run("turned left", rotate90(r180.g, r180.w, r180.h), (ws) =>
      ws.map((wd) => ({
        ...wd,
        box: [w - wd.box[3], wd.box[0], w - wd.box[1], wd.box[2]],
      })),
    );
  }
  return { detections: all, passes, lines: lines.map((l) => l.box) };
}
