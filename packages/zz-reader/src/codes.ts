// Codes on a packing list: parsed and checked with zz-core, and demo codes
// issued with zz-core's issuer from a seeded generator so lists repeat.
import { type CheckResult, verifyCheckWord } from "@zzthis/zz-core/checkword";
import { formatCode, parseCode } from "@zzthis/zz-core/grammar";
import { issueWordCode, type RandomUint32 } from "@zzthis/zz-core/issuer";
import {
  loadWordlist,
  makeWordlist,
  type Wordlist,
} from "@zzthis/zz-core/wordlist";

export const PROTO_V0: Wordlist = loadWordlist("proto-v0");

// A list from a file, one word per line in index order, such as a release
// candidate under zz-core's wordlists/candidates/ (never bundled).
export function wordlistFromText(version: string, text: string): Wordlist {
  return makeWordlist(version, text.trim().split(/\r?\n/));
}

type Triple = [number, number, number];

export interface ListedCode {
  readonly canonical: string;
  readonly words: readonly string[];
  readonly indexes: readonly [number, number, number];
  // the item, as the packing list names it
  readonly label: string;
}

// Why a line is not a code: not one at all, or zz-core's check refused it.
type CheckRefusal = Exclude<CheckResult["result"], "ok">;
export type ListedRefusal = "not-a-code" | CheckRefusal;

export type ListedParse =
  | { readonly ok: true; readonly code: ListedCode }
  | { readonly ok: false; readonly reason: ListedRefusal };

// "zz-copper-cedar-anchor-zz" or "copper cedar anchor", in any case.
export function parseListedCode(
  text: string,
  label = "",
  list: Wordlist = PROTO_V0,
): ListedParse {
  const t = text.trim();
  const marked = /^(zz[- ]|\(zz\))/i.test(t) ? t : `zz-${t}-zz`;
  const parsed = parseCode(marked);
  if (!parsed.ok || parsed.kind !== "plain") {
    return { ok: false, reason: "not-a-code" };
  }
  const check = verifyCheckWord(parsed.words, list);
  if (check.result !== "ok") return { ok: false, reason: check.result };
  // the check passed, so all three words are on the list
  const indexes = parsed.words.map((w) => list.index.get(w)) as Triple;
  return {
    ok: true,
    code: {
      canonical: formatCode(parsed.words),
      words: parsed.words,
      indexes,
      label,
    },
  };
}

// mulberry32, as zz-core's tests use
export function seeded(seed: number): RandomUint32 {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return (value ^ (value >>> 14)) >>> 0;
  };
}

// Distinct demo codes from zz-core's issuer.
export function issueDemoCodes(
  count: number,
  seed: number,
  labels: readonly string[] = [],
  list: Wordlist = PROTO_V0,
): ListedCode[] {
  const random = seeded(seed);
  const out = new Map<string, ListedCode>();
  while (out.size < count) {
    const issued = issueWordCode(list, random);
    const [a, b, c] = issued.indexes as Triple;
    const label = labels[out.size] ?? "";
    out.set(issued.canonical, {
      canonical: issued.canonical,
      words: issued.words,
      indexes: [a, b, c],
      label,
    });
  }
  return [...out.values()];
}
