# 001: Reader turns OCR words into checked codes

Type: AFK
PRD: prd-batch-reader.md
Blocked by: none
Stories: 1, 2, 3

## What

Tracer bullet: a `packages/zz-reader` workspace whose `decodeWords` takes OCR
words (text, confidence, box, line) and returns detections with a band
(`accept`, `clarify`, `abstain`), the canonical code, and the reason. It uses
zz-core for the wordlist, check word and issuer rule. Lookalike-weighted
snapping, one-word rebuild (Clarify only), and packing-list matching come
from the 2026-12-08 pilot (`lib/reader.js` in the pilot zip).

## Done when

- [ ] `packages/zz-reader` is a workspace with lockfile entries, typecheck and tests
- [ ] Tests: exact read, one misread letter, rebuilt word is Clarify, split and joined words,
      lost marker, packing-list match, accepted code not on the list, failing check never Accepts
- [ ] Two fuzz tests over 2,300 noisy reads with 0 wrong Accept
- [ ] 100% coverage like zz-core; CI green

## Notes
