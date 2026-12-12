# zzThis architecture map

Snapshot: `main` at `07d2527` plus the rounds in `progress.md`. Product rules live in `docs/SPEC.md` and `specs/`. This folder describes the code's structure only. Do not copy it into `AGENTS.md`.

| File | What it holds |
|---|---|
| [`README.md`](README.md) | This map: units, dependencies, state, contracts, toolchain |
| [`task-pool.md`](task-pool.md) | Every entropy candidate found, with evidence and status |
| [`progress.md`](progress.md) | One line per round: what changed and how it was verified |
| [`adr/`](adr/) | Decision records for these rounds |

## Code units

| Unit | Path | Responsibility | Public interface | Depends on | Tests and gate |
|---|---|---|---|---|---|
| Marketing site | `src/` | Static Astro site and the scripted demo. Calls no API. | Built pages in `dist/` | zz-core (grammar), `design/`, `public/` | `tests/`, Vitest v8, 100% on `src/lib/**` and `src/demo/demoMachine.ts`; `scripts/check-dist.mjs` |
| Shared library | `packages/zz-core` | Grammar, classifier, check word, issuer, match key, scanner, decision band, wordlists | `@zzthis/zz-core` and `@zzthis/zz-core/<module>` (package `exports`) | `specs/003` wordlists and vectors (build and test inputs) | `test/`, Vitest v8, 100% on `src/**` |
| Web client | `apps/web` | Astro pages plus page scripts for sign-in, resolve, create, codes, account | Built pages served by the Worker | zz-core, generated contract types, `design/` | `test/` (Vitest on built pages), Playwright `e2e/` |
| API Worker | `workers/api` | `/v1` on Hono, D1 data, rate limits, edge cache, retention cron; serves the web client's files | OpenAPI contract `specs/005-v1-api/openapi.yaml` | zz-core, hono, jose, zod | `test/`, Vitest 4 in workerd, istanbul |
| Build and ops scripts | `scripts/` | Design tokens, fonts, dist checks, pin scripts, OCR qualification harness | CLI entry points in `package.json` and workflows | zz-core by path (OCR harness) | Root `tests/ocr-qualification-*.test.ts` |

The allowed import direction is in [ADR-0001](adr/0001-workspace-dependency-direction.md) and is enforced by `eslint.config.js`. At `07d2527` the import graph has no cycles.

## Inside the Worker

Folders under `workers/api/src` are cohesive by domain: `auth`, `codes`, `records`, `resolve`, `reads`, `reports`, `account`, `audit`, `limits`, `retention`, `moderation`, `meta`, with `http` for the Hono app and responses and `lib` for leaf helpers (time, text, crypto, encoding, D1 result reading). Outside ports are one `Deps` interface (`deps.ts`): clock, random, provider keys, outbound fetch, timeouts, and the photo reader. Tests pass fakes through it.

## State ownership

| State | Owner | Notes |
|---|---|---|
| Accounts, identities, codes, records, record versions, grants, reports, audit events, nonces, refresh tokens, pending revocations, read photos (metadata) | D1 (`ZZ_DB`), written only by `workers/api` | Schema in `workers/api/migrations/`. Guarded writes decide from `meta.changes` (FR-031). |
| Rate-limit counters | Durable Object `Limiter` | Rules in `workers/api/src/limits/rules.ts` |
| Public resolve responses | Workers Cache, an accelerator only | Policy in `workers/api/src/resolve/cache.ts` ([ADR-0002](adr/0002-edge-cache-policy-lives-in-the-worker.md)) |
| Photos for reads | R2 (`ZZ_PHOTOS`) | No reader is configured yet (Q18) |
| Web access token | Browser memory in `apps/web/src/lib/api.ts` | Never in web storage (D-2026-10-05-02); refresh cookie is HttpOnly |
| Demo and console state | Browser memory in `src/demo/` and `src/console/` | Scripted data only |

## Configuration

| Source | Read by |
|---|---|
| `workers/api/wrangler.toml`, `wrangler.staging.toml`, `wrangler.production.toml` | Worker deploys and tests; parsed into `Settings` by `workers/api/src/env.ts` |
| `wrangler.site.toml` | Site-only Cloudflare dry run |
| `ASTRO_BASE` | Site build base path; every link goes through `src/lib/url.ts` |
| `.dev.vars.example` | Generated Worker types and local dev |

## Contracts and generated files

| Source of truth | Generated or checked copy | Check |
|---|---|---|
| `specs/005-v1-api/openapi.yaml` | `workers/api/src/generated/api.ts`, `openapi.json` | `npm run api:types` fails on drift; Redocly lint |
| `specs/003-wordlist-checkword/vectors.json` | Run by zz-core (TS), zzThat ZZCore (Swift) and core-grammar (Kotlin) | Each test suite runs every row |
| `packages/zz-core/wordlists/` | `packages/zz-core/src/generated/wordlists.ts` | `npm run lint -w packages/zz-core` fails on drift |
| `src/styles/tokens.css` (plus two cited rules) | `design/tokens.json`, `design/generated/*` | `npm run design:check` |
| `design/copy.json` | Web client strings (`apps/web/src/lib/strings.ts`); zzThat catalogs | Typed keys in the web client |

## Toolchain

Astro 7 for the site and the web client; Hono, zod, and jose on Cloudflare Workers; TypeScript 6; ESLint 10 with typescript-eslint and the Astro plugin; Prettier 3. Vitest is split on purpose: the root, zz-core, and web client use Vitest 5 with v8 coverage, and the Worker uses Vitest 4 with istanbul because the Workers pool needs it (`workers/api/vitest.config.ts`).

## Cross-repo

zzThat (`Zero-State-LLC/zzthat`) pins this repo at one sha and copies the OpenAPI file, `vectors.json`, wordlists, `design/`, and `copy.json`. This repo does not edit zzThat.
