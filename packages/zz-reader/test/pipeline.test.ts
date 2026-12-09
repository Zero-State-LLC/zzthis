import { describe, expect, it } from "vitest";
import { issueDemoCodes, PROTO_V0 } from "../src/codes.ts";
import { makeMatcher } from "../src/ocrDistance.ts";
import {
  fitPhoto,
  lineCrop,
  merge,
  scanPhoto,
  type Engine,
  type ScanDetection,
} from "../src/pipeline.ts";
import { paper, textRow } from "./draw.ts";

const matcher = makeMatcher(PROTO_V0);
const [c1, c2, c3] = issueDemoCodes(3, 21, ["ROPE", "WATER", "TARP"]) as [
  ReturnType<typeof issueDemoCodes>[number],
  ReturnType<typeof issueDemoCodes>[number],
  ReturnType<typeof issueDemoCodes>[number],
];

// Tesseract TSV for words at given boxes, one line.
function tsv(
  words: readonly (readonly [string, number, number, number, number])[],
): string {
  return words
    .map(
      ([text, x, y, w, h], i) =>
        `5\t1\t1\t1\t1\t${i + 1}\t${x}\t${y}\t${w}\t${h}\t90\t${text}`,
    )
    .join("\n");
}

// A photo with two lines of writing, at y 60 and y 160.
function photo() {
  const c = paper(400, 240);
  textRow(c, 40, 60, 20);
  textRow(c, 40, 160, 20);
  return c;
}

interface Call {
  w: number;
  h: number;
  psm: number;
}

// The whole photo shows one code; a crop of the second line shows another.
function engine(
  calls: Call[],
  photoText = c1.canonical,
  lineText = c2.canonical,
): Engine {
  return async (_g, w, h, psm) => {
    calls.push({ w, h, psm });
    if (psm === 11 && w === 400) return tsv([[photoText, 40, 55, 200, 20]]);
    if (psm === 6) return tsv([[lineText, 20, 10, 300, 30]]);
    return "";
  };
}

describe("fitPhoto", () => {
  it("cuts a large photo down to the long side and leaves a small one", () => {
    const big = fitPhoto(new Uint8Array(3200 * 100), 3200, 100);
    expect([big.w, big.h, big.scale]).toEqual([1600, 50, 0.5]);
    const small = new Uint8Array(10);
    expect(fitPhoto(small, 5, 2).g).toBe(small);
  });
});

describe("merge", () => {
  const det = (
    band: ScanDetection["band"],
    canonical: string | null,
    edits: number,
    pass: string,
    x = 0,
  ): ScanDetection =>
    ({
      band,
      canonical,
      edits,
      pass,
      seen: 1,
      box: [x, 0, x + 10, 10],
      words: [],
      reason: "",
      margin: 0,
      kind: "bracketed",
      raw: "",
      conf: 90,
      line: "1",
    }) as ScanDetection;
  it("keeps the best read of each code and counts the passes that saw it", () => {
    const out = merge([
      det("clarify", "zz-a-zz", 1, "photo"),
      det("accept", "zz-a-zz", 0, "line 1"),
      det("accept", "zz-a-zz", 1, "line 2"),
      det("abstain", null, 9, "photo", 50),
    ]);
    expect(out.map((d) => [d.canonical, d.band, d.pass, d.seen])).toEqual([
      ["zz-a-zz", "accept", "line 1", 3],
      [null, "abstain", "photo", 1],
    ]);
  });
  it("prefers fewer fixes within a band", () => {
    expect(
      merge([
        det("accept", "zz-a-zz", 1, "photo"),
        det("accept", "zz-a-zz", 0, "line 1"),
      ])[0]!.pass,
    ).toBe("line 1");
  });
});

describe("lineCrop", () => {
  const full = paper(800, 480);
  it("enlarges small writing and maps words back to the working photo", () => {
    const look = lineCrop(full.g, full, 2, [10, 20, 110, 40], 4, 3)!;
    expect(look.img.h).toBeGreaterThan(40);
    const [word] = look.back([
      {
        text: "x",
        conf: 90,
        box: [0, 0, look.img.w, look.img.h],
        line: "1.1.1",
      },
    ]);
    expect(word!.line).toBe("T3.1.1.1");
    expect(word!.box.map(Math.round)).toEqual([10, 20, 110, 40]);
  });
  it("leaves large writing at its size and skips a sliver", () => {
    expect(lineCrop(full.g, full, 2, [10, 20, 110, 40], 30, 1)!.img.w).toBe(
      200,
    );
    expect(lineCrop(full.g, full, 2, [10, 20, 14, 40], 4, 1)).toBeNull();
  });
});

describe("scanPhoto", () => {
  it("reads the whole photo, then takes a second look at unsettled lines", async () => {
    const calls: Call[] = [];
    const seen: string[] = [];
    const r = await scanPhoto(photo(), {
      ocr: engine(calls),
      matcher,
      onPass: (p) => seen.push(p.name),
      now: () => 0,
    });
    expect(seen).toEqual(["photo", "line 1"]);
    expect(r.passes[0]).toEqual({ name: "photo", ms: 0, words: 1, found: 1 });
    expect(
      r.detections.map((d) => [d.canonical, d.band, d.pass]).sort(),
    ).toEqual(
      [
        [c1.canonical, "accept", "photo"],
        [c2.canonical, "accept", "line 1"],
      ].sort(),
    );
    expect(calls[1]!.psm).toBe(6);
    expect(r.lines).toHaveLength(2);
  });
  it("crops from the full-resolution photo when it has one", async () => {
    const calls: Call[] = [];
    const big = paper(800, 480);
    textRow(big, 80, 120, 20, 12, 20, 8);
    textRow(big, 80, 320, 20, 12, 20, 8);
    await scanPhoto({ ...photo(), full: big }, { ocr: engine(calls), matcher });
    expect(calls[1]!.w).toBeGreaterThan(400);
  });
  it("stops early once the packing list is all read", async () => {
    const calls: Call[] = [];
    await scanPhoto(photo(), {
      ocr: engine(calls),
      matcher,
      expected: [c1],
      fast: true,
      contrastPass: true,
    });
    expect(calls).toHaveLength(1);
  });
  it("can add a thresholded pass, turned passes, and cap the second looks", async () => {
    const calls: Call[] = [];
    const seen: string[] = [];
    await scanPhoto(photo(), {
      ocr: engine(calls, c3.canonical),
      matcher,
      contrastPass: true,
      deep: true,
      maxLines: 0,
      onPass: (p) => seen.push(p.name),
    });
    expect(seen).toEqual(["photo", "contrast", "turned right", "turned left"]);
    expect(calls.slice(2).map((c) => [c.w, c.h])).toEqual([
      [240, 400],
      [240, 400],
    ]);
  });
  it("maps words read on a turned photo back to the upright photo", async () => {
    let turns = 0;
    const turned: Engine = async (_g, w, _h, psm) => {
      if (psm !== 11 || w !== 240) return "";
      turns += 1;
      return tsv([
        [turns === 1 ? c3.canonical : c2.canonical, 10, 20, 30, 200],
      ]);
    };
    const r = await scanPhoto(photo(), {
      ocr: turned,
      matcher,
      deep: true,
      maxLines: 0,
    });
    const box = (code: string) =>
      r.detections.find((d) => d.canonical === code)?.box;
    expect(box(c3.canonical)).toEqual([20, 200, 220, 230]);
    expect(box(c2.canonical)).toEqual([180, 10, 380, 40]);
  });
});
