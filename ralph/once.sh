#!/usr/bin/env bash
# Run one agent iteration over the local backlog (docs/agents/README.md).
# Usage: ralph/once.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

tickets=""
for f in issues/[0-9]*.md; do
  [ -e "$f" ] || continue
  tickets+=$'\n\n'"=== $f"$'\n'"$(cat "$f")"
done
commits="$(git log -5 --format='%h %s%n%b')"

claude -p "$(cat ralph/prompt.md)

## Open tickets
${tickets:-none}

## Last five commits
${commits}" \
  --permission-mode acceptEdits \
  --allowedTools "Bash(npm run *)" "Bash(npm test*)" "Bash(node *)" \
    "Bash(git status*)" "Bash(git diff*)" "Bash(git log*)" "Bash(git add *)" \
    "Bash(git mv *)" "Bash(git commit *)"
