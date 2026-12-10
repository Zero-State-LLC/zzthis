// Decoding a span: every way to read its pieces as three words, each word
// snapped to near list words, and only triples that pass the check word and
// the issuer rule kept. The best triple and the margin to the next decide
// the band.
import { checkIndex } from "@zzthis/zz-core/checkword";
import { issuable } from "@zzthis/zz-core/issuer";
import type { Wordlist } from "@zzthis/zz-core/wordlist";
import type { ListedCode } from "./codes.ts";
import type { Matcher } from "./ocrDistance.ts";
import type { SpanKind } from "./spans.ts";

type Slots = readonly [string | null, string | null, string | null];

export interface Grouping {
  readonly slots: Slots;
  readonly penalty: number;
}

export interface Hypothesis {
  readonly idx: readonly [number, number, number];
  readonly total: number;
  // which slot was rebuilt from the check word, or -1
  readonly erased: number;
}

const ERASE_COST = 1.6; // a word the engine could not read at all
const REGROUP_COST = 0.35; // a word split in two, or two words run together
// Where a missing word most likely sits: after the words read when only the
// opening zz was seen, before them when only the closing zz was seen.
const ERASE_PRIOR: Partial<
  Record<SpanKind, readonly [number, number, number]>
> = {
  open: [0.9, 0.6, 0],
  close: [0, 0.6, 0.9],
};

function regroupedFour(L: readonly string[], kind: SpanKind): Grouping[] {
  const out: Grouping[] = [];
  for (let drop = 0; drop < 4; drop += 1) {
    const rest = L.filter((_, i) => i !== drop) as [string, string, string];
    // with only one marker seen, the span reaches into the text beside the
    // code, so dropping that outer piece is cheap
    const outer =
      (kind === "close" && drop === 0) || (kind === "open" && drop === 3);
    out.push({
      slots: rest,
      penalty: outer ? 0.1 : 0.4 + Math.min(1, L[drop]!.length * 0.34),
    });
  }
  return out;
}

function regrouped(L: readonly string[], kind: SpanKind): Grouping[] {
  const k = L.length;
  const out: Grouping[] = [];
  for (let a = 1; a < k - 1; a += 1) {
    for (let b = a + 1; b < k; b += 1) {
      const slots: Slots = [
        L.slice(0, a).join(""),
        L.slice(a, b).join(""),
        L.slice(b).join(""),
      ];
      out.push({ slots, penalty: REGROUP_COST * (k - 3) });
    }
  }
  return k === 4 ? [...out, ...regroupedFour(L, kind)] : out;
}

function fromTwo(
  L: readonly [string, string],
  placeholder: boolean,
  kind: SpanKind,
): Grouping[] {
  const out: Grouping[] = [];
  L.forEach((s, p) => {
    for (let cut = 3; cut <= s.length - 3; cut += 1) {
      const parts = [s.slice(0, cut), s.slice(cut)] as const;
      out.push({
        slots: p === 0 ? [...parts, L[1]] : [L[0], ...parts],
        penalty: REGROUP_COST,
      });
    }
  });
  if (!placeholder) {
    const prior = ERASE_PRIOR[kind] ?? [0, 0, 0];
    out.push({ slots: [L[0], L[1], null], penalty: prior[2] });
    out.push({ slots: [L[0], null, L[1]], penalty: prior[1] });
    out.push({ slots: [null, L[0], L[1]], penalty: prior[0] });
  }
  return out;
}

function fromOne(s: string): Grouping[] {
  const out: Grouping[] = [];
  for (let a = 3; a <= s.length - 6; a += 1) {
    for (let b = a + 3; b <= s.length - 3; b += 1) {
      out.push({
        slots: [s.slice(0, a), s.slice(a, b), s.slice(b)],
        penalty: 2 * REGROUP_COST,
      });
    }
  }
  return out;
}

// The missing marker may be stuck to the word as junk letters (sr, vy): try
// trimming one or two letters at that end.
function trimmed(groups: readonly Grouping[], kind: SpanKind): Grouping[] {
  const end = kind === "close" ? 0 : kind === "open" ? 2 : -1;
  if (end === -1) return [];
  return groups.flatMap((g) => {
    const s = g.slots[end];
    if (s === null || s.length < 5) return [];
    return [1, 2].map((cut) => {
      const slots = [...g.slots] as [
        string | null,
        string | null,
        string | null,
      ];
      slots[end] = end === 0 ? s.slice(cut) : s.slice(0, -cut);
      return { slots, penalty: g.penalty + 0.2 + 0.15 * cut };
    });
  });
}

