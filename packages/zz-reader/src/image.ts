// Image steps on 8-bit grayscale buffers, shared by the page and the bench
// so both run the same code. No canvas or DOM here.
import type { Box } from "./ocrText.ts";

export interface Gray {
  readonly g: Uint8Array;
  readonly w: number;
  readonly h: number;
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

export function toGray(
  rgba: ArrayLike<number>,
  w: number,
  h: number,
): Uint8Array {
  const g = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < g.length; i += 1, p += 4) {
    g[i] = (rgba[p]! * 77 + rgba[p + 1]! * 150 + rgba[p + 2]! * 29) >> 8;
  }
  return g;
}

function percentile(hist: Uint32Array, n: number, q: number): number {
  let acc = 0;
  for (let v = 0; v < 255; v += 1) {
    acc += hist[v]!;
    if (acc >= n * q) return v;
  }
  return 255;
}

// Stretch the 1st to 99th percentile to the full range (lifts dim or hazy photos).
export function stretch(g: Uint8Array): Uint8Array {
  const hist = new Uint32Array(256);
  for (const v of g) hist[v]! += 1;
  const lo = percentile(hist, g.length, 0.01);
  const span = Math.max(1, percentile(hist, g.length, 0.99) - lo);
  return g.map((v) => clamp255(((v - lo) * 255) / span));
}

// Sauvola threshold: copes with shadows and uneven light across a pallet.
// Ink comes out 0, paper 255.
export function binarize(
  g: Uint8Array,
  w: number,
  h: number,
  k = 0.2,
): Uint8Array {
  const r = Math.max(7, Math.round(Math.min(w, h) / 40));
  const W = w + 1;
  const s = new Float64Array(W * (h + 1));
  const s2 = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y += 1) {
    let row = 0;
    let row2 = 0;
    for (let x = 0; x < w; x += 1) {
      const v = g[y * w + x]!;
      row += v;
      row2 += v * v;
      s[(y + 1) * W + x + 1] = s[y * W + x + 1]! + row;
      s2[(y + 1) * W + x + 1] = s2[y * W + x + 1]! + row2;
    }
  }
  const sum = (
    a: Float64Array,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ) => a[y1 * W + x1]! - a[y0 * W + x1]! - a[y1 * W + x0]! + a[y0 * W + x0]!;
  const out = new Uint8Array(g.length);
  for (let y = 0; y < h; y += 1) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const n = (x1 - x0) * (y1 - y0);
      const mean = sum(s, x0, y0, x1, y1) / n;
      const sd = Math.sqrt(
        Math.max(0, sum(s2, x0, y0, x1, y1) / n - mean * mean),
      );
      out[y * w + x] =
        g[y * w + x]! > mean * (1 + k * (sd / 128 - 1)) ? 255 : 0;
    }
  }
  return out;
}

// Box blur along one axis: n lines of len pixels; step is the stride along a
// line, lineStep the stride between lines.
function boxLine(
  src: Float32Array,
  dst: Float32Array,
  len: number,
  n: number,
  r: number,
  step: number,
  lineStep: number,
): void {
  for (let line = 0; line < n; line += 1) {
    const base = line * lineStep;
    const at = (i: number) =>
      src[base + Math.min(len - 1, Math.max(0, i)) * step]!;
    let acc = 0;
    for (let i = -r; i <= r; i += 1) acc += at(i);
    for (let i = 0; i < len; i += 1) {
      dst[base + i * step] = acc / (2 * r + 1);
      acc += at(i + r + 1) - at(i - r);
    }
  }
}

// Approximate Gaussian blur: three box blurs, each sideways then down.
export function blur(
  g: Uint8Array,
  w: number,
  h: number,
  sigma: number,
): Float32Array {
  const r = Math.max(1, Math.round(Math.sqrt(4 * sigma * sigma + 1) / 2));
  const a = Float32Array.from(g);
  const b = new Float32Array(g.length);
  for (let pass = 0; pass < 3; pass += 1) {
    boxLine(a, b, w, h, r, 1, w);
    boxLine(b, a, h, w, r, w, 1);
  }
  return a;
}

// Unsharp mask: brings back stroke edges that camera blur and enlarging soften.
export function sharpen(
  g: Uint8Array,
  w: number,
  h: number,
  sigma: number,
  amount = 1.5,
): Uint8Array {
  const b = blur(g, w, h, sigma);
  return g.map((v, i) => clamp255(v + amount * (v - b[i]!)));
}

function shrink(
  g: Uint8Array,
  w: number,
  nw: number,
  nh: number,
  sx: number,
  sy: number,
): Uint8Array {
  const out = new Uint8Array(nw * nh);
  for (let y = 0; y < nh; y += 1) {
    const ya = Math.floor(y * sy);
    const yb = Math.max(ya + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < nw; x += 1) {
      const xa = Math.floor(x * sx);
      const xb = Math.max(xa + 1, Math.floor((x + 1) * sx));
      let total = 0;
      for (let yy = ya; yy < yb; yy += 1)
        for (let xx = xa; xx < xb; xx += 1) total += g[yy * w + xx]!;
      out[y * nw + x] = total / ((yb - ya) * (xb - xa));
    }
  }
  return out;
}

// Bilinear resize; a box filter when shrinking by half or more, so thin
// strokes survive.
export function resize(
  g: Uint8Array,
  w: number,
  h: number,
  nw: number,
  nh: number,
): Uint8Array {
  const sx = w / nw;
  const sy = h / nh;
  if (sx >= 2 || sy >= 2) return shrink(g, w, nw, nh, sx, sy);
  const out = new Uint8Array(nw * nh);
  const near = (f: number, max: number) => Math.min(max - 1, Math.max(0, f));
  for (let y = 0; y < nh; y += 1) {
    const fy = near((y + 0.5) * sy - 0.5, h);
    const y0 = Math.floor(fy);
    const y1 = Math.min(h - 1, y0 + 1);
    for (let x = 0; x < nw; x += 1) {
      const fx = near((x + 0.5) * sx - 0.5, w);
      const x0 = Math.floor(fx);
      const x1 = Math.min(w - 1, x0 + 1);
      const top =
        g[y0 * w + x0]! * (1 - (fx - x0)) + g[y0 * w + x1]! * (fx - x0);
      const bot =
        g[y1 * w + x0]! * (1 - (fx - x0)) + g[y1 * w + x1]! * (fx - x0);
      out[y * nw + x] = top * (1 - (fy - y0)) + bot * (fy - y0);
    }
  }
  return out;
}

export interface Crop extends Gray {
  readonly x: number;
  readonly y: number;
}

export function crop(
  g: Uint8Array,
  w: number,
  h: number,
  [x0, y0, x1, y1]: Box,
): Crop {
  const cx = Math.max(0, Math.floor(x0));
  const cy = Math.max(0, Math.floor(y0));
  const cw = Math.max(0, Math.min(w, Math.ceil(x1)) - cx);
  const ch = Math.max(0, Math.min(h, Math.ceil(y1)) - cy);
  const out = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y += 1)
    out.set(g.subarray((cy + y) * w + cx, (cy + y) * w + cx + cw), y * cw);
  return { g: out, w: cw, h: ch, x: cx, y: cy };
}

// Turn 90 degrees clockwise.
export function rotate90(g: Uint8Array, w: number, h: number): Gray {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) out[x * h + (h - 1 - y)] = g[y * w + x]!;
  return { g: out, w: h, h: w };
}
