#!/usr/bin/env bash
# Run up to N agent iterations, stopping when the backlog has no AFK ticket left.
# Usage: ralph/afk.sh 10
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
max="${1:?usage: ralph/afk.sh <max iterations>}"

for ((i = 1; i <= max; i++)); do
  echo "=== iteration $i of $max"
  out="$(bash ralph/once.sh | tee /dev/stderr)"
  if grep -q '<promise>NO MORE TASKS</promise>' <<<"$out"; then
    echo "=== no AFK tickets left after $i iterations"
    exit 0
  fi
done
echo "=== stopped after $max iterations; AFK tickets may remain"
