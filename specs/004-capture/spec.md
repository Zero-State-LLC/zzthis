# Feature spec: capture by camera, typing, or voice

Feature ID: 004-capture
Status: shared-library parts implemented (the scanner rules and the classifier in `packages/zz-core`, with vectors); on-device recognition not built in this repository (zzThat, v1.1). Recognition boundary decided: on-device, engine-neutral evidence feeds the shared zz decoder. Recognition approach decided (Q18, #74): Option A on the device. Apple Vision is the iOS baseline; Android ML Kit and PP-OCR are qualification candidates under engine qualification ZZ-OCR-QUAL-001 (merged in #89); a platform without a PASS receipt ships confirm-only (D-2026-10-10-03), and v1.1 ships confirm-only on both platforms unless a signed PASS receipt exists at store submission (D-2026-10-13-05, FR-023). No cloud reader in v1. Deepened 2026-10-03: grammar path, decision-band triggers, error states, and edge cases. v1 reads English (ASCII) codes with Option A; trained/VLM readers and other scripts are v2 (issue #35).
Phase: specify (what and why). The how is in [plan.md](plan.md).
Constitution: [.specify/memory/constitution.md](../../.specify/memory/constitution.md).

## Why

A person reads a code by camera, typing, or voice [BRIEF]. Handwriting and print recognition of zz codes is untested [PRODUCT]. Capture must turn a messy real-world mark into exactly one code, or ask for help, and never silently pick the wrong one [PRODUCT] [OPERATOR 2026-10-02]. In camera capture, the terminal `zz` marks are also the code's human-readable fiducial/index marks: vision finds and pairs them to localize the symbol before payload recognition. They remain literal grammar markers, but are not payload data.

## User stories

### US1. Read a handwritten code with the phone camera (P1)

As a field user, I point the phone at a handwritten code and get the code, or a request to confirm or retry, so that I can open its record [BRIEF] [OPERATOR 2026-10-02].

Acceptance: recognition runs on the device; only the decoded code goes to the API; every reading is snapped to the closed wordlist and the check word is verified [OPERATOR 2026-10-02].

1. Given a photo of `zz-copper-lantern-sky-zz` written across two lines of tape, the reader returns one code, `zz-copper-lantern-sky-zz` (FR-009).
2. Given a photo of `zz copper lantern sky zz` written in capitals, the reader returns the canonical lowercase form (FR-008).
3. Given a photo with two codes, the reader shows both and the person picks one; it never picks for them (FR-014).
4. Given a reading where one or more words are uncertain, the person sees a clarify step that shows each uncertain word with wordlist candidates. **PENDING P-2 (default: allow this declared decoder layer on the Confirm screen only, runtime flag off in Release until the bench gate passes; Prabu decides, D-2026-10-19-11).** When FR-026 applies, the step also shows up to `max_offers` whole valid codes. Candidates come from the wordlist and the check word only, never from live codes (FR-006, FR-026).

### US2. Type or say a code (P1)

As a user without a usable photo, I type or say the words, so that I can still resolve the code [BRIEF].

Acceptance:

1. Typed input goes through the same grammar library as the demo and the resolver; every `docs/SPEC.md` Section 2.2a G9 vector gives the same result here (FR-008).
2. Spoken words are joined into a code and shown back before lookup. If the person says only the words, the client adds the `zz` markers in what it shows back, and lookup waits for the person to confirm (INFERRED; the closing-marker rule applies to written codes, and the confirm step stands in for it in speech).

### US3. Retry a hard case without leaking the photo (P2)

As a user whose reading failed, I can rescan or type the code, so that v1 fails safely without sending the raw photo off device.

Acceptance: v1 never uploads the raw photo for recognition. A server/VLM hard-case read is a v2 candidate and requires a separate decision.

## Functional requirements

| ID | Requirement | Source |
|---|---|---|
| FR-001 | Inputs: camera, typing, voice. | [BRIEF] |
| FR-018 | In camera capture, the opening and closing `zz` markers are structural fiducials/index marks. Detection and pairing of marker regions happens before payload OCR. A valid pair defines a candidate region of interest (ROI), orientation/baseline evidence, and payload extent. Pairing is limited to opening/closing markers on the same detected baseline and in plausible reading order. V1 may crop and rotate the selected ROI to normalize orientation, but does not apply perspective/projective rectification. Fiducials are framing evidence and literal grammar markers, not X1/X2/X3 payload fields. | [DANNY 2026-10-06]; v1 geometry decision accepted 2026-10-08 |
| FR-019 | Fiducial detection never fabricates a missing endpoint. One endpoint, an occluded/cut endpoint, implausible pairing, or ambiguous geometry produces Retry/Clarify/Abstain as specified; it cannot reach Accept by inferring the missing marker. | Safety requirement from FR-018 |
| FR-020 | Multiple plausible fiducial pairs produce multiple boxed candidates. Pairing uses same-baseline geometry and reading order only and never resolver existence, wordlist proximity, live-code knowledge, or payload OCR to choose a pair. Candidate detection/pair counts are bounded by versioned limits frozen before final qualification. If a limit is exceeded, the client does not truncate or rank away candidates: it fails closed for the whole frame, performs no payload OCR, and offers rescan/typed entry. The person chooses before payload OCR whenever FR-013 presents more than one selectable visual candidate, including a complete pair alongside partial/bare candidates. A sole unambiguous complete pair may proceed directly only when it is the only selectable visual candidate. | FR-013/FR-014 refined by FR-018; v1 geometry decision accepted 2026-10-08 |
| FR-024 | Tolerant marker detection (camera only). **PENDING P-1 (default: adopt `marker-confusion-v1` with the exact-first, outer-end, and Clarify-cap rules; Prabu decides, D-2026-10-19-10).** The camera marker pass may emit a whole token whose case-folded form is in the versioned set `marker-confusion-v1` = {`zz`, `z2`, `2z`, `22`} as a terminal fiducial candidate. The set comes only from the z/2 lookalike in `docs/SPEC.md` G10. `ll`, `(22)`, `2z@`, and tokens longer than two characters are not in it. Exact first: on a baseline that has an exact `zz`/`(zz)` pair candidate, tolerant tokens are not fiducials and stay payload. A tolerant token is a fiducial only at the outer end of its baseline segment, with no exact marker further out on the same baseline in the same direction. A tolerant token only locates and pairs endpoints under FR-018 to FR-020, and pairing still uses same-baseline geometry and reading order only. It is never written into the code: step 3 reconstructs the literal `zz` markers. Each fiducial records `marker_glyph` (`exact` or `tolerant`) and the raw token in local evidence and in qualification results. A pair with any tolerant endpoint is capped at Clarify on every platform, with or without a PASS receipt. Typed and voice input never use this set (FR-022). If the final negative split shows any tolerant false pair, `22` is removed from the set before release. | [PRABU, pending] (D-2026-10-19-10); G10 z/2 [MICHAEL 2026-10-03 #44] |
| FR-021 | Payload OCR runs only for the sole unambiguous complete pair when it is the only selectable visual candidate, or for a complete pair the person selected, and only inside its validated interior ROI. Selecting a partial/bare candidate does not trigger payload OCR. The client may crop and rotate the selected ROI when its same-baseline geometry permits; it does not apply perspective/projective rectification. Crop, rotation, and scaling follow FR-027; none of them is rectification. Unsafe, incomplete, perspective-dependent, or unsupported geometry fails closed to Clarify/Retry/Abstain. The shared grammar still receives a representation containing the literal opening/closing markers so existing spec 003 grammar/vectors remain authoritative. Marker recognition confidence does not count as payload-word confidence. Qualification may OCR every predicted complete pair with safe supported geometry to measure each adapter independently, but those results do not define runtime selection behavior. | [DANNY 2026-10-06]; v1 geometry decision accepted 2026-10-08 |
| FR-025 | Engine top-N. For the selected ROI the adapter requests up to `max_hypotheses` text hypotheses per line, an integer from 1 to 8 frozen in the candidate bundle (prototype 4). It returns them in engine order and never sorts, filters, merges, or drops them by confidence, validity, list distance, or live-code knowledge. Each hypothesis carries `engine_rank` (1-based), `line_id`, native confidence when meaningful, and the request (`max_hypotheses`, engine id, engine version). More than `max_hypotheses` results end the attempt in Abstain with `hypothesis-limit-exceeded`; no fallback reading is generated for that attempt. Release builds stay at `max_hypotheses` = 1 until the negative false-valid gate (qualification.md) has been measured at the shipped value. | Implements the qualification.md multi-hypothesis rule; [DANNY 2026-10-19] |
| FR-027 | ROI normalization. Before payload OCR the client normalizes the selected interior ROI in this order: crop, rotate so the pair baseline is horizontal (angle from the marker geometry, never from payload OCR), then scale uniformly. A measured angle above the frozen maximum rotation gives Retry "Try a better angle". The client upscales until the estimated x-height reaches the frozen minimum in pixels, up to the frozen maximum scale factor. If the minimum cannot be reached, the result is Retry "Move closer" and no payload OCR runs. The client never downscales below the minimum. Contrast, binarization, denoise, and sharpening are off unless the candidate bundle names them. iOS and Android follow the same order. The values are tuning-split parameters (prototype minimum x-height 16 px, from ML Kit guidance, not measured here). | Implementation detail for FR-018/FR-021; [DANNY 2026-10-19] |
| FR-022 | Typed and voice input do not require visual fiducial detection. They continue to use literal `zz` grammar markers and the shared decoder. | Input-mode boundary |
| FR-002 | Recognition runs on device in v1 and the raw photo stays on device. The recognizer is an adapter that emits evidence; it does not own zz semantics. Apple Vision is the iOS baseline. Android ML Kit and PP-OCR are qualification candidates; ZZ-OCR-QUAL-001 selects the promoted Android adapter. | [OPERATOR 2026-10-02]; Q18 [DELEGATED 2026-10-04, #74], refined by accepted 2026-10-06 recognizer-qualification intent |
| FR-003 | Every reading is snapped to the closed wordlist (spec 003) and the check word is verified. | [OPERATOR 2026-10-02] |
| FR-004 | The shared decision-band function decides accept, clarify, retry, or abstain from normalized recognition evidence plus grammar/check-word results. Engine confidence is evidence only; missing confidence is explicit and is never invented. | [PRODUCT]; Q37 prototype thresholds are parameters |
| FR-005 | A person confirms low-confidence readings. | [OPERATOR 2026-10-02] [PRODUCT] |
| FR-006 | Correction happens on the client against the wordlist and check word, never by asking the server for nearby codes. | [OPERATOR 2026-10-02] |
| FR-007 | Read-back confirmation errors are measured, not assumed away. | [PRODUCT]; method OPEN (Q37) |
| FR-008 | Every reading, from camera, typing, or voice, passes through the v1 grammar library (spec 003 US3) before snapping, and the client sends only the canonical form. | [MICHAEL 2026-10-02 #33] [MICHAEL 2026-10-02 #34] |
| FR-009 | A code whose payload spans two lines in a flat capture may read as one code when both terminal markers form a valid same-baseline pair and the interior ROI is safe. V1 does not promise recognition when a code wraps around an object edge or requires perspective/projective rectification; such geometry must fail closed. | [MICHAEL 2026-10-02 #33], narrowed by v1 geometry decision accepted 2026-10-08 |
| FR-010 | Wordlist snapping applies only to parts expected to be wordlist words. Handle parts and field-code parts (names, numbers) are read as written, never snapped, and always shown back for confirmation. A part is treated as a field part only after the near-word check (FR-015). | INFERRED, so a name is never turned into a dictionary word |
| FR-011 | A bare mark is reported as a bare mark. v1 does not resolve it; the client says so and offers typed entry. Linking a bare mark by photo, place, and time is a v2 candidate. | [MICHAEL 2026-10-02 #33]; v1 split INFERRED |
| FR-012 | A reading with letters outside ASCII, or with a reserved symbol (`#`, `$`, `/`, `:`), abstains with the grammar reason. It is never snapped to the nearest valid code. | [MICHAEL 2026-10-02 #34]; abstain rule INFERRED |
| FR-013 | Codes inside running text, and several codes in one view: the scanner finds every marker pair, partial code (an opening `zz-` without its close, or a closing `-zz` without its open), and bare `zz`, draws a box around each, and asks the person to pick the one to process. It never guesses. A partial code is labeled "Incomplete code. Rescan." | [MICHAEL 2026-10-03 #41] (Q55); label wording INFERRED |
| FR-014 | When a photo holds more than one code, the client lists them all and the person chooses. | INFERRED from "never silently pick the wrong one" |
| FR-016 | For a word code, the client verifies the check word against the scope's list (spec 003 FR-022) before it sends the code. A mismatch goes to Clarify; it is never sent as is and never auto-corrected to another valid code. **PENDING P-2 (default: allow this declared decoder layer on the Confirm screen only, runtime flag off in Release until the bench gate passes; Prabu decides, D-2026-10-19-11).** FR-026 may offer other valid codes on the Confirm screen; nothing is sent until the person taps one or types the code. A `wrong-length` result goes to Abstain with `scan.wrong_length` and typed entry. It is not sent, and no word is added or dropped. | [MICHAEL 2026-10-03 #45] (Q58); `wrong-length` band INFERRED (D-2026-10-04-07) |
| FR-026 | Joint decoder (declared layer, Confirm screen only). **PENDING P-2 (default: allow this declared decoder layer on the Confirm screen only, runtime flag off in Release until the bench gate passes; Prabu decides, D-2026-10-19-11).** After grammar and classification, the shared decoder may compute whole-code offers for one selected pair. It runs only on a list that is on the spec 003 release allowlist (spec 003 FR-025), has N of at least 1,000, and whose version equals `wordlist_version` from `GET /v1`. Its inputs are the engine hypotheses (FR-025), that list, and the check-word function, and nothing else: no resolver, live-code, server, or ground-truth data. (1) Each hypothesis is split by the shared scanner; only three-part hypotheses are used. (2) Per-part floor: a list word w is admissible at position p only if some hypothesis part x at p has `lev(x, w) / len(w) <= floor` (spec 003 FR-003 metric; prototype floor 0.34, frozen). The check word meets the same floor. No position is ever filled from the check equation alone. A part with no letters, or whose length is outside the list's word-length range by more than 1, is never admissible. When either endpoint is tolerant (FR-024), every part must meet the floor at `engine_rank` 1. (3) An offer is a triple of admissible words whose check verifies `ok`. Its cost is the sum, over the three positions, of the smallest integer edit count to any hypothesis part at that position. (4) Only offers with cost at most c1 + `margin_edits` are kept, where c1 is the lowest cost (prototype `margin_edits` = 2, frozen). (5) If more than `max_offers` (prototype 3, frozen) remain, no offer is shown and Clarify falls back to per-word wordlist candidates (FR-006); the set is never truncated. (6) Order: cost ascending, then (d1, d2) list index ascending. (7) Every offer is at most Clarify, on every platform and under any PASS receipt. No offer is preselected or visually emphasized, and a single offer still needs a tap on that offer. Each offer shows, per part, the engine rank-1 text and the offered word, and marks each changed part. (8) Each offer records `source: decoder`, the decoder version, the parameter-set hash, and for each part the supporting `engine_rank` and edit count. | [PRABU, pending] (D-2026-10-19-11); `docs/SPEC.md` 2.5 "lexicon-constrained decoding, ranked candidates, and checksum validation" [PRODUCT] |
| FR-017 | Creation check: after a person writes a code on an object, the client can photograph it and confirm it reads the handwriting back to the same canonical form. The check runs on the device. When the scope needs a uniqueness check, only the canonical code is sent; no photo, crop, or transcript is sent (FR-002; D-2026-10-19-06). A failed read asks the person to rewrite or confirm. **PENDING P-6 (default: ask the person to rewrite the end marks as `zz`, never pass; Prabu decides, D-2026-10-19-15).** A read whose pair used a tolerant marker (FR-024) does not pass the creation check: the person is asked to rewrite the end marks as `zz`. | [MICHAEL 2026-10-03 #45]; flow INFERRED |
| FR-023 | Confirm-only mode. v1.1 ships camera capture confirm-only on both iOS and Android unless a signed ZZ-OCR-QUAL-001 PASS receipt for that platform and engine exists at store submission (RM-064 records it). In confirm-only mode a camera candidate that would be Accept becomes Clarify: the person sees the full canonical code and Confirm, and nothing resolves until they confirm. Every other camera band and every typed band is unchanged. The shared vectors add the camera Accept rows again with `confirm_only: true`, expecting Clarify. Threshold numbers are set only once the Q34 corpus exists. | D-2026-10-10-03 (ADOPTED); D-2026-10-13-05 (ACCEPTED, Danny 2026-10-14, [#170](https://github.com/Zero-State-LLC/zzthis/issues/170#issuecomment-6175348667)); RM-065 |
| FR-015 | Before snapping is turned off for a part, the client runs the near-word check (`docs/SPEC.md` Section 2.2a G1, spec 003 FR-021). A letters-only part within edit distance 2 of a wordlist word goes to Clarify with the candidates and the part as written. The part is read as written only after the person picks that. A misread word such as `coper` is never silently kept as field data, and never silently snapped. | INFERRED, PR #43 review |

## Semantic-boundary invariant (CANON-SHADOW; issue #81)

Capture is a perception adapter, not an authority or semantic interpreter.

Camera, OCR, handwriting recognition, typing, and future vision models may emit candidate text/symbols, candidate boundaries, and confidence. They MUST NOT assign an operational meaning, choose a semantic profile, authorize a namespace, or decide what a structured code means.

The normal privacy path remains on-device recognition followed by transmission of canonical text. Raw imagery SHOULD remain on the device. If a future server-side vision path is introduced, its spec must define explicit retention, isolation, deletion, and cryptographic artifact/provenance commitments before that path is enabled.

Recognition output flows through spec 003 parsing/canonicalization before any resolver lookup. Semantic interpretation, if a future structured profile is present, happens only after spec 002 authorization.

## Decision bands and error states

Q37 is resolved for the prototype parameter values: camera Accept starts at 0.80 confidence and Retry applies below 0.50. These remain parameters, not measured release criteria; a frozen qualification gate config records the values used for a run. The rules below define the mapping and precedence.

| Band | Trigger | What the person sees |
|---|---|---|
| Accept | Grammar passes, every snapped word is above the accept threshold, and the check word verifies (word codes) | The canonical code, then the record view |
| Clarify | Grammar passes, but one or more words fall between the thresholds, the check word fails with one uncertain word, or the classifier returns `confirm` (a near-word, FR-015) | The uncertain word with wordlist candidates and the part as written, or whole-code offers under FR-026 (each with the engine text and changed parts marked; PENDING P-2); pick, confirm, or type it |
| Retry | A marker is missing or cut off, the photo is blurred, glare hides part of the code, the code is small in the frame, or the code is skewed or seen at a steep angle | "Take another photo" with the reason: marker cut off, blur, glare, "Move closer" (the code is small in the frame), or "Try a better angle" (skew or perspective) (D-2026-10-10-23); after two retries, continue to offer rescan or typed entry. No server/cloud read exists in v1 (the server read in US3 is deferred). |
| Abstain | Grammar fails for any reason other than a missing or cut-off marker (that is Retry), including `unsupported-script` and `reserved-symbol` (FR-012). A bare mark also lands here in v1 (FR-011), and so does a word code whose check-word verify returns `wrong-length` (FR-016) | The reason in plain words, and typed entry |

Handles and field codes never reach Accept without a person confirming them (FR-010). In confirm-only mode (FR-023), no camera candidate reaches Accept without a person confirming it.

## Edge cases

- Markers written in capitals: accepted and shown in lowercase (FR-008). The display rule bars a capital-letter zz in our own materials, not in what people write.
- A circled `(zz)` at one end and a plain `zz` at the other: one code (`docs/SPEC.md` Section 2.2a G3).
- Only the opening fiducial visible: Retry, not a guess.
- Only the closing fiducial visible: Retry (INFERRED, D-2026-10-04-06).
- Two endpoint-like `zz` marks with ambiguous pairing: box the plausible candidates and Clarify/pick; never select by payload plausibility or resolver existence.
- A false `zz` in surrounding prose: may be a fiducial candidate, but geometry/pairing and later grammar validation must reject or expose it without silently changing the payload.
- Rotation, skew, perspective, curved/wrapped surfaces, partial occlusion, unequal marker sizes, and candidate-limit overflow are qualification stress cases. Rotation normalization and ROI cropping are permitted; perspective/projective rectification is not. Perspective-dependent, curved/wrapped, unsafe, or over-limit cases must fail closed and never reach payload OCR. A transform cannot create a missing endpoint.
- A smiley or star drawn next to the code: ignored by the text reader; drawn symbols are a separate v2 mode.
- Korean, Japanese, or other non-ASCII words between markers: Abstain with `unsupported-script` in v1 (issue #35 for v2).
- Voice input that sounds like two different wordlist words: Clarify with both candidates, never auto-pick.

## Success criteria

Product-level qualification is defined by [ZZ-OCR-QUAL-001](qualification.md). The protocol defines the corpus, safety metrics, evidence receipt, promotion/no-promotion outcome, change control, and rollback rule. Generic OCR benchmark claims are not acceptance evidence. The gate config freezes scoring parameters (including fiducial IoU and CER normalization), thresholds, and required bucket counts. Each unsigned JCS attestation is signed as a detached Sigstore Cosign blob. The verifier bootstraps the Sigstore public-good TUF trust root independently of candidate inputs and uses a protected policy pinned before the run to allowlist the exact GitHub Actions OIDC issuer and qualification-workflow identity. Both signatures require Rekor inclusion proof and signed entry timestamps; the trusted workflow gates final execution on pre-run publication and captures execution times itself. Missing or untrusted policy, identity, or evidence makes the result INCOMPLETE/NO_PROMOTION; it does not authorize PASS.

## Out of scope

App product behavior outside capture (zzThat owns the native app implementation), the resolver (spec 002), the wordlist/check-word algorithm (spec 003), cloud OCR, and custom/VLM recognition in v1. Any vision-language model (VLM) is v2 (B12), whether it runs on the device, on Zero State hardware, or on a third-party host. In v1 and v1.1 no VLM runs in the read path (D-2026-10-19-04).

## Privacy and data lifecycle

- Raw v1 scan images are ephemeral app-cache data. They are deleted when the attempt/flow ends and are never uploaded for recognition.
- Recognition evidence is processed locally. Production logs, analytics, crash reports, and API payloads do not contain raw images, OCR candidate text, canonical codes, or tokens.
- The private qualification corpus is governed by [qualification.md](qualification.md); raw private images never enter Git or CI artifacts and are not training data by default.
- A rescan is a new recognition attempt. Clarify may retain only the current attempt's local evidence until the person confirms, retries, types, or leaves the flow.

## Client read pipeline for the v1 build (decided 2026-10-04)

Status: decided. Danny said yes on #74 (2026-10-04). Source: [analysis 2026-10-04](../analysis-2026-10-04.md). The iOS and Android apps both scan, so they need one rule for finding codes in text, or the two apps will disagree. The rows in [spec 003 `vectors.json`](../003-wordlist-checkword/vectors.json) (`scanner`) are the test. The web client in v1 is typing only (spec 005 US6), so it uses steps 3 to 6 on the typed text.

1. Detect candidate terminal `zz` fiducial regions on device. Apply the versioned hard limits for fiducial and pair candidates. If a limit is exceeded, do not truncate, rank, or partially process the frame: show a bounded-resource retry/typed-entry state and do no payload OCR. Pair only plausible opening/closing fiducials that share the same detected baseline and reading order; each pair defines an ROI. Preserve endpoint boxes, pairing score/evidence, baseline/orientation, and any permitted crop/rotation transform. Do not consult resolver/live-code data, payload wordlist proximity, or payload OCR to choose a pair. Box and present every candidate before processing an ambiguous view.
2. Proceed without a tap only when one unambiguous complete pair is the only selectable visual candidate. Otherwise wait for the person's selection; selecting a partial/bare candidate does not trigger payload OCR. Crop and, when the validated same-baseline geometry permits, rotate only the sole or selected complete pair's validated interior ROI; do not perspective/projectively rectify it. Recognize only that interior payload through the platform adapter and normalize it to `RecognitionResult` (plan.md): engine/version, raw candidates, confidence when the engine exposes a meaningful score, and geometry/line provenance when available. Never run payload OCR on unselected candidate pairs at runtime. Apple Vision is the iOS baseline. Android ML Kit and PP-OCR remain candidates until ZZ-OCR-QUAL-001 promotes one. Shared grammar code never receives vendor recognizer objects. Join recognized lines in reading order (top to bottom, then left to right) with spaces. Where line confidence exists, each token remembers its line and a candidate takes the lowest relevant line confidence. Missing confidence is not synthesized; the qualification report must define how that adapter maps evidence to bands before promotion. "Every word" in the band table means every part between the markers, including the check word; markers do not count.
3. Reconstruct normalized candidate evidence with literal boundary markers plus the recognized payload, then run the scanner rules below. The fiducial boxes are structural evidence; their recognition score is not a payload-word confidence.
4. Classify each plain code against the bundled list (Section 2.2a G1): word, field, or confirm.
5. For a word code, verify the check word (spec 003) when the bundled list version equals `wordlist_version` from `GET /v1`. Otherwise skip the local check. The server still verifies.
6. Set the band (table below).
7. One candidate in Accept: resolve it. More than one candidate: list them all and wait for a tap. Never resolve a candidate the person did not pick (FR-013, FR-014).

### Scanner rules

Rules 1, 3, and 6, and the closing-only partial in rule 7, are the D-2026-10-04-06 reading. Rules 4 and 5, and the `zz@` partial in rule 7, are the D-2026-10-04-03 reading. The empty pair in rule 5 and the listing in rule 8 are the D-2026-10-04-11 reading. All were decided on 2026-10-05 (Readings, below). A `zz@` partial that ends a clause, in rule 7, is D-2026-10-05-06, Danny's decision on zzThat #43 (docs/SPEC.md 9a).

1. Replace every character with the Unicode White_Space property (docs/SPEC.md G2 step 1), such as a line break, a tab, or U+00A0, with U+0020.
2. Split the text into tokens at spaces and at hyphen characters (U+002D, U+2010 to U+2015, U+2212). Split a circled marker `(zz)` out of any token as its own token.
3. Set aside punctuation around each token:
   - The exact token `(zz)` split out in rule 2 is a marker as it stands. Rule 3 does not touch it.
   - For every other token, set aside these leading characters: `(`, `[`, U+0022 `"`, U+0027 `'`, U+201C `“`, and U+2018 `‘`.
   - Set aside these trailing characters: `)`, `]`, `.`, `,`, `;`, `!`, `?`, U+0022, U+0027, U+201D `”`, and U+2019 `’`.
   - Set aside a trailing `:` only when what remains is `zz`. Anywhere else the `:` stays, so the grammar reports `reserved-symbol` (FR-012).
   - A token with trailing characters set aside ends a clause. Leading characters never end a clause.
   - A token left empty is not a word, but it still ends a clause if it had trailing characters.
4. A marker is a token equal to `zz` or `(zz)`, in any case. A token that starts with `zz@`, in any case, is an opening marker (Section 2.2a G2 step 5). It can open a pair but never close one. Any text after its `@` is content.

   **PENDING P-1 (default: adopt `marker-confusion-v1` with the exact-first, outer-end, and Clarify-cap rules; Prabu decides, D-2026-10-19-10).** Camera marker detection (FR-024) may also treat a whole token in `marker-confusion-v1` as a candidate terminal fiducial. This is visual evidence only. It does not change this rule, the grammar (`docs/SPEC.md` G3), or typed and voice input.
5. Two markers in a row form a pair, unless: the first one ends a clause; nothing lies between them (text after `zz@` in an opening token counts as lying between) and one of them is joined by a hyphen to a word outside the pair; a token between them ends a clause; or the first marker is joined by a hyphen to the word before it and the second is joined by a hyphen to the word after it (the gap between two hyphenated codes). So `zz-zz` or `(zz) (zz)` on its own is one pair, and the grammar reports `no-content` (Section 2.2a G3).
6. Each pair is a candidate. The grammar input is the text from the start of the first marker to the end of the second marker, with the characters set aside in rule 3 removed and the original separators kept. It is a code (canonical form and kind) or invalid (the parser's reason).
7. A marker in no pair is partial when it does not end a clause and a word follows it. An opening `zz@` token with text after the `@` is partial even when it ends a clause, because the text after its `@` is its word, and its partial text starts at that token. So `see zz@bob.` gives the partial `zz@bob`, not a bare mark (D-2026-10-05-06). The partial text runs to the clause end, the next marker, or the end of the text. An unpaired `zz` or `(zz)` marker (not a `zz@` token) joined by a hyphen to a word before it (not to a marker) is also partial. Its text runs back to the start of the clause, the previous marker, or the start of the text. Such a marker takes only this backward reading, never the forward one, even when a word follows it. Any other unpaired marker is bare.
8. List candidates in reading order. List each canonical code once. Only codes are merged: bare marks, partials, and invalid candidates are each listed where they appear, because each has its own box.

A stray `zz` in running text can still pair with a real marker. The person then sees both candidates and picks. That is the cost of never guessing.

### Prototype band values

Thresholds stay parameters (Q37). The prototype values below are defaults for implementation, not measured qualification results. Qualification freezes the values it evaluates in the gate config.

| Band | Camera trigger | Typed trigger |
|---|---|---|
| Accept | A word code whose check word verifies, with every word at 0.80 confidence or more | A word code whose check word verifies, or a field code, handle, or name as typed |
| Clarify | Any word between 0.50 and 0.80; a near-word (confirm); a check-word mismatch; any field code, handle, or name (FR-010) | A near-word, or a check-word mismatch |
| Retry | A partial candidate, no candidate at all, or a word below 0.50 in a candidate that otherwise passes (Q37). The 0.50 value stays until real scan data tunes it; 0.60 was considered and not adopted (D-2026-10-10-23) | Not used |
| Abstain | An invalid candidate, a word code whose verify returns `wrong-length` (`scan.wrong_length`), or a bare mark (FR-011) | A parser failure (with its reason), a word code whose verify returns `wrong-length` (`scan.wrong_length`), or a bare mark |

Retry reasons (D-2026-10-10-23, [MICHAEL 2026-10-09]). A Retry names one reason, chosen by signal, never by the confidence number alone. A partial marker gives "marker cut off"; blur or glare gives that reason; a code box that is small in the frame gives "Move closer"; a code box with skew or perspective distortion gives "Try a better angle". The size and skew limits are parameters, tuned with the thresholds on real scan data. A retake replaces the earlier photo in v1; combining readings across frames is later (BACKLOG RM-096).

Bands use the local verify only when step 4 ran. When the list versions differ, the server's 400 `wrong-length` maps to `scan.wrong_length` (zzThat spec.md Errors).

After two retries in one scan, v1 continues to offer rescan or typed entry. `photo_reads` remains false: no raw-photo cloud/server read is enabled in v1. A future server/VLM hard-case verifier requires a separate v2 decision.

The creation check (FR-017) runs the same steps on the person's photo and passes when the picked candidate's canonical form equals the minted code.

### Confirm-only mode (FR-023, D-2026-10-13-05)

v1.1 runs this mode on a platform unless a signed PASS receipt for that platform's engine exists at store submission. It changes only the camera column of the table above.

| Band | Camera trigger in confirm-only mode | Typed trigger |
|---|---|---|
| Accept | Never reached from the camera | Unchanged |
| Clarify | Every camera candidate that would be Accept under the table above, shown as the full canonical code with Confirm; plus every Clarify trigger above | Unchanged |
| Retry | Unchanged | Unchanged |
| Abstain | Unchanged | Unchanged |

After Confirm the client resolves the code as it would have from Accept (Client read pipeline step 7). The vectors in [spec 003 `vectors.json`](../003-wordlist-checkword/vectors.json) gain one row for each camera Accept row, marked `confirm_only: true` and expecting Clarify; the existing rows keep their expectations. Adding those rows is the code pull request for RM-065, not this spec change. With a PASS receipt, that platform's camera uses the table above with the receipt's frozen thresholds.

## Batch read (B12 research pilot, 2026-12-08)

Status: research pilot, promoted by operator direction under `specs/SCOPE-GOVERNANCE.md` ([PRD](../../issues/prd-batch-reader.md)). It does not change the v1 or v1.1 capture above: zzThat keeps the Client read pipeline, the Scanner rules and both band tables. Code: `packages/zz-reader`.

A batch read takes one photo of many cartons and reads every code in it, then checks the codes off a packing list held on the device. It differs from the v1 pipeline on purpose:

| v1 pipeline | Batch read pilot |
|---|---|
| Payload OCR runs only on the sole or selected marker pair (step 2) | OCR reads the whole photo, then gives every unsettled text line a second look, enlarged from the full-size photo |
| Wordlist proximity never chooses a pair (step 1) | A misread word is snapped to near list words with lookalike-weighted edits; only triples that pass the check word and the issuer rule (spec 003) are kept |
| The person picks among candidates (step 7) | Every candidate is shown on the photo at once, banded; nothing is resolved |
| Engine: platform adapter (Apple Vision, ML Kit or PP-OCR) | Engine: Tesseract in WebAssembly, in the browser, on the device |

Bands, using the names above:

| Band | When | What the person sees |
|---|---|---|
| Accept | Every word read exactly and the check word passes; or a few letters fixed (weighted cost at most 1.0, or 1.6 with no rival within 4.0) and no other code within 1.5 (3.0 when OCR confidence is under 35) | A green box and a tick on the packing list |
| Clarify | A word rebuilt from the other two through the check word; a near code; a near packing-list code; a code read without markers | An orange box; one tap confirms or rejects |
| Abstain | Code-length text between two-letter markers that no code fits | A red box |

A rebuilt word is never Accept. Confirm-only mode (FR-023) applies unchanged: with it on, every camera Accept is shown as Clarify. With a packing list, each listed code is found, needs a tap, or missing, and an accepted code that is not listed is shown as not on the list. Photos stay on the device; the packing list and results stay in the page until the person copies them.

Evidence so far is synthetic only: on 240 codes in 32 generated pallet photos the pilot read every printed, stenciled and marker-style code and showed no wrong code as Accept; small, poorly lit labels read 65 of 96 with 26 missed. A field bench with real photos and real handwriting is ticket 007.

## Readings (decided 2026-10-05 by established practice, docs/SPEC.md 9a)

The pre-build audit found that the scanner rules, read literally, could not pair a `zz@name` token, dropped codes inside brackets or before a colon, and read `zz-zz` as two bare marks, and that a `wrong-length` code had no band. Each row records the reading the build uses. They were decided on 2026-10-05 by established practice, each with its sources, as Danny asked on #75. The full rows are in `docs/SPEC.md` Section 9a. None of these readings changes `src/lib/grammar.ts`.

| ID | Reading | New `vectors.json` scanner rows |
|---|---|---|
| D-2026-10-04-03 | The `zz@` opener holds content (rules 4, 5, and 7). | `zz@agentsmith-zz` gives the handle `zz-@agentsmith-zz`. `see zz@bob` gives a partial, `zz@bob`. `ai-zz@bob` gives one partial, `zz@bob`, because a `zz@` token reads forward only. `zz copper zz@bob zz` gives a partial, `zz copper`, then the handle `zz-@bob-zz`. `zz@agentsmith-zz` written all in capitals gives the same handle, `zz-@agentsmith-zz`. |
| D-2026-10-04-06 | The punctuation set, Unicode White_Space characters as spaces, the grammar input, and a closing-only fragment as partial, so it bands as Retry (rules 1, 3, 6, and 7). | `(zz-copper-lantern-sky-zz)`, `See zz-copper-lantern-sky-zz: it is on the box`, and the code in curly quotes each give `zz-copper-lantern-sky-zz`. `copper-lantern-sky-zz` gives a partial. `copper-lantern-sky-zz goes to bay 4` gives one partial, `copper-lantern-sky-zz`, because the backward reading wins. `zz "copper lantern zz` gives `zz-copper-lantern-zz`. `zz-time:-zz` stays invalid with `reserved-symbol`, which guards the narrow `:` rule. |
| D-2026-10-04-07 | A word code whose verify returns `wrong-length` goes to Abstain with `scan.wrong_length` (FR-016 and both band tables). | None. The check-word rows `zz-copper-lantern-zz` and `zz-copper-lantern-sky-maple-zz` already return `wrong-length`. |
| D-2026-10-04-11 | An empty pair is one `no-content` candidate unless a marker is joined by a hyphen to a word outside it (rule 5). Only codes are merged (rule 8). | `zz-zz` and `(zz) (zz)` each give one invalid candidate with `no-content`. `zz-copper-lantern-sky-zz zz` gives the code, then a bare mark. `zz. zz.` gives two bare marks. |

## Open questions

| ID | Question | Default |
|---|---|---|
| Q18 | Which recognition engine ships? | REFINED 2026-10-06: on-device and no-cloud remain locked. Apple Vision is the iOS baseline. Android ML Kit and PP-OCR are qualified under ZZ-OCR-QUAL-001 and the winner is pinned from evidence. Custom/VLM readers remain v2. A future VLM may act only as a tiebreaker among whole-code offers the shared decoder already produced (FR-026). It cannot create a candidate, change a part, reorder, hide, or preselect offers; its output is an evidence note and the attempt stays Clarify. An on-device VLM is tried before any online VLM. An online VLM is opt-in per scan, off by default, and needs the server-vision commitments in "Semantic-boundary invariant" and a separate accepted decision first (D-2026-10-19-04). |
| Q33 | Scope of the zzThat app (web, Android, iOS) as a product: which features ship first? | RESOLVED [DELEGATED 2026-10-04, #74]: iOS and Android together with the zzThat spec 001 scope; the web client in spec 005 |
| Q34 | Where the test set of real photos comes from, and consent for using them | RESOLVED [DELEGATED 2026-10-04, #74]: Team-made photos with written consent, no faces or personal data, kept private, used to measure only |
| Q37 | Confidence thresholds for accept, clarify, retry, and abstain, and how read-back errors are measured | PARTIAL [DELEGATED 2026-10-04, #74]: Accept at 0.80 and Retry below 0.50 as parameters; read-back error measurement method remains OPEN |
| Q38 | Where voice input is processed, and whether audio leaves the device | RESOLVED [DELEGATED 2026-10-04, #74]: No voice in v1; later, on the device only |
| Q55 | How is a `zz` inside running text treated? (issue #41) | RESOLVED: box every candidate, the person picks (FR-013) |

## Workflows

| Item | Value |
|---|---|
| Governing workflows | anti-slop-code, production-systems, google-developer-style |
| Owners | Spec: Opus 5.5 through Grok Bot. Decomposition: FORGE. Implementation: cloud coding agent. Filing: SCRIBE. |
| CI to reuse | `.github/workflows/ci.yml`, `site-ci.yml`, `free-security-scan.yml`. Model training runs outside CI; a training workflow needs Danny's yes and a named file. |
