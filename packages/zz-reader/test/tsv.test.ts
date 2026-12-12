import { describe, expect, it } from "vitest";
import { parseTSV } from "../src/tsv.ts";

const TSV = [
  "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext",
  "4\t1\t1\t1\t1\t0\t10\t20\t300\t40\t-1\t",
  "5\t1\t1\t1\t1\t1\t10\t20\t120\t40\t91.5\tzz-copper",
  "5\t1\t1\t1\t1\t2\t140\t20\t80\t40\t88\t   ",
  "5\t1\t2\t1\t3\t1\t5\t90\t50\t20\t40\tcedar",
  "5\t1\t2",
  "",
].join("\n");

describe("parseTSV", () => {
  it("keeps word rows with text and keys each line", () => {
    expect(parseTSV(TSV)).toEqual([
      { text: "zz-copper", conf: 91.5, box: [10, 20, 130, 60], line: "1.1.1" },
      { text: "cedar", conf: 40, box: [5, 90, 55, 110], line: "2.1.3" },
    ]);
  });
  it("maps a crop's boxes back onto the photo", () => {
    expect(parseTSV(TSV, [100, 200], 0.5, "T1.")[1]).toEqual({
      text: "cedar",
      conf: 40,
      box: [102.5, 245, 127.5, 255],
      line: "T1.2.1.3",
    });
  });
});
