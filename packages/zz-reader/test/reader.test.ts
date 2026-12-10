import { describe, expect, it } from "vitest";
import { checkIndex } from "@zzthis/zz-core/checkword";
import { issueDemoCodes, PROTO_V0 } from "../src/codes.ts";
import type { Hypothesis } from "../src/decode.ts";
import { makeMatcher } from "../src/ocrDistance.ts";
import {
  decide,
  decodeWords,
  dedupe,
  overlap,
  RULES,
  type Detection,
} from "../src/reader.ts";
import type { Span } from "../src/spans.ts";
import { lcg, line, noisy } from "./helpers.ts";

const matcher = makeMatcher(PROTO_V0);
const [c1, c2, c3] = issueDemoCodes(3, 42, ["ROPE", "WATER", "TARP"]) as [
  ReturnType<typeof issueDemoCodes>[number],
  ReturnType<typeof issueDemoCodes>[number],
  ReturnType<typeof issueDemoCodes>[number],
];
const read = (text: string, options = {}, conf = 90) =>
  decodeWords(line(text, conf), { matcher, ...options });

describe("decodeWords", () => {
  it("accepts an exact read", () => {
    expect(read(c1.canonical)).toMatchObject([
      { band: "accept", reason: "exact", canonical: c1.canonical, edits: 0 },
    ]);
  });
  it("reads spaces, markers stuck on, 22 for zz and capitals", () => {
    const [a, b, c] = c2.words;
    for (const text of [
      `zz ${a} ${b} ${c} zz`,
      `zz${a} ${b} ${c}zz`,
      `22-${a}-${b}-${c}-22`,
      `ZZ — ${a!.toUpperCase()} ${b} ${c} — ZZ`,
    ]) {
      expect(read(text)[0]).toMatchObject({
        band: "accept",
        canonical: c2.canonical,
      });
    }
  });
  it("fixes one misread letter", () => {
    const [a, b, c] = c3.words as [string, string, string];
    const bad = b.slice(0, 2) + (b[2] === "e" ? "c" : "e") + b.slice(3);
    expect(read(`zz-${a}-${bad}-${c}-zz`)[0]).toMatchObject({
      band: "accept",
      reason: "corrected",
      canonical: c3.canonical,
    });
  });
  it("rebuilds an unreadable word but only as Clarify", () => {
    const [a, , c] = c1.words;
    expect(read(`zz-${a}-###-${c}-zz`)[0]).toMatchObject({
      band: "clarify",
      reason: "rebuilt-one-word",
      canonical: c1.canonical,
    });
  });
  it("splits two words run together", () => {
    const [a, b, c] = c2.words;
    expect(read(`zz-${a}${b}-${c}-zz`)[0]).toMatchObject({
      canonical: c2.canonical,
    });
  });
  it("reads a code broken over two lines", () => {
    const [a, b, c] = c3.words;
    const words = [
      ...line(`QTY zz-${a}`, 90, "1", 0),
      ...line(`${b}-${c}-zz`, 90, "2", 40),
    ];
    expect(
      decodeWords(words, { matcher }).find((d) => d.canonical === c3.canonical)
        ?.band,
    ).toBe("accept");
    const open = [
      ...line(`zz-${a}`, 90, "1", 0),
      ...line(`${b}-${c}`, 90, "2", 40),
    ];
    expect(
      decodeWords(open, { matcher }).filter((d) => d.line.endsWith("+")),
    ).toEqual([]);
  });
  it("never accepts a triple that fails the check word", () => {
    const w = PROTO_V0.words;
    const n = w.length;
    let accepted = 0;
    for (let k = 0; k < 300; k += 1) {
      const a = (k * 31 + 5) % n;
      const b = (k * 97 + 11) % n;
      let c = (k * 13 + 17) % n;
      if (c === checkIndex(a, b, n)) c = (c + 1) % n;
      accepted += read(`zz-${w[a]}-${w[b]}-${w[c]}-zz`).filter(
        (d) => d.band === "accept",
      ).length;
    }
    expect(accepted).toBe(0);
  });
  it("shows a red box only for code-length text between strong markers", () => {
    expect(read("zz qwxkpv vqfrtx jjvkkq zz")).toMatchObject([
      { band: "abstain", canonical: null },
    ]);
    expect(read("z qwxkpv vqfrtx jjvkkq z")).toEqual([]);
    expect(read("zz qwx jjv zz")).toEqual([]);
  });
});

