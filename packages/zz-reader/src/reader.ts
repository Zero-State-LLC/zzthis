// OCR words in, checked zz codes out. No image, network or resolver data.
//
// Bands use zz-core's names. Accept: read exactly, or a few letters fixed
// with no other code close. Clarify: probably right, a person taps to
// confirm; a word rebuilt from the check word is never more than Clarify.
// Abstain: looks like a code, could not be read.
import type { DecisionBand } from "@zzthis/zz-core/decisionBand";
import { formatCode } from "@zzthis/zz-core/grammar";
import type { Wordlist } from "@zzthis/zz-core/wordlist";
import { PROTO_V0, type ListedCode } from "./codes.ts";
import { decodeSpan, matchExpected, type Decoded } from "./decode.ts";
import { makeMatcher, type Matcher } from "./ocrDistance.ts";
import { piecesOfLine, type Box, type OcrWord } from "./ocrText.ts";
import { spansOfLine, type Span, type SpanKind } from "./spans.ts";

export const RULES = {
  acceptCost: 1.0, // weighted letter fixes allowed for an Accept
  acceptMargin: 1.5, // how much worse the next code must be
  clarifyCost: 3.2,
  clarifyMargin: 0.6,
  listAcceptCost: 2.6,
  listAcceptMargin: 2.0,
  listClarifyCost: 4.5,
  // Tesseract's word confidence is weak on long hyphenated codes, so a low
  // one only asks for a wider margin
  minConfidence: 35,
  lowConfidenceMargin: 3.0,
  wideAcceptCost: 1.6,
  wideAcceptMargin: 4.0,
  // an unreadable span gets a box only if it is as long as a code
  minAbstainLetters: 12,
};
export type Rules = typeof RULES;

export interface Detection {
  readonly band: DecisionBand;
  readonly reason: string;
  readonly canonical: string | null;
  readonly words: readonly string[];
  readonly edits: number;
  readonly margin: number;
  readonly kind: SpanKind;
  readonly raw: string;
  readonly conf: number;
  readonly box: Box | null;
  readonly line: string;
  // set when a packing list was given
  readonly onList?: boolean;
  readonly item?: string;
}

type Decision = Pick<
  Detection,
  "band" | "reason" | "canonical" | "words" | "edits" | "margin"
>;

const NONE = {
  canonical: null,
  words: [],
  edits: Infinity,
  margin: 0,
} as const;

function accepts(
  span: Span,
  edits: number,
  margin: number,
  rules: Rules,
): boolean {
  if (edits === 0) return margin >= rules.acceptMargin;
  if (span.kind === "bare") return false;
  const needed =
    span.conf >= rules.minConfidence
      ? rules.acceptMargin
      : rules.lowConfidenceMargin;
  return (
    (edits <= rules.acceptCost && margin >= needed) ||
    (edits <= rules.wideAcceptCost && margin >= rules.wideAcceptMargin)
  );
}

export function decide(
  span: Span,
  decoded: Decoded,
  list: Wordlist,
  rules: Rules,
): Decision {
  const { best, second } = decoded;
  if (!best) return { band: "abstain", reason: "no-word-code", ...NONE };
  const margin = second ? second.total - best.total : Infinity;
  const words = best.idx.map((i) => list.words[i]!);
  const base = {
    canonical: formatCode(words),
    words,
    edits: best.total,
    margin,
  };
  const near = best.total <= rules.clarifyCost && margin >= rules.clarifyMargin;
  if (best.erased !== -1) {
    return near
      ? { ...base, band: "clarify", reason: "rebuilt-one-word" }
      : { band: "abstain", reason: "too-little-read", ...NONE };
  }
  if (accepts(span, best.total, margin, rules)) {
    return {
      ...base,
      band: "accept",
      reason:
        span.kind === "bare"
          ? "exact-no-markers"
          : best.total === 0
            ? "exact"
            : "corrected",
    };
  }
  if (span.kind === "bare") {
    return best.total <= 1 && margin >= rules.acceptMargin
      ? { ...base, band: "clarify", reason: "no-markers" }
      : { band: "abstain", reason: "no-markers", ...NONE };
  }
  return near
    ? { ...base, band: "clarify", reason: "near-code" }
    : { band: "abstain", reason: "unclear", ...NONE };
}

