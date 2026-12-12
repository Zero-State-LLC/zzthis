import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CARDINAL_WORDS,
  RADIO_WORDS,
  rcConfig,
  RC_DIR,
  RC_VERSION,
  SHAPES_FILE,
} from "../scripts/prod-v1-rc.ts";
import {
  checkOutputList,
  largestPrimeAtMost,
  readSource,
  runPipeline,
  shapeKey,
  SOURCE_SHA256,
  type ShapeTable,
} from "../scripts/wordlist-pipeline.ts";
import { WORDLISTS } from "../src/generated/wordlists.ts";

// FR-019: the same source and settings give byte-identical output, so the
// committed proto-v0 files must equal a fresh run.
const listDir = join(import.meta.dirname, "..", "wordlists");
const read = (name: string) => readFileSync(join(listDir, name), "utf8");

describe("spec 003 pipeline", () => {
  const output = runPipeline(read("source/eff_large_wordlist.txt"));

  it("rebuilds the committed list and reports byte for byte", () => {
    expect(output.list).toBe(read("proto-v0.txt"));
    expect(output.reportJson).toBe(read("proto-v0.report.json"));
    expect(output.reportMarkdown).toBe(read("proto-v0.report.md"));
  });

  it("records the source pin, the skipped filters, and the blocklist", () => {
    expect(output.report.source.sha256).toBe(SOURCE_SHA256);
    expect(output.report.blocklist).toBe("not applied");
    const skipped = output.report.filters.filter(
      (row) => row.status === "skipped",
    );
    expect(skipped.map((row) => row.step)).toEqual([4, 5]);
  });

  it("removes the hyphenated words, five, and zero", () => {
    const early = output.report.removed_words
      .filter((row) => row.filter === 1 || row.filter === 3)
      .map((row) => row.word);
    expect(early).toEqual([
      "drop-down",
      "felt-tip",
      "t-shirt",
      "yo-yo",
      "five",
      "zero",
    ]);
  });

  it("states N and the code space", () => {
    expect(output.report.final_size).toBe(2663);
    expect(output.report.code_space).toBe(2663 * 2663);
  });

  it("fails when the source does not match the pin", () => {
    expect(() => runPipeline("11111\tabacus\n")).toThrow(/SHA-256/);
  });

  it("collapses words that differ only by case", () => {
    expect(readSource("11111\tAbacus\n11112\tabacus\n")).toEqual({
      lines: 2,
      words: ["abacus"],
    });
  });

  it("finds the largest prime at or below a count", () => {
    expect(largestPrimeAtMost(2668)).toBe(2663);
    expect(largestPrimeAtMost(7)).toBe(7);
  });

  it("fails an output list that breaks FR-016", () => {
    expect(() => checkOutputList(["copper", "run"])).toThrow(/FR-016/);
    expect(() => checkOutputList(["copper", "copper"])).toThrow(/repeats/);
  });
});

// The prod-v1 release candidate (D-2026-10-13-07 with a draft letter table):
// for review and the field bench only, never bundled or minted from.
describe("prod-v1 release candidate", () => {
  const shapes = JSON.parse(read(`${RC_DIR}/${SHAPES_FILE}`)) as ShapeTable;
  const output = runPipeline(
    read("source/eff_large_wordlist.txt"),
    rcConfig(shapes),
  );

  it("rebuilds the committed candidate byte for byte", () => {
    expect(output.list).toBe(read(`${RC_DIR}/${RC_VERSION}.txt`));
    expect(output.reportJson).toBe(read(`${RC_DIR}/${RC_VERSION}.report.json`));
    expect(output.reportMarkdown).toBe(
      read(`${RC_DIR}/${RC_VERSION}.report.md`),
    );
  });

  it("holds no number word and no radio word", () => {
    const words = new Set(output.words);
    for (const w of [...CARDINAL_WORDS, ...RADIO_WORDS])
      expect(words.has(w)).toBe(false);
    expect(output.report.final_size).toBeGreaterThanOrEqual(1000);
  });

  it("runs the letter-shape filter, keeping the earlier word", () => {
    const row = output.report.filters[3];
    expect(row?.status).toBe("run");
    const shaped = output.report.removed_words.filter((r) => r.filter === 4);
    expect(shaped.length).toBe(row?.removed);
    for (const r of shaped) {
      const kept = r.collided_with ?? "";
      expect(shapeKey(kept, shapes)).toBe(shapeKey(r.word, shapes));
      expect(
        kept.length < r.word.length ||
          (kept.length === r.word.length && kept < r.word),
      ).toBe(true);
    }
    expect(output.report.shapes?.costs[0]?.letters).toBe("splits only");
  });

  it("is not in the bundled lists", () => {
    expect(Object.keys(WORDLISTS)).not.toContain(RC_VERSION);
  });
});

describe("shapeKey", () => {
  const table: ShapeTable = {
    version: "test",
    status: "test",
    splits: { rn: "m", cl: "d", vv: "w" },
    groups: [
      ["a", "o"],
      ["i", "l"],
    ],
  };

  it("reads two-letter shapes as one letter, then maps letter groups", () => {
    expect(shapeKey("corn", table)).toBe("cam");
    expect(shapeKey("clam", table)).toBe("dam");
    expect(shapeKey("vvoo", table)).toBe("waa");
    expect(shapeKey("lid", table)).toBe("iid");
    expect(shapeKey("xyz", table)).toBe("xyz");
  });
});
