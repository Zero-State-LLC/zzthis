# 009: Bench scores a folder of real photos

Type: AFK
PRD: prd-batch-reader.md
Blocked by: 004
Stories: 5

## What

Let the scorer take a folder of photos plus a CSV of `photo,code` rows (and an
optional packing list), so the field bench (007) needs no code changes.

## Done when

- [x] `bench/run.ts` accepts `--photos <dir> --truth <csv>`
- [x] Tested on the synthetic scenes exported as photos plus CSV, with the same counts as the scene mode

## Notes

2026-12-08: `--photos <dir> --truth <csv> [--list <csv>]`; Pillow converts any photo to gray after its EXIF turn. On the 32 synthetic scenes (written as PNG with truth.csv) the totals match scene mode exactly: 207 read, 4 taps, 29 missed, 0 wrong.
