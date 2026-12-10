# 016: Review the wordlist release candidate

Type: HITL (Michael, Prabu, Danny)
PRD: none; spec 003 "Production list build" (D-2026-10-13-07), issue #133
Blocked by: 015

## What

`prod-v1-rc1` and its yield report are in
`packages/zz-core/wordlists/candidates/`. Ticket 015's notes compare it with
`proto-v0`. Each reviewer decides one part; agents rebuild the candidate
(`rc2`, and so on) after each answer.

### Michael: the letter groups

- Edit `confusable-draft-1.json` and approve it as `confusable-v1.json`
  (D-2026-10-13-07). The draft groups are i l, c e, u v, n h, g q, f t and
  a o, from the batch reader's lowercase lookalike costs. The yield report
  prices each group on its own: a o costs 40 words, f t 21, the rest 10 or
  fewer.
- Uppercase and stencil forms: Army marking is mostly capitals. Should the
  groups also cover capital lookalikes such as O D Q? A group of three or more
  letters costs more words.
- Optional: the accepted rule only collides words whose shape keys are equal,
  and on this list it barely changes which pairs a reader could confuse. A
  stronger rule (a shape-weighted distance, like the batch reader's) would need
  a new decision.
- Length stays 3 to 8 letters and two data words for v1, unless the field
  bench shows long words are the main cause of misses.

### Prabu: list identity and the sound filter

- D-2026-12-08-02: candidates are named `prod-v1-rcN`, live in
  `wordlists/candidates/`, are never bundled and never on a release allowlist.
  Does that fit P-4 (D-2026-10-19-13)?
- Filter 5 needs a Double Metaphone package pinned exactly. Pick one (or ask
  for an in-repo implementation); Danny approves adding the dependency.

### Danny: radio words, the blocklist and the freeze

- D-2026-12-08-01: radio words leave the list through filter 3.
- RM-028: fill the private blocklist, with one pass over the candidate for
  words that read badly on a unit's crate. The candidate has words to look at;
  their names stay out of this repo.
- D-2026-12-08-03: freeze after the field bench scores a candidate, or on a
  date you set, whichever comes first.

## Done when

- [ ] Michael approves `confusable-v1.json`
- [ ] Prabu answers D-2026-12-08-02 and picks the Double Metaphone package
- [ ] Danny answers D-2026-12-08-01 and D-2026-12-08-03, and the blocklist is supplied
- [ ] An AFK ticket follows to build `prod-v1` (RM-020) from the accepted inputs

## Notes
