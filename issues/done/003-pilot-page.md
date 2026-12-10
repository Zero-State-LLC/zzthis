# 003: Pilot page builds from the repo

Type: AFK
PRD: prd-batch-reader.md
Blocked by: 002
Stories: 1, 2, 3, 4, 6

## What

`apps/pilot-reader`: the phone page (photo with boxes, packing list, confirm
taps, CSV copy, label sheet, sample photos), built into one HTML file from
`packages/zz-reader`. Tesseract runs in a Web Worker in the browser. The build
is checked in CI; nothing deploys it (ticket 006).

## Done when

- [x] `npm run build -w @zzthis/pilot-reader` writes `dist/index.html`
- [x] A test loads the page in a DOM and checks the sample list, tally and CSV with a fake engine
- [x] No network call in the page other than the engine and model scripts
- [x] CI green

## Notes

## Notes

2026-12-09: `apps/pilot-reader` builds one HTML file (about 1 MB, the four
sample photos inlined) with esbuild from `src/main.ts` and `src/page.html`.
The engine (`src/engine.ts`) runs tesseract.js-core 6.1.2 and the
@tess-data/eng 0.1.3 model in a Web Worker made from a blob, and falls back
to the page when a worker will not start. `startApp` takes a `Browser`
(engine, photo decoder, clipboard), so `test/app.test.ts` drives the real
wiring in happy-dom with stand-ins: sample list, one photo read, tally
2 found / 1 missing / 1 not on list, and the CSV. `test/page.test.ts` checks
the built file: title, samples with valid codes, and no network use beyond
the pinned engine, model and fonts. Checked by hand in headless Chrome with
the real Tesseract on all four samples (no errors; far shot 10 found, 3
missing). `bench/samples.py` picks the sample photos from the synthetic scenes.