function withList(
  d: Decision,
  span: Span,
  matcher: Matcher,
  expected: readonly ListedCode[],
  rules: Rules,
): Decision & Pick<Detection, "onList" | "item"> {
  if (d.band === "accept") {
    const on = expected.find((e) => e.canonical === d.canonical);
    return on
      ? { ...d, onList: true, item: on.label }
      : { ...d, onList: false, reason: `${d.reason}; not-on-list` };
  }
  const [top, next] = matchExpected(span.letters, span.kind, matcher, expected);
  if (!top) return d;
  const margin = next ? next.cost - top.cost : Infinity;
  const listed = {
    canonical: top.code.canonical,
    words: top.code.words,
    edits: top.cost,
    margin,
    onList: true,
    item: top.code.label,
  };
  const neededMargin =
    span.conf >= rules.minConfidence
      ? rules.listAcceptMargin
      : rules.lowConfidenceMargin;
  const strictCost = span.kind === "bare" ? 1.2 : rules.listAcceptCost;
  if (top.cost <= strictCost && margin >= neededMargin && top.erased === -1) {
    return { ...listed, band: "accept", reason: "matched-list" };
  }
  if (
    top.cost <= rules.listClarifyCost &&
    margin >= 1.0 &&
    span.kind !== "bare"
  ) {
    return {
      ...listed,
      band: "clarify",
      reason: top.erased === -1 ? "probably-on-list" : "rebuilt-from-list",
    };
  }
  return d;
}

export interface DecodeOptions {
  readonly list?: Wordlist;
  readonly matcher?: Matcher;
  readonly expected?: readonly ListedCode[];
  readonly rules?: Partial<Rules>;
}

function linesOf(words: readonly OcrWord[]): OcrWord[][] {
  const lines = new Map<string, OcrWord[]>();
  for (const w of words) lines.set(w.line, [...(lines.get(w.line) ?? []), w]);
  return [...lines.values()];
}

// Every candidate span: each line on its own, plus a code broken over two
// lines (opening marker at the end of one, closing marker in the next).
function allSpans(ocrWords: readonly OcrWord[]): Span[] {
  const lines = linesOf(ocrWords);
  const spans = lines.flatMap((words, li) =>
    spansOfLine(piecesOfLine(words), words, String(li)),
  );
  lines.slice(0, -1).forEach((first, li) => {
    const joined = [...first, ...lines[li + 1]!];
    for (const s of spansOfLine(piecesOfLine(joined), joined, `${li}+`)) {
      const crosses =
        s.words.some((i) => i < first.length) &&
        s.words.some((i) => i >= first.length);
      if (crosses && s.kind === "bracketed") spans.push(s);
    }
  });
  return spans;
}

export function decodeWords(
  ocrWords: readonly OcrWord[],
  options: DecodeOptions = {},
): Detection[] {
  const list = options.list ?? PROTO_V0;
  const rules = { ...RULES, ...options.rules };
  const matcher = options.matcher ?? makeMatcher(list);
  const expected = options.expected ?? [];
  const out: Detection[] = [];
  for (const span of allSpans(ocrWords)) {
    const decoded = decodeSpan(span.letters, span.kind, matcher, list);
    let d: Decision & Pick<Detection, "onList" | "item"> = decide(
      span,
      decoded,
      list,
      rules,
    );
    if (expected.length) d = withList(d, span, matcher, expected, rules);
    const length = span.letters.join("").length;
    if (
      d.band === "abstain" &&
      (span.kind === "bare" ||
        !span.strongMarker ||
        length < rules.minAbstainLetters)
    )
      continue;
    out.push({
      ...d,
      kind: span.kind,
      raw: span.raw,
      conf: span.conf,
      box: span.box,
      line: span.line,
    });
  }
  return dedupe(out);
}

export const BAND_RANK: Readonly<Record<DecisionBand, number>> = {
  accept: 3,
  clarify: 2,
  retry: 1,
  abstain: 0,
};

// Shared area over the smaller box, 0 when apart.
export function overlap(a: Box | null, b: Box | null): number {
  if (!a || !b) return 0;
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  const area = (x: Box) => (x[2] - x[0]) * (x[3] - x[1]);
  return (w * h) / Math.min(area(a), area(b));
}

// One detection per place on the photo, best band first, fewest fixes next.
export function dedupe<
  T extends Pick<Detection, "band" | "edits" | "box" | "canonical">,
>(dets: readonly T[]): T[] {
  const sorted = [...dets].sort(
    (x, y) => BAND_RANK[y.band] - BAND_RANK[x.band] || x.edits - y.edits || 0,
  );
  const kept: T[] = [];
  for (const d of sorted) {
    const samePlace = kept.some((k) => overlap(k.box, d.box) > 0.5);
    const sameCode =
      d.canonical !== null &&
      kept.some(
        (k) => k.canonical === d.canonical && overlap(k.box, d.box) > 0,
      );
    if (!samePlace && !sameCode) kept.push(d);
  }
  return kept;
}
