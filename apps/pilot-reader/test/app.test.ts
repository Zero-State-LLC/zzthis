// @vitest-environment happy-dom
// The page's wiring in a DOM, with a stand-in reader, photo and clipboard:
// the sample list, one photo read, the tally, the rows and the CSV.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { issueDemoCodes, type ListedCode } from "@zzthis/zz-reader/codes";
import { startApp, type Browser, type Sample } from "../src/app.ts";

const here = dirname(fileURLToPath(import.meta.url));
const markup = readFileSync(join(here, "../src/page.html"), "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(markup)?.[1] ?? "";

// Three codes on the list; the photo shows two of them and one more.
const codes = issueDemoCodes(4, 7, ["WATER", "RATIONS", "BATTERY", "TARP"]);
const listed = codes.slice(0, 3);
const onPhoto = [codes[0], codes[1], codes[3]] as ListedCode[];
const sample: Sample = {
  id: "test",
  title: "Test shelf",
  photo: "data:,",
  list: listed.map((c) => ({ code: c.canonical, item: c.label })),
};

// Tesseract TSV: one line of words per code.
const tsv = onPhoto
  .flatMap((c, l) =>
    ["zz", ...c.words, "zz"].map(
      (t, i) =>
        `5\t1\t1\t1\t${l + 1}\t${i + 1}\t${40 + i * 70}\t${40 + l * 80}\t60\t24\t92\t${t}`,
    ),
  )
  .join("\n");

function standIn() {
  const seen = { copied: "", psm: [] as number[] };
  const browser: Browser = {
    engine: () => ({
      init: async () => undefined,
      mode: () => "worker",
      ocr: async (_g, _w, _h, psm) => {
        seen.psm.push(psm);
        return psm === 11 ? tsv : "";
      },
    }),
    photo: async () => ({
      g: new Uint8Array(400 * 300).fill(255),
      w: 400,
      h: 300,
      canvas: document.createElement("canvas"),
    }),
    copy: async (text) => {
      seen.copied = text;
    },
  };
  return { seen, browser };
}

const text = (id: string) => document.getElementById(id)?.textContent ?? "";
const tiles = () =>
  [...document.querySelectorAll("#tally > div")].map((t) => t.textContent);

async function until(ok: () => boolean): Promise<void> {
  for (let i = 0; i < 1500 && !ok(); i += 1)
    await new Promise((r) => setTimeout(r, 10));
  expect(ok()).toBe(true);
}

describe("pilot page wiring", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.replaceChildren();
    document.body.innerHTML = body.replace(/<script\b[\s\S]*?<\/script>/g, "");
  });

  it("opens on the first sample's packing list", () => {
    startApp(document, [sample], standIn().browser);
    expect(text("listTitle")).toBe("Sample: test shelf · 3 lines");
    expect(document.querySelectorAll("#rows > li")).toHaveLength(3);
    expect(tiles()).toEqual([
      "0found",
      "0need a tap",
      "3missing",
      "0not on list",
    ]);
    expect(document.querySelectorAll("#sheet > div")).toHaveLength(3);
    expect(text("samples")).toContain("Test shelf");
  });

  it("reads a sample photo, ticks the list and copies the CSV", async () => {
    const { seen, browser } = standIn();
    startApp(document, [sample], browser);
    document.querySelector<HTMLButtonElement>("#samples button")?.click();
    await until(() => text("passlog").startsWith("Done in"));
    expect(seen.psm[0]).toBe(11);
    expect(document.getElementById("engine")?.dataset.state).toBe("ready");
    expect(tiles()).toEqual([
      "2found",
      "0need a tap",
      "1missing",
      "1not on list",
    ]);
    expect(document.querySelectorAll("#thumbs button")).toHaveLength(1);

    document.getElementById("copyCsv")?.click();
    await until(() => seen.copied !== "");
    const lines = seen.copied.split("\n");
    expect(lines[0]).toBe("code,item,status,photo,ocr_saw,how");
    expect(lines.slice(1).map((l) => l.split(",").slice(0, 3))).toEqual([
      [`"${codes[0]?.canonical}"`, '"WATER"', '"found"'],
      [`"${codes[1]?.canonical}"`, '"RATIONS"', '"found"'],
      [`"${codes[2]?.canonical}"`, '"BATTERY"', '"missing"'],
      [`"${codes[3]?.canonical}"`, '""', '"unlisted"'],
    ]);
    expect(text("copyNote")).toBe("Copied.");
  }, 30_000);

  it("takes a typed list and names the lines it left out", () => {
    startApp(document, [sample], standIn().browser);
    const box = document.getElementById("listText") as HTMLTextAreaElement;
    box.value = `${codes[3]?.canonical} | TARP\nzz-not-a-real-code-zz`;
    box.dispatchEvent(new Event("input"));
    expect(text("listProblems")).not.toBe("");
    document.getElementById("applyList")?.click();
    expect(text("listTitle")).toBe("Packing list · 1 lines");
    expect(text("listProblems")).toMatch(/^Left out: /);
    expect(tiles()).toEqual([
      "0found",
      "0need a tap",
      "1missing",
      "0not on list",
    ]);
  });
});
