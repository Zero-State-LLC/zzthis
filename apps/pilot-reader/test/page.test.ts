// Checks the built page (npm test builds it first).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseListedCode } from "@zzthis/zz-reader/codes";

const page = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../dist/index.html"),
  "utf8",
);

describe("built page", () => {
  it("is one document with its title and search description", () => {
    expect(page.startsWith("<!doctype html>")).toBe(true);
    expect(page).toContain("<title>zz pallet reader</title>");
    expect(page).toContain('name="claude:search"');
  });
  it("loads nothing from the network but the pinned engine, model and fonts", () => {
    const hosts = new Set(
      [...page.matchAll(/https?:\/\/[^\s"'`)<]+/g)].map((m) => m[0]),
    );
    const allowed = [
      "https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2/",
      "https://cdn.jsdelivr.net/npm/@tess-data/eng@0.1.3/traineddata.js",
      "https://fonts.googleapis.com",
      "https://fonts.gstatic.com",
    ];
    for (const url of hosts)
      expect(allowed.some((a) => url.startsWith(a))).toBe(true);
    expect(page).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  });
  it("carries the sample photos and packing lists, every code valid", () => {
    const json =
      /<script type="application\/json" id="samples-data">([\s\S]*?)<\/script>/.exec(
        page,
      )?.[1] ?? "[]";
    const samples = JSON.parse(json) as {
      title: string;
      photos: string[];
      list: { code: string }[];
    }[];
    expect(samples.map((s) => s.title)).toEqual([
      "Printed labels",
      "Stenciled cartons",
      "Marker-style lettering",
      "Far shot, poor light",
      "Pallet sweep, three photos",
    ]);
    expect(samples.at(-1)?.photos).toHaveLength(3);
    for (const s of samples) {
      expect(s.photos.length).toBeGreaterThan(0);
      for (const p of s.photos)
        expect(p.startsWith("data:image/jpeg;base64,")).toBe(true);
      for (const e of s.list) expect(parseListedCode(e.code).ok).toBe(true);
    }
  });
});