// Ways to read the inner pieces as three words; null marks a missing word.
export function groupings(
  all: readonly (string | null)[],
  kind: SpanKind = "bracketed",
): Grouping[] {
  const out: Grouping[] = [];
  if (all.length === 3) out.push({ slots: all as Slots, penalty: 0 });
  const L = all.filter((s): s is string => s !== null);
  if (L.length === 3 && all.length !== 3)
    out.push({ slots: L as unknown as Slots, penalty: 0.3 });
  if (L.length >= 4 && L.length <= 6) out.push(...regrouped(L, kind));
  if (L.length === 2)
    out.push(...fromTwo(L as [string, string], all.length !== 2, kind));
  if (L.length === 1) out.push(...fromOne(L[0]!));
  return [...out, ...trimmed(out, kind)].filter((g) =>
    g.slots.every((s) => s === null || s.length >= 2),
  );
}

// The third index from any two, through check = (a + 2b) mod n (n prime).
function complete(
  x: number,
  y: number,
  i: number,
  j: number,
  n: number,
): [number, number] {
  if (x === 0 && y === 1) return [i, j];
  if (x === 0) return [i, (((((j - i) % n) + n) % n) * ((n + 1) / 2)) % n];
  return [(((j - 2 * i) % n) + n) % n, i];
}

export function hypothesesFor(
  slots: Slots,
  matcher: Matcher,
  list: Wordlist,
): Hypothesis[] {
  const n = list.words.length;
  const nulls = slots.filter((s) => s === null).length;
  if (nulls > 1) return [];
  const erased = slots.indexOf(null);
  const costOf = (slot: number, i: number) => {
    const s = slots[slot];
    return s === null || s === undefined ? ERASE_COST : matcher.cost(s, i);
  };
  const pairs = (
    [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const
  ).filter((p) => !(p as readonly number[]).includes(erased));
  const out: Hypothesis[] = [];
  for (const [x, y] of pairs) {
    for (const [i] of matcher.candidates(slots[x]!).top) {
      for (const [j] of matcher.candidates(slots[y]!).top) {
        const [a, b] = complete(x, y, i, j, n);
        if (!issuable(a, b, n)) continue;
        const idx = [a, b, checkIndex(a, b, n)] as const;
        out.push({
          idx,
          total: costOf(0, a) + costOf(1, b) + costOf(2, idx[2]),
          erased,
        });
      }
    }
  }
  return out;
}

export interface Decoded {
  readonly best: Hypothesis | null;
  readonly second: Hypothesis | null;
}

export function decodeSpan(
  letters: readonly (string | null)[],
  kind: SpanKind,
  matcher: Matcher,
  list: Wordlist,
): Decoded {
  const seen = new Map<string, Hypothesis>();
  for (const g of groupings(letters, kind)) {
    for (const h of hypothesesFor(g.slots, matcher, list)) {
      const key = h.idx.join(",");
      const total = h.total + g.penalty;
      const prev = seen.get(key);
      if (!prev || total < prev.total) seen.set(key, { ...h, total });
    }
  }
  const ranked = [...seen.values()].sort((a, b) => a.total - b.total);
  return { best: ranked[0] ?? null, second: ranked[1] ?? null };
}

export interface ListMatch {
  readonly code: ListedCode;
  readonly cost: number;
  readonly erased: number;
}

// Cost of the span read as each packing-list code, best first.
export function matchExpected(
  letters: readonly (string | null)[],
  kind: SpanKind,
  matcher: Matcher,
  expected: readonly ListedCode[],
): ListMatch[] {
  const best = new Map<string, ListMatch>();
  for (const g of groupings(letters, kind)) {
    const erased = g.slots.indexOf(null);
    for (const code of expected) {
      let cost = g.penalty;
      g.slots.forEach((s, k) => {
        cost += s === null ? ERASE_COST : matcher.cost(s, code.indexes[k]!);
      });
      const prev = best.get(code.canonical);
      if (!prev || cost < prev.cost)
        best.set(code.canonical, { code, cost, erased });
    }
  }
  return [...best.values()].sort((a, b) => a.cost - b.cost);
}
