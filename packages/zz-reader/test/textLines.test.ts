import { describe, expect, it } from "vitest";
import { components, findTextLines, gather } from "../src/textLines.ts";
import { paper, rect, textRow } from "./draw.ts";

describe("components", () => {
  it("finds 4-connected regions with their boxes and areas", () => {
    const m = Uint8Array.from([1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1]); // 4 x 3
    expect(components(m, 4, 3)).toEqual([
      { x0: 0, y0: 0, x1: 1, y1: 0, area: 2 },
      { x0: 3, y0: 1, x1: 3, y1: 2, area: 2 },
      { x0: 0, y0: 2, x1: 0, y1: 2, area: 1 },
    ]);
  });
});

describe("gather", () => {
  it("leaves out a letter whose centre is not on a line", () => {
    const chars = [{ x0: 0, y0: 0, x1: 1, y1: 1, area: 4 }];
    const acc = gather(
      chars,
      [{ x0: 0, y0: 0, x1: 0, y1: 0, area: 1 }],
      new Uint8Array(4),
      2,
    );
    expect(acc[0]!.n).toBe(0);
  });
});

describe("findTextLines", () => {
  it("finds a line of writing and skips borders, blobs and short words", () => {
    const c = paper(400, 240);
    textRow(c, 40, 60, 20);
    textRow(c, 40, 160, 3);
    rect(c, 300, 140, 380, 230); // a dark patch, not a line
    for (const [x0, y0, x1, y1] of [
      [20, 40, 260, 42],
      [20, 88, 260, 90],
      [20, 40, 22, 90],
      [258, 40, 260, 90],
    ] as const) {
      rect(c, x0, y0, x1, y1); // a thin label border
    }
    const lines = findTextLines(c.g, c.w, c.h);
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line!.letters).toBeGreaterThanOrEqual(18);
    expect(line!.charHeight).toBe(10);
    expect(line!.box[0]).toBeLessThanOrEqual(40);
    expect(line!.box[2]).toBeGreaterThanOrEqual(235);
  });
  it("counts a run-together blob as several letters and works on a large photo", () => {
    const c = paper(2800, 400);
    rect(c, 100, 100, 700, 124); // one word run together, 24 px tall
    textRow(c, 800, 100, 30, 14, 24, 8);
    const lines = findTextLines(c.g, c.w, c.h, 1);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.letters).toBeGreaterThan(30);
    expect(lines[0]!.charHeight).toBeCloseTo(24, 0);
  });
});
