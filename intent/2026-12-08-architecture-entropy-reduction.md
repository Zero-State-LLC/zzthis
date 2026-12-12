# Intent: architecture entropy reduction

Author: Claude (agent session for the requesting maintainer)
Date: 2026-12-08
Status: accepted (go-ahead given in the agent session; confirm on the PR)
Accepted: 2026-12-08, by the maintainer who asked for this program in the agent session ("you have my permission to do as you must"). Merging still needs a human review on the PR.
Product: zzThis (`Zero-State-LLC/zzthis`)

This file is a proto-spec for an engineering change stream. It changes no product behavior, so it has no spec of its own. Each round names the spec text it touches.

## Problem / why now

The repository grew fast through spec-driven rounds (specs 001 to 006, one-shot build, OCR qualification). Some layers that made a move safe at the time are still here after the move finished. They are now second sources of truth:

- `src/lib/grammar.ts` re-exports `@zzthis/zz-core/grammar` only so old imports keep working. [verified: file body is one `export *` line; spec 005 T026]
- `tests/grammar.test.ts` repeats 83 of its 87 rows from the zz-core tests. [verified: row-by-row comparison against `vectors.json` and zz-core `extraFailures`, 2026-12-08]
- `src/lib/edgeCache.ts` is a second implementation of the Worker's cache key and Cache-Control value, used only by its own test. [verified: `grep -rn edgeCache` finds no runtime caller]
- The web client maps contract error codes with `string` keys, so a renamed code in the OpenAPI file would not fail any check. [verified: `apps/web/src/lib/errors.ts` `BY_CODE`]
- Workspace dependency direction (site and web client depend on zz-core and the contract, never on Worker runtime code) is a convention, not a check. [verified: `eslint.config.js` has no import rules]

[assumed: the maintainer wants these fixed now, before v1.0 production work adds more callers.]

## Proposed outcome

Observable done (a stranger can check this without reading the chat):

- Each item above is removed or enforced in its own commit, with CI green on the PR.
- `docs/architecture/` holds the architecture map, the task pool with every remaining candidate and its status, a progress log, and the decision records for these rounds.
- No test assertion is dropped. Where a duplicate test file is deleted, its unique rows move to the owning package first.

## Affected users / systems

- Users: none. No product behavior changes.
- Systems: this repository's site (`src/`), `packages/zz-core` tests, `apps/web`, `workers/api` tests, ESLint config, and active spec text that names moved files.

## Constraints

Product-true locks (do not reopen in implement):

- No change to the code format, the API contract, copy, design tokens, or Cloudflare configuration.
- No deploy, no Cloudflare resource or DNS change, no spend. Human yes (Danny) stays required for those.
- Historical analysis and decision files keep the text they had when written.

Non-goals:

- Moving the OCR qualification harness, merging the wrangler files, or sharing copy between the site and `design/copy.json`. These are in the task pool as pending confirmation.
- Any change in `Zero-State-LLC/zzthat` from this stream.

## Open questions

- Who owns final review for engineering-only refactors: Danny, or any CODEOWNER?
- Should the site's shared sentences (demo badge, malformed-code line) come from `design/copy.json`? This is a copy-ownership question for Michael.

## Claims

| Claim | Label |
|---|---|
| The grammar re-export has no logic | `[verified: src/lib/grammar.ts at 07d2527]` |
| 83 of 87 site grammar rows already run in zz-core | `[verified: comparison script, 2026-12-08]` |
| `src/lib/edgeCache.ts` has no runtime caller | `[verified: grep at 07d2527]` |
| Every edge-cache policy assertion has a Worker test | `[verified: mapping in docs/architecture/adr/0002-edge-cache-policy-lives-in-the-worker.md]` |
| CI on `main` was green before this stream | `[verified: gh run list, 2026-11-11 runs]` |

## Next

Each round lands as a commit on one draft PR. CI on the PR is the verification, because the agent session had no package-install network access. A human reviews and merges.
