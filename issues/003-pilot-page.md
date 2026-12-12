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

- [ ] `npm run build -w @zzthis/pilot-reader` writes `dist/index.html`
- [ ] A test loads the built page in a DOM and checks the sample list, tally and CSV with a fake engine
- [ ] No network call in the page other than the engine and model scripts
- [ ] CI green

## Notes
