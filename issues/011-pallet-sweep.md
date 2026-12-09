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

- [ ] `bench/scenes.py` writes a sweep set; the bench scores it per photo and per sweep (each code counted once)
- [ ] The page has a "Pallet sweep" sample that reads three photos and fills one checklist
- [ ] The DOM test covers a multi-photo sample: a code seen on two photos counts once
- [ ] 0 wrong Accept; CI green

## Notes
