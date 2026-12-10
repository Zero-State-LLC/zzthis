// Find text lines anywhere in a photo, whatever the size of the writing:
// letter-sized dark blobs, smeared sideways so the letters of one line join.
import { binarize, resize } from "./image.ts";
import type { Box } from "./ocrText.ts";

export interface TextLine {
  readonly box: Box;
  // about how many letters the line holds
  readonly letters: number;
  // median letter height, in the input's pixels
  readonly charHeight: number;
}

export interface Region {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  area: number;
}

// 4-connected components of a 0/1 mask.
export function components(mask: Uint8Array, w: number, h: number): Region[] {
  const seen = new Uint8Array(mask.length);
  const out: Region[] = [];
  const stack: number[] = [];
  const visit = (q: number) => {
    if (mask[q] && !seen[q]) {
      seen[q] = 1;
      stack.push(q);
    }
  };
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || seen[start]) continue;
    const c: Region = { x0: w, y0: h, x1: 0, y1: 0, area: 0 };
    visit(start);
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w;
      const y = (p - x) / w;
      c.area += 1;
      c.x0 = Math.min(c.x0, x);
      c.x1 = Math.max(c.x1, x);
      c.y0 = Math.min(c.y0, y);
      c.y1 = Math.max(c.y1, y);
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (y > 0) visit(p - w);
      if (y < h - 1) visit(p + w);
    }
    out.push(c);
  }
  return out;
}

// Letter-sized and letter-shaped. Small blurred writing runs whole words
// together, so a wide blob stays when it is solid enough to be ink rather
// than an outline such as a label border.
function letterLike(c: Region, sh: number): boolean {
  const bw = c.x1 - c.x0 + 1;
  const bh = c.y1 - c.y0 + 1;
  const fill = c.area / (bw * bh);
  return (
    bh >= 4 &&
    bh <= sh / 12 &&
    c.area >= 6 &&
    fill > 0.15 &&
    (bw <= 3 * bh + 4 || fill >= 0.3)
  );
}

// Smear each letter sideways by about its own height so a line joins up,
// trimmed top and bottom so lines above and below stay apart.
function smear(chars: readonly Region[], sw: number, sh: number): Uint8Array {
  const paint = new Uint8Array(sw * sh);
  for (const c of chars) {
    const bh = c.y1 - c.y0 + 1;
    const x0 = Math.max(0, Math.round(c.x0 - 0.9 * bh));
    const x1 = Math.min(sw - 1, Math.round(c.x1 + 0.9 * bh));
    for (
      let y = Math.round(c.y0 + 0.2 * bh);
      y <= Math.round(c.y1 - 0.2 * bh);
      y += 1
    )
      paint.fill(1, y * sw + x0, y * sw + x1 + 1);
  }
  return paint;
}

interface Acc {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  n: number;
  hs: number[];
}

// Each letter joins the smeared line under its centre; a letter whose centre
// is not painted (none in practice) is left out.
export function gather(
  chars: readonly Region[],
  lines: readonly Region[],
  paint: Uint8Array,
  sw: number,
): Acc[] {
  const label = new Int32Array(paint.length).fill(-1);
  lines.forEach((ln, k) => {
    for (let y = ln.y0; y <= ln.y1; y += 1)
      for (let x = ln.x0; x <= ln.x1; x += 1)
        if (paint[y * sw + x] && label[y * sw + x] === -1)
          label[y * sw + x] = k;
  });
  const acc: Acc[] = lines.map(() => ({
    x0: Infinity,
    y0: Infinity,
    x1: 0,
    y1: 0,
    n: 0,
    hs: [],
  }));
  for (const c of chars) {
    const k =
      label[
        Math.round((c.y0 + c.y1) / 2) * sw + Math.round((c.x0 + c.x1) / 2)
      ]!;
    const a = acc[k];
    if (!a) continue;
    const bh = c.y1 - c.y0 + 1;
    a.x0 = Math.min(a.x0, c.x0);
    a.y0 = Math.min(a.y0, c.y0);
    a.x1 = Math.max(a.x1, c.x1);
    a.y1 = Math.max(a.y1, c.y1);
    // a run-together blob counts as several letters
    a.n += Math.max(1, Math.round((c.x1 - c.x0 + 1) / (0.6 * bh)));
    a.hs.push(bh);
  }
  return acc;
}

// Boxes in the input's pixel coordinates, padded; most letters first.
export function findTextLines(
  g: Uint8Array,
  w: number,
  h: number,
  max = 40,
): TextLine[] {
  const scale = Math.min(1, 1400 / Math.max(w, h));
  const sw = Math.max(1, Math.round(w * scale));
  const sh = Math.max(1, Math.round(h * scale));
  const s = scale < 1 ? resize(g, w, h, sw, sh) : g;
  const dark = binarize(s, sw, sh, 0.25).map((v) => (v ? 0 : 1));
  const chars = components(dark, sw, sh).filter((c) => letterLike(c, sh));
  const paint = smear(chars, sw, sh);
  const lines = components(paint, sw, sh);
  const out: TextLine[] = [];
  for (const a of gather(chars, lines, paint, sw)) {
    const bw = a.x1 - a.x0 + 1;
    const bh = a.y1 - a.y0 + 1;
    if (a.n < 6 || bw < 3 * bh) continue; // a zz code has at least 15 letters
    const ch = a.hs.sort((p, q) => p - q)[a.hs.length >> 1]!;
    const [px, py] = [1.2 * ch, 0.7 * ch];
    const box: Box = [
      Math.max(0, (a.x0 - px) / scale),
      Math.max(0, (a.y0 - py) / scale),
      Math.min(w, (a.x1 + 1 + px) / scale),
      Math.min(h, (a.y1 + 1 + py) / scale),
    ];
    out.push({ box, letters: a.n, charHeight: ch / scale });
  }
  return out.sort((p, q) => q.letters - p.letters).slice(0, max);
}
