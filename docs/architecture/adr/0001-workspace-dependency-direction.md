# ADR-0001: workspace dependency direction, enforced by ESLint

Date: 2026-12-08
Status: accepted for the intent stream (`intent/2026-12-08-architecture-entropy-reduction.md`); confirm on the PR

## Context

The repository has four code units: the marketing site (`src/`, tests in `tests/`), the shared library (`packages/zz-core`), the web client (`apps/web`), and the `/v1` Worker (`workers/api`). Spec 005 plan.md says the site, the Worker, and the web client import zz-core. Nothing checked that direction. A relative path can reach any file in the tree, so a shortcut import from one unit into another's internals would pass lint, typecheck, and tests.

The import graph at `07d2527` (1,073 import specifiers) has no cycles and no wrong-direction imports. This ADR keeps it that way.

## Decision

Allowed dependencies:

```mermaid
graph LR
  site[site: src/, tests/] --> core[packages/zz-core]
  web[apps/web] --> core
  web -->|generated contract types only| contract[workers/api/src/generated]
  api[workers/api] --> core
  site --> shared[design/, specs/ data files]
  web --> shared
  core --> shared
```

`eslint.config.js` enforces it with `no-restricted-imports` regex patterns:

| Files | Refused import specifiers |
|---|---|
| `src/**`, `tests/**` | anything under `apps/` or `workers/`; zz-core files by path |
| `apps/web/**` | anything under `workers/` except `workers/api/src/generated/`; zz-core files by path |
| `workers/api/**` | anything under `apps/`; zz-core files by path |
| `packages/zz-core/**` | anything under `apps/` or `workers/` |

"zz-core files by path" means `packages/zz-core/src/...`. Code imports the package (`@zzthis/zz-core` or `@zzthis/zz-core/<module>`), so the package's `exports` map stays its public surface.

`scripts/` is out of scope. The OCR qualification scripts run under plain Node with type stripping and import `../packages/zz-core/src/index.ts` on purpose. See the task pool.

## Consequences

- A wrong-direction import fails `npm run lint` with a message that names this file.
- `design/` and `specs/` data files (tokens, `copy.json`, `vectors.json`, the OpenAPI file) stay shared inputs that any unit may read.
- The web client's one deep import into the Worker (`workers/api/src/generated/api.ts`) is allowed by name. If the contract types move to their own package later, tighten the web client rule to refuse `workers/` entirely.

## Verification

- Synthetic files in each unit: the four wrong-direction imports fail; the generated-types import, the package import, `cloudflare:workers`, and own relative imports pass (ESLint 10.1.0).
- Every real import specifier in the tree checked against the same regexes: 0 violations.
