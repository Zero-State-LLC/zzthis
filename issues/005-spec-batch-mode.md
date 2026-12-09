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

- [ ] Spec 004 has a "Batch read (B12 research pilot)" section that the pilot's behavior matches
- [ ] DOMAIN-MODEL Ubiquitous language has Batch read, Packing list, Rebuilt word
- [ ] Spec lint passes

## Notes