describe("with a packing list", () => {
  const expected = [c1, c2, c3];
  it("turns a rough read into a list match", () => {
    const [a, b, c] = c3.words as [string, string, string];
    const rough = `zz-${a.slice(0, -1)}x-${b}-${c.slice(1)}-zz`;
    expect(read(rough, { expected })[0]).toMatchObject({
      band: "accept",
      reason: "matched-list",
      canonical: c3.canonical,
      onList: true,
      item: "TARP",
    });
  });
  it("flags an accepted code that is not on the list", () => {
    expect(read(c2.canonical, { expected: [c1] })[0]).toMatchObject({
      band: "accept",
      onList: false,
      reason: "exact; not-on-list",
    });
    expect(read(c1.canonical, { expected: [c1] })[0]).toMatchObject({
      band: "accept",
      onList: true,
      item: "ROPE",
    });
  });
  it("rebuilds a missing word from the list as Clarify", () => {
    const [a, , c] = c1.words;
    expect(read(`zz ${a} ${c}x zz`, { expected })[0]).toMatchObject({
      band: "clarify",
      canonical: c1.canonical,
      onList: true,
    });
  });
  it("asks for a tap when a read is near one list code but not close enough", () => {
    const [a, b, c] = c2.words as [string, string, string];
    const rough = `zz-${a.slice(0, -2)}x-${b}-${c.slice(1)}-zz`;
    expect(read(rough, { expected })[0]).toMatchObject({
      band: "clarify",
      reason: "probably-on-list",
      canonical: c2.canonical,
    });
  });
  it("needs a wider lead over other list codes when confidence is low", () => {
    const [a, b, c] = c3.words as [string, string, string];
    const rough = `zz-${a.slice(0, -1)}x-${b}-${c.slice(1)}-zz`;
    expect(read(rough, { expected }, 0)[0]).toMatchObject({
      canonical: c3.canonical,
      onList: true,
    });
  });
  it("matches a one-line list and a read with no markers", () => {
    const [a, b, c] = c1.words as [string, string, string];
    expect(
      read(`zz-${a.slice(0, -2)}xx-${b}-${c.slice(1)}-zz`, {
        expected: [c1],
      })[0],
    ).toMatchObject({
      canonical: c1.canonical,
      onList: true,
      margin: Infinity,
    });
    expect(read(`${a.slice(0, -1)}x ${b} ${c}`, { expected })[0]).toMatchObject(
      { band: "accept", reason: "matched-list" },
    );
    expect(read(`${a.slice(0, -2)}xx ${b} ${c}`, { expected })).toEqual([]);
  });
  it("keeps its own read when two list codes fit equally well", () => {
    const [a, b] = c1.words;
    const twin = {
      ...c1,
      canonical: "zz-twin-zz",
      indexes: [c1.indexes[0], c1.indexes[1], c2.indexes[2]] as const,
    };
    expect(
      read(`zz ${a} ${b} ### zz`, { expected: [c1, twin] })[0],
    ).toMatchObject({ band: "clarify", reason: "rebuilt-one-word" });
  });
  it("uses a given wordlist and builds its own matcher", () => {
    expect(
      decodeWords(line(c1.canonical), { list: PROTO_V0 })[0],
    ).toMatchObject({ band: "accept" });
  });
  it("leaves an unreadable span alone", () => {
    expect(read("zz qwxkpv vqfrtx jjvkkq zz", { expected })[0]).toMatchObject({
      band: "abstain",
    });
    expect(read("zz ab zz", { expected })).toEqual([]);
  });
});

function span(kind: Span["kind"], conf = 90): Span {
  return {
    kind,
    strongMarker: true,
    letters: ["x"],
    raw: "",
    conf,
    box: null,
    line: "1",
    words: [],
  };
}
function hyp(total: number, erased = -1): Hypothesis {
  return { idx: c1.indexes as [number, number, number], total, erased };
}

