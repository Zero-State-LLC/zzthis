# 015: Wordlist release candidate for review and the field bench

Type: AFK
PRD: none; spec 003 "Production list build" (D-2026-10-13-07), issue #133 (RM-020)
Blocked by: none
Stories: competition readiness story 1 (the field kit issues codes from it)

## What

Build `prod-v1-rc1`: the accepted `prod-v1` build with what is decided so far,
plus the proposals in `specs/decisions-2026-12-08.md`, so Michael, Prabu and
Danny review real numbers and the field bench tests the list that will be
frozen. Never minted from, never bundled.

- The pipeline takes a config; `proto-v0` rebuilds byte for byte.
- Filter 3: every English cardinal number word (accepted) and the radio words
  (D-2026-12-08-01, proposed).
- Filter 4: shape keys from a draft table, `confusable-draft-1.json`, with the
  accepted splits (rn, cl, vv). Not `confusable-v1`: the groups are Michael's.
  The report prices each group on its own.
- Filter 5: skipped and reported; the Double Metaphone package awaits review.
- Blocklist: not applied (it is private; the production build applies it).
- `--wordlist` on the field kit, the bench and the code issuer, and
  `bench/listcheck.ts` to compare lists.

## Done when

- [x] `node scripts/build-wordlist.ts prod-v1-rc1` writes the candidate and its yield report under `wordlists/candidates/`; a test rebuilds them byte for byte
- [x] `proto-v0` files unchanged; the bundled-lists module unchanged
- [x] The candidate holds no number word and no radio word, and N is prime and at least 1,000
- [x] The field kit plans and reads a kit on the candidate
- [x] Ticket 016 lists what each reviewer decides
- [x] CI green

## Notes

2026-12-08: results, from the yield report and `bench/listcheck.ts`:

| List | N | Words of 3 to 6 letters | 8-letter words | Average code, with zz and hyphens | Number or radio words | OCR-near pairs |
|---|---:|---:|---:|---:|---|---:|
| proto-v0 | 2,663 | 790 | 1,062 | 28.9 | grid mayday twelve verify contact fifteen nineteen thirteen thousand trillion | 5 |
| prod-v1-rc1 | 2,659 | 779 | 1,070 | 28.9 | none | 5 |

- Filter 3 removes 26 words (2 before). Filter 4 removes 94, but filter 6
  (edit distance at least 3) would have removed most of them anyway: N moves
  by 4 and 66 words differ from `proto-v0`.
- Price of each draft group alone at filter 4: splits 6, i l 4, c e 2, u v 0,
  n h 10, g q 0, f t 21, a o 40.
- OCR-near pairs: word pairs closer than the batch reader's accept margin
  (1.5) under its OCR lookalike costs. 5 in each list, different pairs (rc1:
  dose/clone, cleat/dealt, racism/raisin, stamina/staining,
  uncanny/uncaring). The equal-shape-key rule as decided barely moves this;
  edit distance at least 3 does most of the work for print. Handwriting needs
  the field bench.
- Field kit on the candidate:
  `node bench/fieldkit.ts plan --out kit --wordlist ../zz-core/wordlists/candidates/prod-v1-rc1.txt`,
  then `truth` and `run.ts` with the same `--wordlist`.
