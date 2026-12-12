# 002: One photo in, detections out

Type: AFK
PRD: prd-batch-reader.md
Blocked by: 001
Stories: 1

## What

Image steps on 8-bit grayscale buffers (stretch, Sauvola threshold, resize,
sharpen, rotate, text-line finder) and `scanPhoto`, which reads the whole
photo once and then gives every unsettled text line a second look, cut from
the full-size photo and enlarged. The OCR engine is passed in, so the page and
the bench share every other step.

## Done when

- [x] `image.ts` and `pipeline.ts` in `packages/zz-reader`, typed and tested on small synthetic buffers
- [x] `scanPhoto` tested with a fake engine: merge across passes, settled lines skipped, sideways pass maps boxes back
- [x] 100% coverage; CI green

## Notes

2026-12-08: `image.ts` (toGray, stretch, binarize, blur, sharpen, resize, crop, rotate90), `textLines.ts` (letter-sized blobs smeared into lines) and `pipeline.ts` (fitPhoto, merge, lineCrop, scanPhoto). On four bench scenes the TS pipeline sends byte-identical images to the engine as the JS pilot (every TSV came from the shared cache) and gives the same detections. 100% coverage locally.
