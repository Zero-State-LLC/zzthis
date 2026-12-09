# intent/: SDLC intent records

**Kind:** process. Not a specification. Not implementation authority.

Substantive incoming product ideas are triaged first with [`_PRODUCT-INPUT-TEMPLATE.md`](_PRODUCT-INPUT-TEMPLATE.md) under `specs/SCOPE-GOVERNANCE.md`. Only an ASSIMILATE item inside an ACTIVE bundle, or a newly promoted bundle, proceeds to feature intent.

> **Since 2026-12-08 intents are optional.** Agent work runs from PRDs and AFK/HITL
> tickets in [`issues/`](../issues/) (see `AGENTS.md` Workflow and `docs/agents/`).
> Write an intent when a decision needs a longer record; no intent gates work, and
> no human accept is needed before an agent starts an AFK ticket.

Non-trivial authorized features may start here. Copy [`_TEMPLATE.md`](_TEMPLATE.md) to a
dated file (`YYYY-MM-DD-short-slug.md`). Fill every section. Label claims
`[verified: …]` or `[assumed: …]`.

## Sequence

`intent.md` → `spec.md` (must include `## Workflows`) → plan → tasks →
implement → REVIEW → land. See the Zero State SDLC order in
`Zero-State-LLC/agent-context` (`templates/sdlc/README.md`).

This sequence is optional since 2026-12-08. A PRD plus tickets in `issues/` is
enough to start, and an intent needs no human accept. Docs-only hygiene and
chores skip it entirely.

## Holds

- An intent is not a spec, not a plan, and not a release. It does not
  authorize implementation, deploy, or spend.
- Do not invent product behavior here.
