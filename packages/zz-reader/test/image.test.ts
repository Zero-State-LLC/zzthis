import { describe, expect, it } from "vitest";
import {
  binarize,
  blur,
  crop,
  resize,
  rotate90,
  sharpen,
  stretch,
  toGray,
} from "../src/image.ts";
import { paper, rect } from "./draw.ts";

describe("toGray", () => {
  it("weights red, green and blue like luma", () => {
    expect([
      ...toGray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255], 3, 1),
    ]).toEqual([76, 149, 28]);
  });
});

describe("stretch", () => {
  it("spreads a hazy range to the full range", () => {
    const g = Uint8Array.from({ length: 200 }, (_, i) => 100 + (i % 51));
    const out = stretch(g);
    expect(Math.min(...out)).toBe(0);
    expect(Math.max(...out)).toBe(255);
  });
  it("leaves a flat or white photo alone", () => {
    expect([...stretch(new Uint8Array(10).fill(255))]).toEqual(
      new Array(10).fill(0),
    );
    expect([...stretch(new Uint8Array(4).fill(7))]).toEqual([0, 0, 0, 0]);
  });
});

describe("binarize", () => {
  it("makes ink black and paper white under uneven light", () => {
    const c = paper(80, 80);
    for (let x = 0; x < 80; x += 1)
      for (let y = 0; y < 80; y += 1) c.g[y * 80 + x] = 120 + x;
    rect(c, 30, 30, 40, 40, 10);
    const out = binarize(c.g, 80, 80);
    expect(out[35 * 80 + 35]).toBe(0);
    expect(out[5 * 80 + 5]).toBe(255);
    expect(out[5 * 80 + 75]).toBe(255);
  });
});

describe("blur and sharpen", () => {
  it("keeps a flat image flat", () => {
    expect(
      [...blur(new Uint8Array(12).fill(90), 4, 3, 2)].every(
        (v) => Math.abs(v - 90) < 1e-3,
      ),
    ).toBe(true);
  });
  it("steepens an edge, clipped to 0 and 255", () => {
    const c = paper(20, 4, 250);
    rect(c, 10, 0, 20, 4, 5);
    const out = sharpen(c.g, 20, 4, 2, 3);
    expect(out[2 * 20 + 9]).toBe(255);
    expect(out[2 * 20 + 10]).toBe(0);
  });
});

describe("resize", () => {
  it("averages when shrinking a lot", () => {
    const g = Uint8Array.from([0, 100, 200, 100, 0, 100, 200, 100]);
    expect([...resize(g, 4, 2, 2, 1)]).toEqual([50, 150]);
  });
  it("interpolates when enlarging", () => {
    const out = resize(Uint8Array.from([0, 200]), 2, 1, 4, 2);
    expect([...out.subarray(0, 4)]).toEqual([0, 50, 150, 200]);
  });
});

describe("crop and rotate90", () => {
  const g = Uint8Array.from([1, 2, 3, 4, 5, 6]); // 3 x 2
  it("cuts a box, clamped to the image", () => {
    expect(crop(g, 3, 2, [1, -5, 9, 1])).toEqual({
      g: Uint8Array.from([2, 3]),
      w: 2,
      h: 1,
      x: 1,
      y: 0,
    });
    expect(crop(g, 3, 2, [5, 5, 9, 9]).g).toHaveLength(0);
  });
  it("turns a quarter clockwise", () => {
    expect(rotate90(g, 3, 2)).toEqual({
      g: Uint8Array.from([4, 1, 5, 2, 6, 3]),
      w: 2,
      h: 3,
    });
  });
});
