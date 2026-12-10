import { describe, expect, it } from "vitest";
import { piecesOfLine } from "../src/ocrText.ts";
import { spansOfLine, unionBox } from "../src/spans.ts";
import { line } from "./helpers.ts";

const spans = (text: string, conf = 90) => {
  const words = line(text, conf);
  return spansOfLine(piecesOfLine(words), words, "L");
};
const shape = (text: string) =>
  spans(text).map(
    (s) => `${s.kind}:${s.letters.map((l) => l ?? "_").join(",")}`,
  );

describe("spansOfLine", () => {
  it("takes the pieces between two markers", () => {
    expect(shape("QTY zz copper cedar anchor zz LOT")).toEqual([
      "bracketed:copper,cedar,anchor",
    ]);
  });
  it("reaches past a lone marker on either side", () => {
    expect(shape("vy copper cedar anchor zz")).toEqual([
      "close:vy,copper,cedar,anchor",
    ]);
    expect(shape("zz copper cedar anchor lot five")).toEqual([
      "open:copper,cedar,anchor,lot",
    ]);
  });
  it("does not pair markers more than six pieces apart", () => {
    expect(
      shape("zz a1 b2 c3 d4 e5 f6 g7 zz").map((s) => s.split(":")[0]),
    ).toEqual(["open", "close"]);
  });
  it("tries every word-length trio when no marker was read", () => {
    expect(shape("copper cedar anchor at")).toEqual([
      "bare:copper,cedar,anchor",
    ]);
    expect(shape("copper ### cedar anchor")).toEqual([]);
  });
  it("records marker strength, confidence, box and raw text", () => {
    const [s] = spans("zz copper cedar anchor z", 40);
    expect(s).toMatchObject({
      strongMarker: true,
      conf: 40,
      box: [0, 0, 490, 30],
      raw: "zz copper cedar anchor z",
      line: "L",
    });
    expect(spans("z copper cedar anchor z")[0]!.strongMarker).toBe(false);
  });
  it("makes no span from markers alone", () => {
    expect(spans("zz zz")).toEqual([]);
  });
});

describe("unionBox", () => {
  it("is null for no boxes and the hull otherwise", () => {
    expect(unionBox([])).toBeNull();
    expect(
      unionBox([
        [5, 1, 9, 4],
        [0, 2, 7, 8],
      ]),
    ).toEqual([0, 1, 9, 8]);
  });
});
