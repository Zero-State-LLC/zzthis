// Tesseract's TSV output (GetTSVText, or the CLI's `tsv` config) to OCR
// words. Only level-5 rows are words. Boxes are mapped by an offset and a
// scale, so words read on a crop land on the photo.
import type { OcrWord } from "./ocrText.ts";

export function parseTSV(
  tsv: string,
  offset: readonly [number, number] = [0, 0],
  scale = 1,
  linePrefix = "",
): OcrWord[] {
  const out: OcrWord[] = [];
  for (const row of tsv.split("\n")) {
    const c = row.split("\t");
    if (c[0] !== "5" || c.length < 12) continue;
    const text = c.slice(11).join(" ").trim();
    if (!text) continue;
    const [x, y, w, h] = [6, 7, 8, 9].map((k) => Number(c[k])) as [
      number,
      number,
      number,
      number,
    ];
    out.push({
      text,
      conf: Number(c[10]),
      box: [
        offset[0] + x * scale,
        offset[1] + y * scale,
        offset[0] + (x + w) * scale,
        offset[1] + (y + h) * scale,
      ],
      line: `${linePrefix}${c[2]}.${c[3]}.${c[4]}`,
    });
  }
  return out;
}
