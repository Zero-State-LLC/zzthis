// Where a code may sit in a line: between two markers, after an opening
// marker whose partner was lost, before a closing one, or (no markers at all)
// any three word-length pieces in a row.
import type { Box, OcrWord, Piece } from "./ocrText.ts";

export type SpanKind = "bracketed" | "open" | "close" | "bare";

export interface Span {
  readonly kind: SpanKind;
  // a two-letter marker (zz, 22, z2) rather than a lone z
  readonly strongMarker: boolean;
  // the pieces between the markers; null where a blot hides a word
  readonly letters: readonly (string | null)[];
  readonly raw: string;
  // the lowest OCR confidence among the pieces, 0 to 100
  readonly conf: number;
  readonly box: Box | null;
  readonly line: string;
  // indexes of the OCR words the span covers
  readonly words: readonly number[];
}

// a span reaches at most this many pieces past a lone marker
const REACH = 4;
// at most this many pieces between two markers
const MAX_INNER = 6;

export function unionBox(boxes: readonly Box[]): Box | null {
  if (!boxes.length) return null;
  return [
    Math.min(...boxes.map((b) => b[0])),
    Math.min(...boxes.map((b) => b[1])),
    Math.max(...boxes.map((b) => b[2])),
    Math.max(...boxes.map((b) => b[3])),
  ];
}

function strong(p: Piece): boolean {
  return p.marker && p.raw.replace(/[^a-z0-9]/gi, "").length >= 2;
}

function makeSpan(
  pieces: readonly Piece[],
  words: readonly OcrWord[],
  line: string,
  from: number,
  to: number,
  kind: SpanKind,
): Span | null {
  const inner = pieces.slice(from, to).filter((p) => !p.marker);
  if (!inner.length) return null;
  const withMarkers = pieces.slice(
    kind === "close" || kind === "bracketed" ? Math.max(0, from - 1) : from,
    kind === "open" || kind === "bracketed" ? to + 1 : to,
  );
  const wordIds = [...new Set(withMarkers.map((p) => p.word))];
  return {
    kind,
    strongMarker: withMarkers.some(strong),
    letters: inner.map((p) => p.l),
    raw: withMarkers.map((p) => p.raw).join(" "),
    conf: Math.min(...inner.map((p) => words[p.word]!.conf)),
    box: unionBox(wordIds.map((i) => words[i]!.box)),
    line,
    words: wordIds,
  };
}

export function spansOfLine(
  pieces: readonly Piece[],
  words: readonly OcrWord[],
  line: string,
): Span[] {
  const spans: Span[] = [];
  const add = (from: number, to: number, kind: SpanKind) => {
    const s = makeSpan(pieces, words, line, from, to, kind);
    if (s) spans.push(s);
  };
  const markers = pieces.flatMap((p, i) => (p.marker ? [i] : []));
  const paired = new Set<number>();
  markers.forEach((i, m) => {
    const j = markers[m + 1];
    if (j !== undefined && j - i - 1 >= 1 && j - i - 1 <= MAX_INNER) {
      add(i + 1, j, "bracketed");
      paired.add(i).add(j);
    }
  });
  markers.forEach((i, m) => {
    if (paired.has(i)) return;
    const next = markers[m + 1] ?? pieces.length;
    const prev = markers[m - 1] ?? -1;
    add(i + 1, Math.min(next, i + 1 + REACH), "open");
    add(Math.max(prev + 1, i - REACH), i, "close");
  });
  if (!markers.length) {
    for (let i = 0; i + 3 <= pieces.length; i += 1) {
      if (pieces.slice(i, i + 3).every((p) => (p.l?.length ?? 0) >= 3))
        add(i, i + 3, "bare");
    }
  }
  return spans;
}
