# Progress log

One entry per round. Verification is CI on PR #195 unless noted: `CI` (AGENTS.md check, lint, build), `Site typecheck and test` (typecheck, then Vitest for the site, zz-core, the web client, and the Worker, each with its coverage gate), and `security`.

| Round | Commit | Change | Verification |
|---|---|---|---|
| Baseline | `07d2527` | `main` before this stream | CI green on 2026-11-11 |
| Intent | `6bafd7c` | `intent/2026-12-08-architecture-entropy-reduction.md` | Docs only |
| R1 | `396b64b` | Retire the `src/lib/grammar.ts` re-export; grammar tests live in zz-core only | CI green. Local: the 4 moved rows checked against `packages/zz-core/src/grammar.ts` with Node type stripping |
| R2 | `2847685` | One executable edge-cache policy, in the Worker; added the rate-limited assertion | CI green at `068b15d`: Worker suite 423 tests, 100% coverage; the new test ran |
| R3 | `57d83d8` | Web client error-code map `satisfies` the contract's `ErrorCode` | CI green at `068b15d`. Local tsc 6.0.2: a renamed key fails with TS2353 |
| R4 | `068b15d` | ESLint import boundaries ([ADR-0001](adr/0001-workspace-dependency-direction.md)) | CI green. Local ESLint 10.1.0 on synthetic files: 4 expected errors, 0 false hits; 0 violations in the real tree |
| R5 | `c047e54` | Text limits and report reasons come from the contract; Worker test checks its literals | CI green (including `.astro` formatting and `astro check`). Local: frontmatter logic typechecks; contract values are 120, 4000, 500, so rendered HTML is unchanged |
| Docs | `703f787` | `docs/architecture/` map, task pool, this log | Docs only |

## Where this stops

The remaining candidates in `task-pool.md` need a decision from their owner (P-01 to P-06) or a session with package-registry access (P-04). The zzThat side is Zero-State-LLC/zzthat#107 (retire `apps/DESIGN-PIN`), which waits for Danny's accept.

## Session limits

- No package-registry access in the agent session, so `npm ci` could not run locally. Local checks used globally installed Prettier 3.8.1, TypeScript 6.0.2, and ESLint 10.1.0, which differ slightly from the pinned versions. CI is authoritative.
- `.astro` formatting could not be checked locally (no `prettier-plugin-astro`).
