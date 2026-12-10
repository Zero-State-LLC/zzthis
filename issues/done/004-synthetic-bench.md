# 004: Synthetic bench in the repo

Type: AFK
PRD: prd-batch-reader.md
Blocked by: 002
Stories: 5

## What

The scene generator (printed, small and poorly lit, stenciled, marker-style
cartons with tilt, light, blur, noise and JPEG loss) and the scorer that runs
`scanPhoto` with the Tesseract CLI, with and without a packing list. It runs on
a developer machine, not in CI (it needs Tesseract and Python with OpenCV).

## Done when

- [x] `packages/zz-reader/bench/` with a README that gives the exact commands
- [x] Results table for 2026-12-08 recorded in the README, with the date and tool versions
- [x] The scorer fails (exit 1) on any wrong Accept

## Notes

2026-12-08: `bench/codes.ts` (zz-core issuer), `bench/scenes.py`, `bench/run.ts` (scene mode, OCR cache, exit 1 on wrong Accept), README with commands and results. Fresh codes from the TS issuer; same picture as the pilot's run: 0 wrong Accept.
