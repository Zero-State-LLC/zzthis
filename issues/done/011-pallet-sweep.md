# 011: Pallet sweep sample

Type: AFK
PRD: prd-competition-readiness.md
Blocked by: 003, 004
Stories: 4

## What

The doc's batch demo is one sweep around a pallet or a Conex, not one photo.
The checklist already keeps the best read of each code across photos; nothing
shows it. Add sweep scenes to the synthetic bench (one pallet of cartons,
three overlapping photos from different sides) and a sweep sample to the
pilot page that reads all three photos in turn against one list.

## Done when

- [x] `bench/scenes.py` writes a sweep set; the bench scores it per photo and per sweep (each code counted once)
- [x] The page has a "Pallet sweep" sample that reads three photos and fills one checklist
- [x] The DOM test covers a multi-photo sample: a code seen on two photos counts once
- [x] 0 wrong Accept; CI green

## Notes

2026-12-08: `bench/scenes.py` draws one pallet face of 4 by 3 cartons
(printed, stenciled and marker-style in turn) and frames it three times: the
left three columns, the right three, and the whole face from further back.
Each photo frames whole columns, so no label is cut and per-photo truth is
exact. Carton drawing moved into `carton()`; the 32 earlier scenes are
byte-identical (checked by hash). `bench/run.ts` adds a per-sweep table that
counts each code once: both sweeps 12 of 12, 0 wrong Accept; per photo 60 of
60. A sample carries `photos` (a list) now; the page reads a sweep's photos in
turn into one checklist. In headless Chrome with the real Tesseract the sweep
sample gives found 11, missing 2, not on list 1 (all 12 pallet codes read; the
2 missing never arrived), no page errors.
