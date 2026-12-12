# 005: Spec the batch read

Type: AFK
PRD: prd-batch-reader.md
Blocked by: none
Stories: 1, 2, 3

## What

Spec 004 assumes one code per capture: the person picks one candidate (US1
acceptance 3, Scanner rules). Add a batch-read section for the B12 research
pilot: many codes per photo, the three bands as the pilot shows them, the
rebuilt-word rule, packing-list reconciliation, and that it does not change
the v1 single-capture flow. Add the new terms to `specs/DOMAIN-MODEL.md`.

## Done when

- [x] Spec 004 has a "Batch read (B12 research pilot)" section that the pilot's behavior matches
- [x] DOMAIN-MODEL Ubiquitous language has Batch read, Packing list, Rebuilt word
- [x] No spec lint exists in this repo; no test reads spec.md (checked)

## Notes

2026-12-08: spec 004 gains "Batch read (B12 research pilot, 2026-12-08)": what differs from the v1 pipeline on purpose, the band table with the reader's numbers, the rebuilt-word rule, confirm-only, packing-list statuses, and the synthetic evidence. CAPABILITY-ROADMAP B12 row records the research pilot as ACTIVE. DOMAIN-MODEL terms landed with #196.
