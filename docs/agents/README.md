# Agent workflow

How agents plan and build in this repo without waiting for approval. The
contract is `AGENTS.md`; this page holds the detail. The shape follows Matt
Pocock's AI coding workflow: align, write a PRD, cut vertical-slice tickets,
run them in a loop with test-first feedback, and keep humans on review and on
the decisions only they can make.

## Issue tracker

Local files, so an agent can read and update the backlog with no network:

| Path | What |
|---|---|
| `issues/prd-<slug>.md` | One PRD per piece of work: problem, who it is for, user stories, out of scope, the direction that started it |
| `issues/NNN-<slug>.md` | One ticket per vertical slice, numbered in creation order |
| `issues/done/` | Finished tickets, moved here in the commit that finishes them |

GitHub issues stay for defects (`bug`, see Escalation in `AGENTS.md`) and for
people outside the repo. Tickets refer to each other by file name, not by
GitHub number.

## Ticket format

```markdown
# NNN: <short title>

Type: AFK | HITL (<who>)
PRD: prd-<slug>.md
Blocked by: NNN, NNN | none
Stories: 1, 3

## What
One vertical slice: the smallest change a user or operator can see working.

## Done when
- [ ] Checks a reviewer can run

## Notes
Progress notes from earlier iterations, newest last.
```

**AFK**: an agent can finish it alone and a reviewer can judge it from the PR.
**HITL**: needs a named person: a product call, a real-world test, money,
access, production, or legal. Agents prepare HITL tickets (drafts, options,
scripts) and then leave them for that person.

## The loop

`ralph/prompt.md` is the prompt for one iteration. `ralph/once.sh` runs one
iteration; `ralph/afk.sh N` runs up to N and stops when the agent prints
`<promise>NO MORE TASKS</promise>`.

Each iteration:

1. Read the open tickets and the last five commits.
2. Pick one unblocked AFK ticket, in this order: broken build or bug, dev
   infrastructure, a tracer bullet through a new feature, filling out a
   feature, polish, refactor.
3. Write the failing test first, then the code, one behavior at a time.
4. Run `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`
   (or the subset the change touches when the full set cannot run, and say so).
5. Make one commit: what changed, key decisions, and anything the next
   iteration must know. Move the ticket to `issues/done/` in that commit,
   or add a dated note to it if it is not finished.

A PR collects the commits for one PRD. Its body has a summary, the evidence
(checks, bench numbers, screenshots), and a merge-risk call. A human reviews
and merges; merging `main` publishes zzthis.com.

## Domain words

Use the terms in the Ubiquitous language table of `specs/DOMAIN-MODEL.md`.
Add a row there when a PRD introduces a new term.

## Starting fresh

Agents lose quality as context fills. Start a new session per iteration (the
loop does) and hand off through the ticket notes and commit messages, not
through a long chat.
