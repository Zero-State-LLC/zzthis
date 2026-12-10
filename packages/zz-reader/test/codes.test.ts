import { describe, expect, it } from "vitest";
import { verifyCheckWord } from "@zzthis/zz-core/checkword";
import {
  issueDemoCodes,
  parseListedCode,
  PROTO_V0,
  seeded,
} from "../src/codes.ts";

describe("issueDemoCodes", () => {
  it("issues distinct codes that pass zz-core's check, the same for the same seed", () => {
    const codes = issueDemoCodes(50, 7, ["WATER", "RATIONS"]);
    expect(new Set(codes.map((c) => c.canonical)).size).toBe(50);
    for (const c of codes)
      expect(verifyCheckWord(c.words, PROTO_V0).result).toBe("ok");
    expect(codes.slice(0, 3).map((c) => c.label)).toEqual([
      "WATER",
      "RATIONS",
      "",
    ]);
    expect(issueDemoCodes(5, 7).map((c) => c.canonical)).toEqual(
      codes.slice(0, 5).map((c) => c.canonical),
    );
  });
  it("seeds the generator repeatably", () => {
    expect(seeded(1)()).toBe(seeded(1)());
    expect(seeded(1)()).not.toBe(seeded(2)());
  });
});

describe("parseListedCode", () => {
  const [code] = issueDemoCodes(1, 11);
  const [a, b, c] = code!.words;
  it.each([
    code!.canonical,
    `${a} ${b} ${c}`,
    `ZZ-${a!.toUpperCase()}-${b}-${c}-ZZ`,
    `  ${a}-${b}-${c} `,
  ])("reads %s", (text) => {
    const r = parseListedCode(text, "ITEM");
    expect(r).toMatchObject({
      ok: true,
      code: { canonical: code!.canonical, label: "ITEM" },
    });
  });
  it("gives the indexes zz-core uses", () => {
    const r = parseListedCode(code!.canonical);
    expect(r.ok && r.code.indexes).toEqual(code!.indexes);
  });
  it.each([
    ["", "not-a-code"],
    ["zz-@alice-zz", "not-a-code"],
    [`${a} ${b}`, "wrong-length"],
    [`${a} ${b} qwertyz`, "unknown-word"],
    [`${b} ${a} ${c}`, "check-mismatch"],
  ])("refuses %s", (text, reason) => {
    expect(parseListedCode(text)).toEqual({ ok: false, reason });
  });
});
