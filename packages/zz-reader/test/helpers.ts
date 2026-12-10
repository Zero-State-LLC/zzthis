import type { OcrWord } from "../src/ocrText.ts";

// One OCR line from space-separated text; each word gets its own box.
export function line(text: string, conf = 90, key = "1", y = 0): OcrWord[] {
  return text.split(" ").map((t, i) => ({
    text: t,
    conf,
    box: [i * 100, y, i * 100 + 90, y + 30],
    line: key,
  }));
}

// A seeded LCG for noise, so fuzz runs repeat exactly.
export function lcg(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const LOOK: Readonly<Record<string, string>> = {
  a: "o",
  e: "c",
  i: "l",
  l: "1",
  o: "0",
  s: "5",
  n: "h",
  m: "rn",
  u: "v",
  t: "f",
  g: "q",
  b: "h",
  d: "cl",
};

// Simulated OCR noise: lookalikes, lost letters, doubled letters.
export function noisy(word: string, rate: number, rnd: () => number): string {
  let out = "";
  for (const ch of word) {
    const r = rnd();
    if (r < rate * 0.5) out += LOOK[ch] ?? "x";
    else if (r < rate * 0.7) continue;
    else if (r < rate * 0.8) out += ch + ch;
    else out += ch;
  }
  return out;
}
