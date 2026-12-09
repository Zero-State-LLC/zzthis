# zzThis domain model

Evidence classification: **OBSERVED** for statements describing current repository code/tests; **INFERRED** for governance, production gates, or design choices accepted by the convergence intent; **SPECULATIVE** only where explicitly marked as future research.

Status: current V1 model plus reserved future terms. Deepened 2026-10-10 with state ids, guards, and the Organization gap from the [architecture review](analysis-2026-10-10-architecture-review.md). The persisted schema is `workers/api/migrations/` 0001 to 0005: `0001_init.sql` (tables and audit triggers), `0002_retention_indexes.sql` (indexes for the daily retention run, RM-035), `0003_org_bound_grants.sql` (nullable `org_id` on accounts and grants, RM-074), `0004_idle_expiry.sql` (`accounts.last_active_at`, `codes.idle_expired_at`, RM-127, D-2026-10-13-01; PR #177, merged 2026-10-15), and `0005_five_rerolls.sql` (`codes.rerolls_remaining` check widened to 0 to 5, D-2026-10-13-02; PR #178, merged 2026-10-15). Spec 005 Data model is the column list. 0004 and 0005 apply in either order.

## Ubiquitous language

| Term | Meaning | Not to be confused with |
|---|---|---|
| zz-code, code | A public, human-writable identifier between `zz-` and `-zz` markers | A password or capability; possession grants nothing (Principle I) |
| Canonical form | Lowercase, hyphen-joined form the grammar returns (`docs/SPEC.md` 2.2a G2) | The spelling a person wrote |
| Match key | The uniqueness and lookup key (spec 005 Resolve step 6) | The canonical form, which is displayed |
| Check word | The last word of an issued word code, computed from the data words | Capacity; it adds detection only |
| Scope | A product partition: `enterprise`, `logistics`, `free_public` | A tenant or organization (see below) |
| Record | Owner-linked content a code addresses, with versions | The code |
| Grant | A role (`issuer`, `viewer`, `auditor`) for one account in one scope, bound to one `org_id` or to none | An organization membership |
| org_id | The interim tenant key on accounts and grants, set by the operator (D-2026-10-10-22) | The Organization entity, which replaces it in contract 2 (RM-080) |
| Creator reference | The optional Resolve field `creator`: an opaque HMAC of the owner's account id under the HMAC key derived from `ZZ_DATA_KEY`, label `creator`; the same owner gives the same value on every public code; null for private records (RM-112) | The account id, which it never reveals; rotating `ZZ_DATA_KEY` changes every value |
| Device lists | Hidden codes, blocked creators, and Saved codes kept by zzThat on the device (RM-101, RM-115) | Server data: none of them is ever sent to the server |
| Batch read | Reading every code in one photo at once (B12 research pilot, `issues/prd-batch-reader.md`) | The v1 capture, where the person picks one candidate (spec 004 US1) |
| Packing list | The codes a delivery should contain, checked off by a batch read | A resolver lookup; nothing is sent to the server |
| Rebuilt word | A word the reader could not see, filled in from the other two through the check word; always needs a tap | A corrected word, where most letters were read |
| AFK / HITL ticket | A backlog ticket an agent can finish alone / one that waits for a named person (`docs/agents/README.md`) | A capability bundle state |

## V1 entities (OBSERVED)

- **Account**: authenticated subject; no email or name stored; optional operator-set `org_id`; `last_active_at` from sign-in and refresh (PR #177, RM-127).
- **Identity**: provider and subject bound to an account; holds the sealed Apple refresh token for deletion-time revocation.
- **Scope**: one of three fixed values; not an entity table.
- **Code**: public identifier with lifecycle state, scope, kind (`plain`, `handle`), list version, and owner.
- **Record**: owner-linked, `public` or `private`.
- **RecordVersion**: append-only for ordinary history. Account deletion is the explicit privacy-erasure exception: title, body, and signature are erased and `erased_at` is set (spec 005 FR-023).
- **Grant**: role in a scope, optional expiry, optional `org_id`.
- **AuditEvent**: append-only evidence; update and delete are blocked by triggers.
- **Report**: safety report; open until the operator closes it.
- **AuthNonce**, **RefreshToken** (with family), **PendingRevocation**, **ReadPhoto** (disabled in normal V1).

## State machines (OBSERVED unless marked)

### Code

| Id | State | Stored as |
|---|---|---|
| C1 | active | `status = 'active'`, `expires_at` null or in the future |
| C2 | used | `status = 'used'` |
| C3 | expired | Derived at read time: `status = 'active'` and `expires_at <= now` (`workers/api/src/codes/view.ts:21-28`); never written |
| C3a | idle-expired (OBSERVED: PR #177, merged 2026-10-15) | `status = 'active'` and `idle_expired_at` set; `free_public` only. Read as `expired` by the owner list and as not-found by the public (spec 005 FR-036, D-2026-10-13-01) |
| C4 | revoked | `status = 'revoked'` with `revoked_reason` |

| Transition | Trigger | Guard | Effects |
|---|---|---|---|
| none -> C1 | mint | issuer or scope flag; content check; unique match key | record and version 1 in the same batch; audit |
| C1 -> C1 | first reusable resolve | `first_resolved_at IS NULL` | sets `first_resolved_at`; re-roll no longer allowed |
| C1 -> C2 | resolve of a single-use code | guarded update wins the race | audit `ok`; loser gets 404 |
| C1 -> C3 | time passes `expires_at` | none | resolve returns 404; never cached |
| C1 -> C3a | daily run (FR-026, FR-036) | `free_public` code; owner's `last_active_at` more than 90 days old | sets `idle_expired_at`; `code.expire` audit event; cache key purged as FR-023 step 3 does; resolve returns 404; owner sees `expired` |
| C3a -> C1 | owner's sign-in or refresh | account not suspended | clears `idle_expired_at` on all the owner's codes in the same batch; one `code.revive` audit event each. A scan never revives |
| C1 -> C4 `reroll` | re-roll | owner, `rerolls_remaining > 0`, never resolved, scope still allowed (RM-032) | successor code C1 with budget minus one |
| C1 -> C4 `owner` | owner revoke | owner | audit; cache purge |
| C1 -> C4 `operator` | `revoke-code.sql` or `suspend.sql` | operator | audit; cache ages out (up to 60 s) |
| C1 -> C4 `account-deleted` | `DELETE /v1/me` | account owner | part of the deletion batch |

Terminal: C2, C3, C4. C3a is not terminal: only its owner can leave it, by signing in, and re-roll refuses it. Words of a code in any state are never issued again (Q36), because the match key stays unique across retired rows.

### Record

| Id | State | Transition |
|---|---|---|
| R1 | live, version N | owner appends version N+1 (signed); a failed signature or audit stores nothing |
| R2 | deleted and erased | account deletion sets `deleted_at` and erases every version |

### Account and session

| Id | State | Transitions |
|---|---|---|
| A1 | active | -> A2 by `suspend.sql`; -> A3 by `DELETE /v1/me` |
| A2 | suspended | writes and the owner list return 403; sign-in, `GET /v1/me`, and deletion still work; -> A1 by `unsuspend.sql` (revoked codes stay revoked) |
| A3 | deleted | terminal; a later sign-in creates a new empty account |
| S0 / S1 | signed out / signed in | client view of the access token |
| T1 | refresh token active | -> T2 rotated on refresh (guarded update); -> T3 revoked on sign-out, deletion, or reuse of a rotated token (whole family) |

### Retention and moderation

| Id | State | Transitions |
|---|---|---|
| N1 | nonce issued | -> used once; used or expired nonces are deleted by the daily run |
| P1 | pending Apple revocation | -> P2 accepted and removed; -> P3 abandoned after 30 days (logged; alert needed, RM-035) |
| RP1 / RP2 | report open / closed | closed reports are deleted 365 days after `closed_at`; open reports are never deleted |

## Scope, Organization, and Namespace

**Scope controls V1 product behavior; it is not a tenant.** Within its scope, a `viewer` or `auditor` grant reaches only accounts with the grant's `org_id`; a grant with no `org_id` reaches only its holder's own rows (spec 005 FR-016, FR-034, FR-035; D-2026-10-10-22, RM-074, #135). `org_id` is the interim tenant key: a nullable text column on `accounts` and `grants` (migration 0003), with no table of its own. Until contract 2:

- each of `enterprise` and `logistics` serves at most one organization, and the operator grants roles only to that organization's accounts (D-2026-10-10-06, RM-063); `ops/grant.sql` refuses a grant to a second account in the scope unless the operator states it is the same organization with `:same_org` (RM-073), and then only when the grant's `org_id` is not empty and equals the `org_id` of every active grant in the scope (RM-098); it also writes nothing when the grant's `org_id` differs from the holder's `accounts.org_id`, where empty matches only an account with no organization (RM-098);
- `ops/set-org.sql` refuses to move an account that holds an active grant for another `org_id` unless `:revoke_grants` is `yes`, which ends those grants in the same batch, and refuses to move an owner of `enterprise` or `logistics` codes unless `:move_owner` is `yes`; membership is read live, so a moved owner takes its history to the new organization (D-2026-10-10-24, RM-099);
- Organization (tenant) is a missing entity. `org_id` is its migration source. Its relation to Scope and Namespace is part of the #87 gate (RM-080).

Future terms, reserved and not persisted under contract 1:

- **Organization** (INFERRED, 2026-10-10): the customer boundary that grants and private records must respect. Its interim key, `org_id`, is persisted under contract 1 (D-2026-10-10-22).
- **Namespace**: future authority/domain binding for semantic interpretation. It is not automatically the same thing as V1 Scope.
- **SemanticProfile**: versioned schema that assigns meaning rules to an explicitly profile-bound code.
- **SemanticDictionaryVersion**: immutable versioned semantic mappings used by a profile.
- **DictionaryRoot**: future commitment to an immutable dictionary version.
- **SemanticResolution**: authorized interpretation produced only after canonicalization and resolver authorization.

### Scope vs Namespace rule

Until a future contract specifies otherwise:
- Scope controls current V1 product/account behavior.
- Namespace is a future semantic authority concept.
- There is no assumed 1:1 mapping, inheritance, or shared identifier.
- The same visible code cannot gain tenant-dependent meaning under contract 1.

A V1.x/V2 implementation proposal must explicitly define Organization, Scope, and Namespace cardinality, ownership, lifecycle, selection, migration, and authorization before implementation.

## Research entities

### Location research terms

These terms are proposed by B17 and do not exist as contract-1 persisted entities:

- **LocationAttachment**: optional, versioned record content describing a place or event location. It never changes the code-to-record resolver key.
- **SourcePosition**: coordinate supplied by an explicit user action or one-time foreground device reading, with provenance and uncertainty when available. Retention is an open decision.
- **DisclosedLocation**: the point, area, or owner-authored label the record is authorized to reveal. It may be coarser than the source position; public serialization must not reveal undisclosed data.
- **LocationReference**: a future human-readable encoding derived from a typed location. It is not a record code, resolver key, or authority. Its scheme and grammar are unselected.

The owner must explicitly choose to attach a location and preview its disclosure. No location is inferred from photos, text, or background device access. See `specs/006-location/spec.md` for unresolved choices and release gates.

Proof, nullifier/replay tag, verifier/audience, authority-state commitment, and dictionary commitment are research-only terms under #83/S1 and create no V1 authority. Location terms proposed in PR #127 are not part of this model until that PR is reviewed (D-2026-10-10-18).
