import { describe, expect, it } from "vitest";
import { issueDemoCodes } from "@zzthis/zz-reader/codes";
import type { ScanDetection } from "@zzthis/zz-reader/pipeline";
import {
  byUrgency,
  csv,
  listToText,
  parseList,
  receipt,
  shownBand,
  tally,
  type Confirm,
} from "../src/receipt.ts";

const [a, b, c, d] = issueDemoCodes(4, 8, [
  "ROPE",
  "WATER",
  "TARP",
  "MEDICAL KIT",
]) as [
  ReturnType<typeof issueDemoCodes>[number],
  ReturnType<typeof issueDemoCodes>[number],
  ReturnType<typeof issueDemoCodes>[number],
  ReturnType<typeof issueDemoCodes>[number],
];

function det(
  canonical: string | null,
  band: ScanDetection["band"],
  reason = "exact",
  raw = "zz x zz",
): ScanDetection {
  return {
    canonical,
    band,
    reason,
    raw,
    words: [],
    edits: 0,
    margin: 5,
    kind: "bracketed",
    conf: 90,
    box: [0, 0, 10, 10],
    line: "1",
    pass: "photo",
    seen: 1,
  };
}
const none = new Map<string, Confirm>();

describe("shownBand", () => {
  it("follows the reader unless a person tapped, or confirm-only is on", () => {
    expect(shownBand(det(a.canonical, "accept"), none, false)).toBe("accept");
    expect(shownBand(det(a.canonical, "accept"), none, true)).toBe("clarify");
    expect(
      shownBand(
        det(a.canonical, "clarify"),
        new Map([[a.canonical, "yes"]]),
        true,
      ),
    ).toBe("accept");
    expect(
      shownBand(
        det(a.canonical, "accept"),
        new Map([[a.canonical, "no"]]),
        false,
      ),
    ).toBe("rejected");
    expect(shownBand(det(null, "abstain"), none, false)).toBe("abstain");
    expect(shownBand(det(a.canonical, "abstain"), none, false)).toBe("abstain");
  });
});

describe("receipt", () => {
  const photos = [
    {
      detections: [
        det(a.canonical, "clarify", "near-code"),
        det(d.canonical, "accept"),
        det(null, "abstain"),
      ],
    },
    {
      detections: [
        det(a.canonical, "accept"),
        det(b.canonical, "clarify", "rebuilt-one-word"),
        det(c.canonical, "accept"),
        det(d.canonical, "clarify"),
      ],
    },
  ];
  it("ticks off the list, keeps the best read per code, and flags codes not on the list", () => {
    const rows = receipt(
      photos,
      [a, b, { ...c, canonical: "zz-never-came-zz" }],
      none,
      false,
    );
    expect(
      rows.map((r) => [r.canonical, r.status, r.hit?.photo ?? null]),
    ).toEqual([
      [a.canonical, "found", 2],
      [b.canonical, "check", 2],
      ["zz-never-came-zz", "missing", null],
      [d.canonical, "unlisted", 1],
      [c.canonical, "unlisted", 2],
    ]);
    expect(tally(rows)).toEqual({
      found: 1,
      check: 1,
      missing: 1,
      unlisted: 2,
    });
    expect(byUrgency(rows).map((r) => r.status)).toEqual([
      "check",
      "missing",
      "unlisted",
      "unlisted",
      "found",
    ]);
  });
  it("lists every read as found when there is no packing list, and drops rejected reads", () => {
    const rows = receipt(photos, [], new Map([[c.canonical, "no"]]), false);
    expect(rows.map((r) => [r.canonical, r.status])).toEqual([
      [a.canonical, "found"],
      [d.canonical, "found"],
      [b.canonical, "check"],
    ]);
  });
});

describe("packing list text", () => {
  it("reads codes with items and says what is wrong with a bad line", () => {
    const text = [
      `${a.canonical} | ROPE | 100 FT`,
      "",
      `${b.words.join(" ")}`,
      `${b.words[1]} ${b.words[0]} ${b.words[2]}`,
      "zz-qwxk-zz",
      `${c.words[0]} ${c.words[1]}`,
      "hello world there",
    ].join("\n");
    const { list, problems } = parseList(text);
    expect(list.map((e) => [e.canonical, e.label])).toEqual([
      [a.canonical, "ROPE | 100 FT"],
      [b.canonical, ""],
    ]);
    expect(problems).toEqual([
      "Line 4: check word does not match (typo?)",
      "Line 5: a word is not on the list",
      "Line 6: needs three words",
      "Line 7: a word is not on the list",
    ]);
    expect(listToText(list)).toBe(
      `${a.canonical} | ROPE | 100 FT\n${b.canonical}`,
    );
  });
  it("names a line that is not a code at all", () => {
    expect(parseList("zz-@alice-zz").problems).toEqual([
      "Line 1: not a zz code",
    ]);
  });
});

describe("csv", () => {
  it("writes one row per code and escapes quotes", () => {
    const rows = receipt(
      [{ detections: [det(a.canonical, "accept", "exact", 'zz "a" zz')] }],
      [a, b],
      none,
      false,
    );
    expect(csv(rows).split("\n")).toEqual([
      "code,item,status,photo,ocr_saw,how",
      `"${a.canonical}","ROPE","found","1","zz ""a"" zz","exact"`,
      `"${b.canonical}","WATER","missing","","",""`,
    ]);
  });
});
