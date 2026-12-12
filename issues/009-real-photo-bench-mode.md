# 009: Bench scores a folder of real photos

Type: AFK
PRD: prd-batch-reader.md
Blocked by: 004
Stories: 5

## What

Let the scorer take a folder of photos plus a CSV of `photo,code` rows (and an
optional packing list), so the field bench (007) needs no code changes.

## Done when

- [ ] `bench/run` accepts `--photos <dir> --truth <csv>`
- [ ] Tested on the synthetic scenes exported as photos plus CSV, with the same counts as the scene mode

## Notes