describe("decide", () => {
  const cases: [
    string,
    Span,
    Hypothesis | null,
    Hypothesis | null,
    string,
    string,
  ][] = [
    ["nothing", span("bracketed"), null, null, "abstain", "no-word-code"],
    [
      "rebuilt",
      span("bracketed"),
      hyp(1.6, 1),
      hyp(5),
      "clarify",
      "rebuilt-one-word",
    ],
    [
      "rebuilt, too far",
      span("bracketed"),
      hyp(4, 1),
      null,
      "abstain",
      "too-little-read",
    ],
    ["exact", span("bracketed"), hyp(0), hyp(3), "accept", "exact"],
    [
      "exact, close rival",
      span("bracketed"),
      hyp(0),
      hyp(1),
      "clarify",
      "near-code",
    ],
    ["corrected", span("bracketed"), hyp(0.8), hyp(3), "accept", "corrected"],
    [
      "corrected, low confidence, narrow",
      span("bracketed", 10),
      hyp(0.8),
      hyp(2.5),
      "clarify",
      "near-code",
    ],
    [
      "corrected, low confidence, wide",
      span("bracketed", 10),
      hyp(0.8),
      hyp(4),
      "accept",
      "corrected",
    ],
    [
      "more fixes, far from rivals",
      span("bracketed"),
      hyp(1.5),
      hyp(6),
      "accept",
      "corrected",
    ],
    [
      "no markers, exact",
      span("bare"),
      hyp(0),
      null,
      "accept",
      "exact-no-markers",
    ],
    [
      "no markers, one fix",
      span("bare"),
      hyp(0.9),
      hyp(3),
      "clarify",
      "no-markers",
    ],
    ["no markers, more", span("bare"), hyp(2), hyp(5), "abstain", "no-markers"],
    ["too far", span("bracketed"), hyp(3.5), null, "abstain", "unclear"],
  ];
  it.each(cases)("%s", (_, s, best, second, band, reason) => {
    expect(decide(s, { best, second }, PROTO_V0, RULES)).toMatchObject({
      band,
      reason,
    });
  });
});

describe("dedupe and overlap", () => {
  const det = (
    band: Detection["band"],
    canonical: string | null,
    box: Detection["box"],
    edits = 0,
  ) => ({ band, canonical, box, edits });
  it("measures shared area over the smaller box", () => {
    expect(overlap(null, [0, 0, 1, 1])).toBe(0);
    expect(overlap([0, 0, 1, 1], null)).toBe(0);
    expect(overlap([0, 0, 1, 1], [2, 2, 3, 3])).toBe(0);
    expect(overlap([0, 0, 10, 1], [5, 2, 15, 3])).toBe(0);
    expect(overlap([0, 0, 10, 10], [5, 0, 10, 10])).toBe(1);
  });
  it("keeps the best read in each place and one read per code", () => {
    const kept = dedupe([
      det("clarify", "zz-a-zz", [0, 0, 10, 10], 1),
      det("accept", "zz-b-zz", [0, 0, 10, 10]),
      det("accept", "zz-b-zz", [8, 0, 18, 10], 1),
      det("abstain", null, [50, 0, 60, 10]),
      det("abstain", null, [70, 0, 80, 10]),
    ]);
    expect(kept.map((d) => `${d.band}:${d.canonical}`)).toEqual([
      "accept:zz-b-zz",
      "abstain:null",
      "abstain:null",
    ]);
  });
});

describe("fuzz", () => {
  it("never accepts a wrong code under heavy simulated OCR noise", () => {
    const rnd = lcg(99);
    const tally = { right: 0, clarify: 0, wrong: 0, missed: 0 };
    for (const [k, code] of issueDemoCodes(600, 3).entries()) {
      const parts = code.words.map((w) =>
        noisy(w, [0.05, 0.12, 0.25][k % 3]!, rnd),
      );
      const sep = rnd() < 0.2 ? " " : "-";
      const d = read(
        `zz${sep}${parts.join(sep)}${sep}zz`,
        {},
        rnd() < 0.5 ? 0 : 90,
      )[0];
      if (!d || d.band === "abstain") tally.missed += 1;
      else if (d.band === "accept")
        tally[d.canonical === code.canonical ? "right" : "wrong"] += 1;
      else tally.clarify += 1;
    }
    expect(tally.wrong).toBe(0);
    expect(tally.right).toBeGreaterThan(250);
  });
  it("never accepts a wrong code when the opening marker is lost beside other text", () => {
    const rnd = lcg(7);
    const junk = [
      "QTY",
      "LOT",
      "4471",
      "BALE",
      "|",
      "vy",
      "sr",
      "CASE",
      "RATIONS,",
    ];
    let wrong = 0;
    let right = 0;
    for (const code of issueDemoCodes(400, 11)) {
      const parts = code.words.map((w) => noisy(w, 0.08, rnd));
      const pre = `${junk[Math.floor(rnd() * junk.length)]} ${junk[Math.floor(rnd() * junk.length)]}`;
      const glued =
        rnd() < 0.5
          ? `${["sr", "vy", "ar"][Math.floor(rnd() * 3)]}${parts[0]}`
          : parts[0];
      const d = read(
        `${pre} ${glued}-${parts[1]}-${parts[2]}-zz`,
        {},
        rnd() < 0.5 ? 0 : 90,
      ).find((x) => x.band === "accept");
      if (d?.canonical === code.canonical) right += 1;
      else if (d) wrong += 1;
    }
    expect(wrong).toBe(0);
    expect(right).toBeGreaterThan(200);
  });
});
