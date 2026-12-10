import { describe, expect, it } from "vitest";
import { checkIndex } from "@zzthis/zz-core/checkword";
import { issueDemoCodes, PROTO_V0 } from "../src/codes.ts";
import {
  decodeSpan,
  groupings,
  hypothesesFor,
  matchExpected,
} from "../src/decode.ts";
import { makeMatcher } from "../src/ocrDistance.ts";

const matcher = makeMatcher(PROTO_V0);
const slots = (gs: ReturnType<typeof groupings>) =>
  gs.map((g) => g.slots.map((s) => s ?? "_").join("|"));

describe("groupings", () => {
  it("reads three pieces as three words", () => {
    expect(slots(groupings(["copper", "cedar", "anchor"]))).toEqual([
      "copper|cedar|anchor",
    ]);
  });
  it("keeps a blot in its place", () => {
    expect(slots(groupings(["copper", null, "anchor"]))).toContain(
      "copper|_|anchor",
    );
    expect(slots(groupings(["copper", null, "anchor"]))).not.toContain(
      "copper|anchor|_",
    );
  });
  it("drops a blot when three words remain", () => {
    const g = groupings(["copper", null, "cedar", "anchor"]);
    expect(
      g.find((x) => x.slots.join("|") === "copper|cedar|anchor")?.penalty,
    ).toBe(0.3);
  });
  it("joins split pieces and drops a stray one", () => {
    const g = slots(groupings(["cop", "per", "cedar", "anchor"]));
    expect(g).toContain("copper|cedar|anchor");
    expect(g).toContain("per|cedar|anchor");
    expect(slots(groupings(["co", "pp", "er", "cedar", "anchor"]))).toContain(
      "copper|cedar|anchor",
    );
  });
  it("makes dropping the outer piece cheap when one marker is lost", () => {
    const cost = (kind: "close" | "bracketed") =>
      groupings(["qty", "copper", "cedar", "anchor"], kind).find(
        (g) => g.slots.join("|") === "copper|cedar|anchor",
      )!.penalty;
    expect(cost("close")).toBe(0.1);
    expect(cost("bracketed")).toBeGreaterThan(1);
    const open = groupings(["copper", "cedar", "anchor", "lot"], "open").find(
      (g) => g.slots.join("|") === "copper|cedar|anchor",
    );
    expect(open?.penalty).toBe(0.1);
  });
  it("splits run-together words and places a missing word by the marker seen", () => {
    expect(slots(groupings(["coppercedar", "anchor"]))).toContain(
      "copper|cedar|anchor",
    );
    expect(slots(groupings(["copper", "cedaranchor"]))).toContain(
      "copper|cedar|anchor",
    );
    const prior = (kind: "open" | "close") =>
      Object.fromEntries(
        groupings(["copper", "cedar"], kind).map((g) => [
          g.slots.map((s) => s ?? "_").join("|"),
          g.penalty,
        ]),
      );
    expect(prior("open")["copper|cedar|_"]).toBe(0);
    expect(prior("close")["_|copper|cedar"]).toBe(0);
    expect(prior("open")["_|copper|cedar"]).toBeGreaterThan(0);
  });
  it("cuts one long piece into three", () => {
    expect(slots(groupings(["coppercedaranchor"]))).toContain(
      "copper|cedar|anchor",
    );
  });
  it("trims junk letters where a marker was stuck on", () => {
    expect(
      slots(groupings(["srcopper", "cedar", "anchor"], "close")),
    ).toContain("copper|cedar|anchor");
    expect(slots(groupings(["copper", "cedar", "anchorvy"], "open"))).toContain(
      "copper|cedar|anchor",
    );
    expect(
      slots(groupings(["copper", "cedar", "anchorvy"], "bracketed")),
    ).not.toContain("copper|cedar|anchor");
    expect(
      slots(groupings([null, "cedar", "anchor"], "close")).filter((s) =>
        s.startsWith("_"),
      ),
    ).toEqual(["_|cedar|anchor"]);
  });
  it("leaves out slots shorter than two letters", () => {
    expect(groupings(["a", "cedar", "anchor"])).toEqual([]);
  });
});

describe("hypothesesFor", () => {
  const [code] = issueDemoCodes(1, 5);
  const [a, b, c] = code!.words as [string, string, string];
  const ranked = (s: [string | null, string | null, string | null]) =>
    hypothesesFor(s, matcher, PROTO_V0).sort((x, y) => x.total - y.total);

  it("only proposes codes that pass the check word", () => {
    const n = PROTO_V0.words.length;
    for (const h of ranked([a, b, c]))
      expect(checkIndex(h.idx[0], h.idx[1], n)).toBe(h.idx[2]);
    expect(ranked([a, b, c])[0]!.idx).toEqual(code!.indexes);
  });
  it.each([0, 1, 2])("rebuilds word %i from the other two", (gone) => {
    const s: [string | null, string | null, string | null] = [a, b, c];
    s[gone] = null;
    const best = ranked(s)[0]!;
    expect(best.idx).toEqual(code!.indexes);
    expect(best.erased).toBe(gone);
  });
  it("gives up with two words missing", () => {
    expect(hypothesesFor([a, null, null], matcher, PROTO_V0)).toEqual([]);
  });
});

describe("decodeSpan and matchExpected", () => {
  const codes = issueDemoCodes(3, 9);
  it("returns no best when nothing can be read", () => {
    expect(decodeSpan(["ab"], "bracketed", matcher, PROTO_V0)).toEqual({
      best: null,
      second: null,
    });
  });
  it("keeps the cheapest way to each code", () => {
    const { best, second } = decodeSpan(
      codes[0]!.words,
      "bracketed",
      matcher,
      PROTO_V0,
    );
    expect(best?.idx).toEqual(codes[0]!.indexes);
    expect(best!.total).toBe(0);
    expect(second!.total).toBeGreaterThan(0);
  });
  it("ranks packing-list codes by cost", () => {
    const ranked = matchExpected(
      [codes[1]!.words[0]!, null, codes[1]!.words[2]!],
      "bracketed",
      matcher,
      codes,
    );
    expect(ranked[0]!.code.canonical).toBe(codes[1]!.canonical);
    expect(ranked[0]!.erased).toBe(1);
    expect(ranked).toHaveLength(3);
  });
});
