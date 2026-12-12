// Build the pilot into one HTML file: the page template, the bundled script,
// and the sample photos as data URIs. Usage: node build.ts
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

const result = await build({
  entryPoints: [join(here, "src/main.ts")],
  bundle: true,
  tsconfig: join(here, "tsconfig.json"),
  format: "iife",
  target: "es2022",
  charset: "utf8",
  legalComments: "none",
  write: false,
});
const js = result.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script");

interface SampleFile {
  photos: string[];
}
const samplesDir = join(here, "samples");
const samples = (
  JSON.parse(
    readFileSync(join(samplesDir, "samples.json"), "utf8"),
  ) as SampleFile[]
).map((s) => ({
  ...s,
  photos: s.photos.map(
    (p) =>
      `data:image/jpeg;base64,${readFileSync(join(samplesDir, p)).toString("base64")}`,
  ),
}));

const page = readFileSync(join(here, "src/page.html"), "utf8")
  .replace("<!--SAMPLES-->", () =>
    JSON.stringify(samples).replace(/</g, "\\u003c"),
  )
  .replace("<!--APP-->", () => `<script>\n${js}</script>`);

mkdirSync(join(here, "dist"), { recursive: true });
writeFileSync(join(here, "dist/index.html"), page);
console.log(`wrote dist/index.html (${Math.round(page.length / 1024)} KB)`);
