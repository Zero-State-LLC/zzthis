// Tiny raster helpers for image tests: white paper with dark marks.

export interface Canvas {
  g: Uint8Array;
  w: number;
  h: number;
}

export function paper(w: number, h: number, v = 230): Canvas {
  return { g: new Uint8Array(w * h).fill(v), w, h };
}

export function rect(
  c: Canvas,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  v = 20,
): void {
  for (let y = y0; y < y1; y += 1)
    for (let x = x0; x < x1; x += 1) c.g[y * c.w + x] = v;
}

// A row of letter-sized marks: n marks of w x h, gap apart, from (x, y).
export function textRow(
  c: Canvas,
  x: number,
  y: number,
  n: number,
  w = 6,
  h = 10,
  gap = 4,
): void {
  for (let i = 0; i < n; i += 1)
    rect(c, x + i * (w + gap), y, x + i * (w + gap) + w, y + h);
}
