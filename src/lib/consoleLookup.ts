import {
  parseCode,
  type CodeKind,
  type CodeVariant,
  type ParseFailure,
} from "@zzthis/zz-core/grammar";
import { resolve, type ResolveResult } from "./resolver";

// A letter outside A-Z. Hangul, kana, Hebrew-script, and accented Latin count.
const NON_ASCII_LETTER = /(?![A-Za-z])\p{L}/u;

export function hasNonAsciiLetter(text: string): boolean {
  return NON_ASCII_LETTER.test(text);
}

export type CandidateRead =
  | { kind: "empty" }
  | { kind: "coming-later" }
  | { kind: "malformed"; reason: ParseFailure }
  | {
      kind: "parsed";
      codeKind: CodeKind;
      words: readonly string[];
      variant: CodeVariant;
      normalized: string;
    };

// Non-ASCII letters stay a non-error note, ahead of unsupported-script.
export function readCandidate(input: string): CandidateRead {
  if (hasNonAsciiLetter(input)) {
    return { kind: "coming-later" };
  }
  const parsed = parseCode(input);
  if (!parsed.ok) {
    if (parsed.reason === "empty") {
      return { kind: "empty" };
    }
    return { kind: "malformed", reason: parsed.reason };
  }
  return {
    kind: "parsed",
    codeKind: parsed.kind,
    words: parsed.words,
    variant: parsed.variant,
    normalized: parsed.canonical,
  };
}

export type LookupResult<T> = { kind: "coming-later" } | ResolveResult<T>;

export function lookupCode<T extends { code: string }>(
  input: string,
  codes: readonly T[],
): LookupResult<T> {
  if (hasNonAsciiLetter(input)) {
    return { kind: "coming-later" };
  }
  return resolve(input, codes);
}
