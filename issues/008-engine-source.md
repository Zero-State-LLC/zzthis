# 008: Where the OCR engine and model load from

Type: HITL (Danny)
PRD: prd-batch-reader.md
Blocked by: none
Stories: 6

## What

The pilot loads `tesseract.js-core@6.1.2` (Apache 2.0) and the English model
from `@tess-data/eng@0.1.3` (about 31 MB) from jsDelivr, pinned. For Army use,
a buyer will ask where code runs from. Options:

1. Keep jsDelivr with pinned versions (works today, no hosting).
2. Self-host the engine and a smaller model next to the page (needs ticket 006
   decided, and a check of the model's license and size).
3. Add Subresource Integrity hashes to option 1.

## Done when

- [ ] Danny records the choice; an AFK ticket follows

## Notes
