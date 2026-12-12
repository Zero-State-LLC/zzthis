# Agent contract: zzThis

You are working in **zzThis** (`Zero-State-LLC/zzthis`): human-writable,
machine-readable codes.
This file is the canonical contract for Cursor, Claude, Codex, Grok, and OpenClaw.
Harness adapters (`CLAUDE.md`, optional `CODEX.md`) only point here.

## Workflow

Agents work a local backlog without waiting for approval. Details: [`docs/agents/`](docs/agents/).

1. Plan: a PRD at `issues/prd-<slug>.md`: problem, user stories, out of scope.
2. Tickets: `issues/NNN-<slug>.md`, one vertical slice each, marked `AFK` or `HITL`, with blockers.
3. Build AFK tickets, one per iteration ([`ralph/prompt.md`](ralph/prompt.md)): test first,
   run lint, typecheck, test, build, make one commit, move the ticket to `issues/done/`.
4. Ship: push and open a PR with summary, evidence, and merge risk. A human merges.

HITL tickets wait for their named human; agents prepare them and move on.
Intent files and the Spec Kit sequence are optional records, not gates.
Domain words: the Ubiquitous language table in [`specs/DOMAIN-MODEL.md`](specs/DOMAIN-MODEL.md). Specs still describe
behavior: change the spec in the same PR when behavior changes.

## Commands

| Task | Command |
|---|---|
| AGENTS.md check | `bash scripts/check-agents-md.sh AGENTS.md` |
| Security scan | `./scripts/security-scan.sh` |
| Install | `npm ci` (Node 24) |
| Lint / typecheck / test / build | `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` |
| Design tokens | `npm run design:check` (also runs inside `npm run build`) |

Fill the table from this repo's README or package scripts. Do not invent commands.

## Invariants

- Do not invent the code format. Encoding rules come from the accepted spec only.
- Cloudflare is the canonical runtime substrate; GitHub is source/PR/CI. Read `specs/CLOUDFLARE-RUNTIME.md` before adding infrastructure.
- HITL (Danny): production deploys, Cloudflare resources and DNS, spend, legal, real
  customer or Army data, branch protection. Agents do not dispatch production deploys or buy things.
- HITL (named owner): site copy (Michael); OCR decisions P-1 to P-7 in #189 (Prabu).
- Do not put secrets, tokens, or live credentials in the tree.
- Product behavior comes from a spec or PRD in this repo. Write it there before code.

## Graft and docs

If `graft/` exists, run `graft ask "<task>" --source` before grepping.
Otherwise start at `README.md`, then `docs/SPEC.md`.
Do not copy a code map into this file.

## Escalation

If CI, tests, or validators look wrong (missing coverage, silent skips,
green-but-inert checks, or a suite that contradicts the spec):

1. Open a defect issue with label `bug`.
2. Do **not** patch tests, fixtures, or CI to force green.
3. Do **not** weaken an assertion to match a broken implementation.

A red honest check is better than a green lie.

## Team context

Org and partner status is not this repo. Load `Zero-State-LLC/agent-context`:

1. `HANDOFF.md`
2. `STATUS.md`
3. `DECISIONS.md` only if a prior choice affects this task

Clone: `gh repo clone Zero-State-LLC/agent-context ~/agent-context`.
Pull `--ff-only` before trusting a local copy.

## Skills

Name only skills that already exist. Do not invent skills or bots.

See the `## Workflows` section in each `specs/*/spec.md` for this repo's named skills and Actions.
Defaults when that section is empty: `anti-slop-code`, `production-systems`,
`google-developer-style`.

## Size

Keep this file short (about 80 lines; hard ceiling 12 KB).
Move procedure and gotchas out, not in.
