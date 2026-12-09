import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseListedCode, wordlistFromText } from "../src/codes.ts";
import {
  LIGHTS,
  listCsv,
  MIN_STATIONS,
  parseStations,
  planKit,
  sheetsHtml,
  stationsCsv,
  SURFACES,
  TOOLS,
  truthCsv,
  truthFromPhotos,
} from "../src/fieldkit.ts";

const pairs = (kit: ReturnType<typeof planKit>, a: "tool" | "light") =>
  new Set(kit.map((s) => `${s.surface}/${s[a]}`));

describe("planKit", () => {
  const kit = planKit(24, 3, 1);

  it("numbers stations and gives each its own demo codes", () => {
    expect(kit.map((s) => s.id).slice(0, 3)).toEqual(["S01", "S02", "S03"]);
    expect(kit.at(-1)?.id).toBe("S24");
    expect(kit.every((s) => s.codes.length === 3)).toBe(true);
    const codes = kit.flatMap((s) => s.codes.map((c) => c.canonical));
    expect(new Set(codes).size).toBe(72);
    expect(kit[6]?.codes[0]?.label).toBe(`S07 ${kit[6]?.surface}`);
  });

  it("covers every surface with every tool and every light", () => {
    const all = SURFACES.length * TOOLS.length;
    expect(pairs(kit, "tool").size).toBe(all);
    expect(pairs(kit, "light").size).toBe(SURFACES.length * LIGHTS.length);
    const tl = new Set(kit.map((s) => `${s.tool}/${s.light}`));
    expect(tl.size).toBe(TOOLS.length * LIGHTS.length);
    // the first 16 stations alone cover every pair
    expect(pairs(planKit(MIN_STATIONS, 1, 1), "tool").size).toBe(all);
  });

  it("rebuilds the same kit from the same seed, and another from another", () => {
    expect(planKit(24, 3, 1)).toEqual(kit);
    expect(planKit(24, 3, 2)[0]?.codes).not.toEqual(kit[0]?.codes);
  });

  it("refuses a kit too small to cover every pair, or with no codes", () => {
    expect(() => planKit(MIN_STATIONS - 1, 3, 1)).toThrow(RangeError);
    expect(() => planKit(20, 0, 1)).toThrow(RangeError);
  });
});

describe("kit files", () => {
  const kit = planKit(16, 2, 5);

  it("writes the station table and reads it back", () => {
    const text = stationsCsv(kit);
    expect(text.split("\n")[0]).toBe("station,code,surface,tool,light");
    expect(text.split("\n")).toHaveLength(33);
    expect(parseStations(text)).toEqual(kit);
    expect(parseStations(`${text}\n\n`)).toEqual(kit);
  });

  it("names the line of a station table it cannot read", () => {
    const head = "station,code,surface,tool,light";
    expect(() =>
      parseStations(`${head}\nS01,zz-xqzv-xqzv-xqzv-zz,tape,chalk,dusk`),
    ).toThrow("line 2");
    expect(() => parseStations(`${head}\nS01,tape`)).toThrow("line 2");
  });

  it("writes a packing list the bench and the page read", () => {
    const lines = listCsv(kit).split("\n");
    expect(lines[0]).toBe("code,item");
    expect(lines[1]).toBe(
      `${kit[0]?.codes[0]?.canonical},S01 ${kit[0]?.surface}`,
    );
    expect(lines).toHaveLength(33);
  });

  it("prints one card per station with its codes and instructions", () => {
    const html = sheetsHtml(kit, 5);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html.match(/<section class="card">/g)).toHaveLength(16);
    for (const s of kit) {
      expect(html).toContain(`<h2>${s.id}</h2>`);
      for (const c of s.codes) expect(html).toContain(c.canonical);
    }
    expect(html).toContain(`Name each photo ${kit[0]?.id}-1.jpg`);
    expect(html).toContain("seed 5");
    expect(html).toContain("painted metal");
  });
});

describe("truthFromPhotos", () => {
  const kit = planKit(16, 2, 9);

  it("gives each photo its station's codes, by name, in any case", () => {
    const r = truthFromPhotos(["S01-1.jpg", "s1-2.JPG", "S016_far.png"], kit);
    const s1 = kit[0]?.codes.map((c) => c.canonical) ?? [];
    const s16 = kit[15]?.codes.map((c) => c.canonical) ?? [];
    expect(r.rows).toEqual([
      ["S01-1.jpg", s1[0]],
      ["S01-1.jpg", s1[1]],
      ["s1-2.JPG", s1[0]],
      ["s1-2.JPG", s1[1]],
      ["S016_far.png", s16[0]],
      ["S016_far.png", s16[1]],
    ]);
    expect(truthCsv(r.rows).split("\n")).toEqual([
      "photo,code",
      `S01-1.jpg,${s1[0]}`,
      `S01-1.jpg,${s1[1]}`,
      `s1-2.JPG,${s1[0]}`,
      `s1-2.JPG,${s1[1]}`,
      `S016_far.png,${s16[0]}`,
      `S016_far.png,${s16[1]}`,
    ]);
  });

  it("lists photos with no station and stations with no photo", () => {
    const r = truthFromPhotos(["S99-1.jpg", "IMG_0412.jpg", "S10-1.jpg"], kit);
    expect(r.unmatched).toEqual(["S99-1.jpg", "IMG_0412.jpg"]);
    expect(r.unphotographed).toHaveLength(15);
    expect(r.unphotographed).not.toContain("S10");
  });
});

describe("a kit on another wordlist", () => {
  const rc = wordlistFromText(
    "prod-v1-rc1",
    readFileSync(
      join(
        import.meta.dirname,
        "../../zz-core/wordlists/candidates/prod-v1-rc1.txt",
      ),
      "utf8",
    ),
  );

  it("reads a list file in index order", () => {
    expect(rc.version).toBe("prod-v1-rc1");
    expect(rc.words.length).toBeGreaterThanOrEqual(1000);
    expect(rc.index.get(rc.words[5]!)).toBe(5);
    expect(wordlistFromText("t", "aim\r\nbat\n").words).toEqual(["aim", "bat"]);
  });

  it("issues the kit's codes from that list and reads them back with it", () => {
    const kit = planKit(16, 2, 3, rc);
    const codes = kit.flatMap((s) => s.codes);
    for (const c of codes) {
      for (const w of c.words) expect(rc.index.has(w)).toBe(true);
      expect(parseListedCode(c.canonical, "", rc).ok).toBe(true);
    }
    expect(parseStations(stationsCsv(kit), rc)).toEqual(kit);
  });
});
