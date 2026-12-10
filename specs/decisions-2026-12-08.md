# Decision records, 2026-12-08: the production wordlist before the freeze

Status: all three are **PROPOSED**. The owner of each yes is named in its
heading. Until a record is accepted, the current spec text stands:
D-2026-10-13-07 is the accepted build, and production still accepts only
`prod-v1`, which does not exist yet.

Evidence: the release candidate `prod-v1-rc1` and its yield report in
`packages/zz-core/wordlists/candidates/`, and the list comparison in ticket 015
(`issues/done/015-wordlist-rc.md`). Review: ticket 016.

Format follows [decisions-2026-10-10.md](decisions-2026-10-10.md): question,
evidence, alternatives and recommendation, consequences, revisit.

## D-2026-12-08-01 Radio words leave the production list (PROPOSED: Danny)

- **Question.** The Army path reads codes aloud over radio nets. Should words
  that already mean something on a net be kept out of the list?
- **Evidence.** `proto-v0` holds `mayday`, `verify`, `contact` and `grid`, each
  a procedure, emergency or report word on a military net. The EFF source also
  holds `affirm`, `negative`, `relay`, `routine`, `delta`, `echo`, `golf` and
  `sierra`, which the edit-distance filter happened to drop.
- **Alternatives and recommendation.**
  - (a) Put them in the private blocklist. Rejected: the blocklist is for
    offensive words and stays secret; this rule should be public and
    reviewable.
  - (b) Leave them in. Rejected: a code that says "mayday" or "verify" on a
    net invites a wrong action.
  - (c) Extend filter 3 with a public list: ACP 125 procedure words,
    precedence and emergency words, report words (`contact`, `grid`), the
    NATO phonetic alphabet, and `niner`. **Recommended.** The list is
    `RADIO_WORDS` in `packages/zz-core/scripts/prod-v1-rc.ts`.
- **Consequences.** On the candidate, filter 3 removes 26 words instead of 2
  (with every cardinal number word, which D-2026-10-13-07 already drops), and
  N goes from 2,663 to 2,659 after the other filters.
- **Revisit when.** A radio listening test on a candidate shows other words
  misheard.

## D-2026-12-08-02 Release candidates for review and the field bench (PROPOSED: Prabu)

- **Question.** Reviewers and the field bench need the list before it is
  frozen. How does a candidate exist without becoming a release list?
- **Recommendation.** Candidates are named `prod-v1-rcN` and live in
  `packages/zz-core/wordlists/candidates/`, which the bundled-lists module does
  not read, so no Worker, web client or app carries them. They never appear on
  a release allowlist (FR-025, PENDING P-4: a test list never does). The bench
  and the field kit may issue demo codes from a candidate (`--wordlist`). The
  frozen list is a fresh `prod-v1` build from the accepted inputs, not a renamed
  candidate file.
- **Consequences.** Field photos taken with a candidate's codes score that
  candidate. Words that `prod-v1` drops relative to the candidate stop
  verifying in the bench, which is fine for demo codes.

## D-2026-12-08-03 When `prod-v1` freezes (PROPOSED: Danny)

- **Question.** D-2026-10-13-07 freezes `prod-v1` on Danny's risk acceptance
  because no R-B6 corpus exists. The field handwriting bench (ticket 007, kit
  in ticket 010) can now produce one. Wait for it?
- **Evidence.** The check word already catches every single wrong word, and the
  batch reader showed no wrong code as read on 300 synthetic codes, so a weak
  list costs taps and rewrites, not wrong items. But the list can never change
  after the first production mint (spec 003, point of no return), and nothing
  mints in production before a deploy yes.
- **Alternatives and recommendation.**
  - (a) Freeze as soon as Michael approves the letter groups, on risk
    acceptance (the current plan). Right if a production mint is needed first.
  - (b) Freeze after the field bench scores a candidate, or on a date Danny
    sets, whichever comes first. **Recommended.** The freeze record cites the
    field results when they exist and the D-2026-10-10-04 risk acceptance when
    they do not.
- **Consequences.** RM-020 can be built and reviewed now; only the freeze
  waits. The Army demo does not depend on the freeze: it uses demo codes.
- **Revisit when.** A production mint is scheduled before the field bench.
