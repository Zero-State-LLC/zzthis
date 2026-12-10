import { describe, expect, it } from "vitest";
import { PROTO_V0 } from "../src/codes.ts";
import { makeMatcher, ocrDistance, TOP_K } from "../src/ocrDistance.ts";

describe("ocrDistance", () => {
  it("is zero for the same word", () => {
    expect(ocrDistance("cedar", "cedar")).toBe(0);
  });
  it("charges less for lookalike letters than for others", () => {
    expect(ocrDistance("ceclar", "cedar")).toBeLessThan(1);
    expect(ocrDistance("cedor", "cedar")).toBeLessThan(
      ocrDistance("cedxr", "cedar"),
    );
  });
  it("reads two letters as one, and one as two", () => {
    expect(ocrDistance("rnodern", "modern")).toBeLessThan(1);
    expect(ocrDistance("wade", "vvade")).toBeLessThan(1);
  });
  it("counts swapped neighbours as one edit", () => {
    expect(ocrDistance("cedra", "cedar")).toBe(1);
  });
  it("charges less for a lost thin letter", () => {
    expect(ocrDistance("cdar", "cedar")).toBe(1);
    expect(ocrDistance("cear", "cedar")).toBe(1);
    expect(ocrDistance("mlle", "mille")).toBeCloseTo(0.8, 5);
    expect(ocrDistance("", "it")).toBeCloseTo(1.6, 5);
  });
});

describe("makeMatcher", () => {
  const words = PROTO_V0.words;
  it("ranks the exact word first at cost zero", () => {
    const m = makeMatcher(PROTO_V0);
    const top = m.candidates("walnut").top;
    expect(top).toHaveLength(TOP_K);
    expect(words[top[0]![0]]).toBe("walnut");
    expect(top[0]![1]).toBe(0);
    expect(m.candidates("walnut")).toBe(m.candidates("walnut"));
  });
  it("prices words outside the length window on demand", () => {
    const m = makeMatcher(PROTO_V0);
    const long = PROTO_V0.index.get("everyday")!;
    expect(m.cost("aim", long)).toBe(ocrDistance("aim", "everyday"));
    expect(m.cost("aim", PROTO_V0.index.get("aim")!)).toBe(0);
  });
  it("keeps its cache bounded", () => {
    const m = makeMatcher(PROTO_V0, 2);
    const first = m.candidates("aim");
    m.candidates("cut");
    m.candidates("dab");
    expect(m.candidates("aim")).not.toBe(first);
  });
});
