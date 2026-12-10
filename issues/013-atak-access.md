# 013: ATAK SDK access, TAK signing and a test device

Type: HITL (Danny)
PRD: prd-competition-readiness.md
Blocked by: none
Stories: none directly; the competition demo needs it

## What

The doc's demo runs as an ATAK plugin, because ATAK is where Soldiers already
look. Agents cannot start it without:

1. A tak.gov account with access to the ATAK-CIV plugin SDK for the version
   units run.
2. A path to a TAK-signed build (third-party plugin signing through tak.gov)
   or an agreed alternative for the demo, such as a developer build on a test
   device.
3. One Android test device (or emulator image) with ATAK-CIV installed.
4. A choice of reader inside the plugin: port `packages/zz-reader` to Kotlin
   next to zzThat's Kotlin zz-core, or run the TypeScript reader in a WebView.

## Done when

- [ ] Danny records the account, signing path and device here
- [ ] Danny picks the reader option, and an AFK ticket for a plugin tracer bullet follows

## Notes
