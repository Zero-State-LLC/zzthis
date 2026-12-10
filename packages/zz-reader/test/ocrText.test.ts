import { describe, expect, it } from "vitest";
import { isMarker, letters, piecesOfLine } from "../src/ocrText.ts";
import { line } from "./helpers.ts";

describe("letters", () => {
  it("folds lookalike digits and symbols and drops the rest", () => {
    expect(letters("c0pper")).toBe("copper");
    expect(letters("wa|nut")).toBe("walnut");
    expect(letters("5ky!")).toBe("skyi");
    expect(letters("ÉCLAIR")).toBe("eclair");
    expect(letters("#%&")).toBe("");
  });
});

describe("isMarker", () => {
  it.each(["zz", "ZZ", "22", "z2", "2z", "zZ!", "z", "2", "77", "zs"])(
    "reads %s as a marker",
    (raw) => {
      expect(isMarker(raw)).toBe(true);
    },
  );
  it.each(["ss", "7", "s", "zzzz", "zap", "s7"])(
    "does not read %s as a marker",
    (raw) => {
      expect(isMarker(raw)).toBe(false);
    },
  );
});

describe("piecesOfLine", () => {
  const shape = (text: string) =>
    piecesOfLine(line(text)).map((p) =>
      p.marker ? `[${p.raw}]` : (p.l ?? "_"),
    );

  it("splits on hyphens, dashes and quotes", () => {
    expect(shape("zz-copper—cedar”anchor-zz")).toEqual([
      "[zz]",
      "copper",
      "cedar",
      "anchor",
      "[zz]",
    ]);
  });
  it("splits a marker stuck to a word at either end", () => {
    expect(shape("zzcopper cedar anchor22")).toEqual([
      "[zz]",
      "copper",
      "cedar",
      "anchor",
      "[22]",
    ]);
  });
  it("keeps a blot as a placeholder and drops a lone junk mark", () => {
    expect(shape("zz copper ### anchor % zz")).toEqual([
      "[zz]",
      "copper",
      "_",
      "anchor",
      "[zz]",
    ]);
  });
  it("remembers which OCR word each piece came from", () => {
    expect(piecesOfLine(line("zz-copper cedar")).map((p) => p.word)).toEqual([
      0, 0, 1,
    ]);
  });
});
