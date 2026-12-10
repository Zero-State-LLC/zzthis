# ADR-0002: the edge-cache policy lives in the Worker only

Date: 2026-12-08
Status: accepted for the intent stream (`intent/2026-12-08-architecture-entropy-reduction.md`); confirm on the PR

## Context

Spec 005 T025 asked for policy tests in `tests/edgeCache.test.ts` before the Worker existed. They ran against `src/lib/edgeCache.ts`, a model of the policy in the marketing site's library. The Worker then implemented the policy in `workers/api/src/resolve/cache.ts`.

After that, two files held the cache key format and the public `Cache-Control` value. The site model had no runtime caller. A change to the Worker's header or key would leave the site model's tests green, so the model could no longer catch a regression in the code that serves requests.

## Decision

`workers/api/src/resolve/cache.ts` is the one implementation of the FR-018 and FR-019 policy. Its tests are the Worker tests listed below. The site model and its test are deleted.

## Assertion mapping

Every assertion in the deleted `tests/edgeCache.test.ts`, and where the Worker suite already holds it:

| Site model assertion | Worker test |
|---|---|
| Key is the canonical form on the internal origin, percent-encoded once | `cache.test.ts` "keys the canonical form, percent-encoded once, on the internal origin" |
| Signed-out hit is served before load; one put | `cache.test.ts` "stores a signed-out public resolve and answers the next one from the cache before D1" |
| Authorization present: no cache read or write | `cache.test.ts` "skips the cache for any request that carries Authorization"; signed-in rows in "stores nothing for single-use, ..." |
| Purge on revoke | `cache.test.ts` "purges on revoke, so the next resolve is not-found" |
| Purge on record update | `cache.test.ts` "purges on a record update, so the next resolve shows the new version" |
| Purge on expiry | `idle.test.ts` "expires a free_public code after more than 90 days idle and one run, with the one not-found body" (asserts `caches.default.delete` with the code's key) |
| No-store and no put for single-use, short-expiry, private, authenticated, not-found | `cache.test.ts` "stores nothing for single-use, expiring, private, signed-in, not-found, and malformed resolves" |
| No-store and no put for rate-limited | **Added:** `cache.test.ts` "stores nothing for a rate-limited resolve". `limits.test.ts` already asserted the 429's `no-store` header. |
| One 404 body for unknown, expired, used, revoked, private signed-out | `resolve.test.ts` "gives one not-found body, status, and headers for unknown, revoked, used, expired, deleted, and a signed-out private read (FR-009)" |
| One 429 body whether or not the code exists | `limits.test.ts` "answers an unknown code and a live code with the same 429" |

## Consequences

- One place to change the policy, and the tests exercise the real Workers Cache API in workerd.
- The root coverage gate (`src/lib/**`) loses a file that only its own test used.
- Historical files that name `src/lib/edgeCache.ts` (`specs/analysis-2026-10-04.md`) are unchanged.

## Alternatives considered

- **Keep the model and import its constants into the Worker.** Rejected: the Worker would depend on the marketing site's source, which reverses the dependency direction in ADR-0001.
- **Move the model into `packages/zz-core`.** Rejected: zz-core holds code-format logic shared by every client. Edge caching is a Worker concern with one caller.
