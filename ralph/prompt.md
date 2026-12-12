# One iteration

You are working in zzThis. Read `AGENTS.md`, then `docs/agents/README.md`.

The open tickets and the last five commits are attached below.

1. Pick exactly one ticket from `issues/` that is `Type: AFK` and whose
   `Blocked by` tickets are all in `issues/done/`. Order: broken build or
   bug, dev infrastructure, a tracer bullet through a new feature, filling
   out a feature, polish, refactor. Skip HITL tickets.
2. If no such ticket exists, print `<promise>NO MORE TASKS</promise>` and stop.
3. Build it test-first, one behavior at a time. Keep to the ticket.
4. Run `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
   Fix what you broke. Never weaken a test or a check to get green; if a check
   itself looks wrong, add a note to the ticket and stop.
5. Make one commit. The message says what changed, the key decisions, and
   what the next iteration needs to know. In the same commit, move the ticket
   to `issues/done/`, or, if it is not finished, add a dated note under
   `## Notes` saying where you stopped.
6. Do not push, open PRs, deploy, create GitHub issues, or touch Cloudflare.
   A human runs those steps.
