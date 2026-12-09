// OCR-weighted edit distance from what the engine read to a list word.
// zz-core's levenshtein counts every edit as 1 because people type; an OCR
// engine confuses shapes, so lookalike letters cost less and the usual
// two-for-one confusions (rn for m, cl for d, vv for w) are allowed.
import type { Wordlist } from "@zzthis/zz-core/wordlist";

const PAIRS: readonly (readonly [string, string, number])[] = [
  ["i", "l", 0.3],
  ["i", "j", 0.5],
  ["l", "t", 0.6],
  ["i", "t", 0.6],
  ["f", "t", 0.5],
  ["c", "e", 0.5],
  ["c", "o", 0.5],
  ["o", "a", 0.6],
  ["a", "e", 0.6],
  ["e", "o", 0.6],
  ["n", "h", 0.6],
  ["n", "u", 0.6],
  ["u", "v", 0.6],
  ["v", "y", 0.6],
  ["h", "b", 0.6],
  ["b", "o", 0.7],
  ["g", "q", 0.5],
  ["g", "y", 0.6],
  ["q", "a", 0.6],
  ["r", "n", 0.7],
  ["s", "z", 0.6],
  ["i", "r", 0.7],
  ["k", "x", 0.7],
  ["m", "n", 0.6],
  ["d", "a", 0.7],
  ["p", "b", 0.7],
  ["d", "b", 0.7],
  ["w", "v", 0.6],
  ["c", "g", 0.7],
  ["o", "d", 0.7],
  ["o", "u", 0.7],
  ["s", "e", 0.7],
  ["f", "l", 0.7],
  ["k", "h", 0.7],
  ["y", "j", 0.7],
];
const PAIR_COST = new Map<string, number>(
  PAIRS.flatMap(([a, b, c]) => [
    [a + b, c],
    [b + a, c],
  ]),
);

// two letters as read -> the one letter they stand for
const SPLIT = new Map<string, string>([
  ["rn", "m"],
  ["cl", "d"],
  ["vv", "w"],
  ["ii", "u"],
  ["li", "h"],
  ["ri", "n"],
  ["in", "m"],
  ["nn", "m"],
  ["iu", "m"],
  ["lc", "k"],
  ["ln", "h"],
  ["tl", "d"],
]);
const SPLIT_COST = 0.45;
// thin letters are the ones a blurred photo loses
const THIN = new Set(["i", "l", "t", "f", "j", "r"]);

function subCost(o: string, t: string): number {
  return o === t ? 0 : (PAIR_COST.get(o + t) ?? 1);
}

function lostCost(t: string): number {
  return THIN.has(t) ? 0.8 : 1;
}

// Cheaper moves than plain insert, delete and substitute: a split letter
// either way, or two neighbours read in swapped order.
function shortcut(
  obs: string,
  word: string,
  i: number,
  j: number,
  d: Float32Array,
  W: number,
): number {
  const o = obs.charAt(i - 1);
  const t = word.charAt(j - 1);
  let best = Infinity;
  if (i >= 2 && SPLIT.get(obs.charAt(i - 2) + o) === t)
    best = d[(i - 2) * W + j - 1]! + SPLIT_COST;
  if (j >= 2 && SPLIT.get(word.charAt(j - 2) + t) === o)
    best = Math.min(best, d[(i - 1) * W + j - 2]! + SPLIT_COST);
  if (i >= 2 && j >= 2 && o === word.charAt(j - 2) && obs.charAt(i - 2) === t) {
    best = Math.min(best, d[(i - 2) * W + j - 2]! + 1);
  }
  return best;
}

export function ocrDistance(obs: string, word: string): number {
  const n = obs.length;
  const m = word.length;
  const W = m + 1;
  const d = new Float32Array((n + 1) * W);
  for (let j = 1; j <= m; j += 1)
    d[j] = d[j - 1]! + lostCost(word.charAt(j - 1));
  for (let i = 1; i <= n; i += 1) {
    d[i * W] = d[(i - 1) * W]! + 1;
    for (let j = 1; j <= m; j += 1) {
      const t = word.charAt(j - 1);
      d[i * W + j] = Math.min(
        d[(i - 1) * W + j - 1]! + subCost(obs.charAt(i - 1), t),
        d[(i - 1) * W + j]! + 1, // an extra letter in the read
        d[i * W + j - 1]! + lostCost(t),
        shortcut(obs, word, i, j, d, W),
      );
    }
  }
  return d[n * W + m]!;
}

export interface Candidates {
  // the closest list words, as [index, cost], best first
  readonly top: readonly (readonly [number, number])[];
  readonly cost: ReadonlyMap<number, number>;
}

export interface Matcher {
  candidates(obs: string): Candidates;
  cost(obs: string, index: number): number;
}

export const TOP_K = 10;

export function makeMatcher(list: Wordlist, cacheLimit = 5000): Matcher {
  const cache = new Map<string, Candidates>();
  const byLength = new Map<number, number[]>();
  list.words.forEach((w, i) => {
    const bucket = byLength.get(w.length) ?? [];
    bucket.push(i);
    byLength.set(w.length, bucket);
  });
  function candidates(obs: string): Candidates {
    const hit = cache.get(obs);
    if (hit) return hit;
    const exact = list.index.get(obs);
    const scored: [number, number][] = [];
    for (
      let len = Math.max(3, obs.length - 3);
      len <= obs.length + 3;
      len += 1
    ) {
      for (const i of byLength.get(len) ?? []) {
        scored.push([i, i === exact ? 0 : ocrDistance(obs, list.words[i]!)]);
      }
    }
    scored.sort((a, b) => a[1] - b[1]);
    const made: Candidates = {
      top: scored.slice(0, TOP_K),
      cost: new Map(scored),
    };
    cache.set(obs, made);
    if (cache.size > cacheLimit) cache.delete(cache.keys().next().value!);
    return made;
  }
  return {
    candidates,
    cost: (obs, i) =>
      candidates(obs).cost.get(i) ?? ocrDistance(obs, list.words[i]!),
  };
}
