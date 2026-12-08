# Architecture task pool

Every entropy candidate found in the 2026-12-08 survey of `main` at `07d2527`, with its evidence and status. Status values: **done** (landed on this branch, CI green), **pending confirmation** (needs a product, copy, or ops decision; not changed), **open** (safe and in scope, not yet done), **kept** (examined and kept on purpose).

Survey method: an import graph of all 1,073 import specifiers (no cycles found), a file-size and module-depth pass per unit, a search for duplicated constants and sentences across units, and a read of every layer that only forwards.

## Done

| ID | Finding | Evidence | Round |
|---|---|---|---|
| E-01 | `src/lib/grammar.ts` was a one-line re-export of `@zzthis/zz-core/grammar` | Spec 005 T026 kept it only so imports would not change | R1 |
| E-02 | `tests/grammar.test.ts` repeated zz-core's grammar tests | 83 of 87 rows identical to `vectors.json` or zz-core `extraFailures`; 4 unique rows moved to zz-core | R1 |
| E-03 | `src/lib/edgeCache.ts` was a second implementation of the Worker cache key and header, with no runtime caller | [ADR-0002](adr/0002-edge-cache-policy-lives-in-the-worker.md) | R2 |
| E-04 | Web client error-code map keyed by `string`, not the contract's codes | `apps/web/src/lib/errors.ts` `BY_CODE` | R3 |
| E-05 | Workspace dependency direction was a convention only | [ADR-0001](adr/0001-workspace-dependency-direction.md) | R4 |
| E-06 | Text limits 120, 4000, 500 written in the contract, the Worker, and three web pages; report reasons hand-copied in the web client | `openapi.yaml` EverydayRecord and ReportRequest; `workers/api/src/lib/text.ts`; `apps/web/src/pages/{index,create,edit}/` | R5 |

## Pending confirmation

| ID | Finding | Evidence | Proposed change | Who decides |
|---|---|---|---|---|
| P-01 | Three Worker wrangler files repeat most of their content | `workers/api/wrangler.toml`, `wrangler.staging.toml`, `wrangler.production.toml` differ only in names, IDs, routes, observability, and vars | One file with `[env.staging]` and `[env.production]`, or a generated pair; update `tests/productionWrangler.test.ts` and `stagingWrangler.test.ts` | Danny (Cloudflare config is a human-yes area) |
| P-02 | Site copy repeats sentences from `design/copy.json`, and the malformed-code sentence twice inside the site | `src/content/demo.ts` (badge, malformed), `src/content/console.ts` (empty, malformed) vs `design/copy.json` `common.demo_badge`, `type.empty`, `type.malformed` | Site reads shared sentences from `copy.json`, or the console reuses the demo constant | Michael (site copy owner) |
| P-03 | OCR qualification harness is 45 flat `scripts/ocr-qualification-*.mjs` (plus `.d.mts`) files, a 3-file `scripts/ocr-qualification/` folder, and 20 tests in the site's `tests/` | ~4,900 lines; imports `../packages/zz-core/src/index.ts` by path | One module folder (or workspace) with its own tests and a package import of zz-core | Owner of spec 004 qualification; wait for zzThis #189 decisions P-1 to P-7 (Prabu) so moves do not collide with that work |
| P-04 | The web client reaches into the Worker workspace for contract types and `openapi.json` | `apps/web/src/lib/api.ts`, three pages | A `packages/contract` workspace that generates types and the bundled JSON from `openapi.yaml`, used by both; then tighten the ADR-0001 web rule to refuse `workers/` | Needs a `package-lock.json` update, so a session with registry access; engineering call |
| P-05 | Site loads hand-written `src/styles/tokens.css`; web client loads generated `design/generated/tokens.css`. Token source is CSS, then JSON, then CSS again | `design/README.md` "Change a token" | Make `design/tokens.json` the source and have the site load the generated CSS | Michael and Danny (design system ownership) |
| P-06 | Spec 003 T013 ("Replace the demo parser") is still unchecked though spec 005 T026 did it | `specs/003-wordlist-checkword/tasks.md` | Tick T013 with a pointer to 005 T026 | Spec maintainer |

## Open

| ID | Finding | Next step |
|---|---|---|
| O-01 | The Worker's `TITLE_MAX`, `BODY_MAX`, `NOTE_MAX` are still literals (now checked against the contract by a test) | Optional: read them from the generated `openapi.json` in the Worker. Kept as literals for now because the Worker does not bundle the 61 KB JSON today. |
| O-02 | `cleanRecord` refuses a title shorter than 1 code point with a literal `1`; the contract says `minLength: 1` | Extend the R5 contract test to cover `minLength` |

## Kept on purpose

| Candidate | Why it stays |
|---|---|
| Grammar implemented in TypeScript, Swift, and Kotlin | One per platform is required. `specs/003-wordlist-checkword/vectors.json` is the single source, and all three suites run every row. |
| Vitest 5 (root, zz-core, web) vs Vitest 4 (Worker) | The Workers pool needs Vitest 4 and cannot collect V8 coverage (`workers/api/vitest.config.ts`). |
| Demo Flow A and Flow B renderers | Two different flows shown as tabs, not two versions of one flow. |
| `apps/web/src/lib/dom.ts` and `src/demo/dom.ts` | Different jobs: binding built pages vs building demo DOM. No shared function. |
| `src/lib/resolver.ts` (site) vs Worker resolve | The site matches scripted demo records in memory; the Worker reads D1. Same rule (exact match only), different responsibility. |
| `workers/api/src/lib/db.ts` (5 lines) | One function that names the FR-031 rule. Inlining it would spread the cast and the comment to every guarded write. |
| `docs/redesign-2026-10-03/*/resolver.js` | Historical prototypes outside lint and build. |
