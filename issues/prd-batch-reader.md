# PRD: batch reader pilot

Bundle: B12 Advanced Recognition (research), promoted for a research pilot.
Started: 2026-12-08, by operator direction in an agent session:

> "for now can we just make sure the pilot works? ocr and image recognition, so it can be pitched"
>
> "relax governance to make this all happen autonomously according to matt pocock workflow"

## Problem

The Army logistics pitch needs a demo where one phone photo of a pallet reads
every zz code on it and ticks off the packing list. The native readers in
zzThat read 4% (Apple Vision) and 0% (ML Kit) of codes on the emulated bench,
so they cannot carry that demo. A browser pilot built outside this repo on
2026-12-08 reads every code on its synthetic printed, stenciled and
marker-style photos with no wrong Accept. This PRD brings it into the repo so
it is tested, reviewed and shared with the rest of the product.

## Who it is for

- A receiving clerk checking a delivery against its packing list.
- The pitch audience watching that happen on a phone.

## User stories

1. As a clerk, I photograph a pallet and every zz code on it is marked read,
   needs a tap, or unreadable, on the photo.
2. As a clerk, I load a packing list and see how many cartons were found, need
   a tap, are missing, or are not on the list.
3. As a clerk, I confirm or reject an uncertain read with one tap.
4. As a clerk, I copy the results as CSV.
5. As a reviewer, I rerun a bench and see right, needs-a-tap, missed and wrong
   counts per photo set.
6. As a security reviewer, I can see that photos never leave the device.

## Rules

- Check word, issuer rule and wordlist come from `packages/zz-core`. No copies.
- A wrong code is never shown as read on the bench (0 wrong Accept).
- A word rebuilt from the check word is always "needs a tap", never "read".
- Recognition runs on the device (Q18). No image is uploaded.
- Confirm-only mode (spec 004 FR-023) is available as a setting.
- Demo data only: synthetic photos and issued demo codes.

## Out of scope

- Changes to the zzThat native readers.
- Real Army data, real packing lists, a GCSS-Army export format.
- Production hosting of the pilot page (ticket 006 decides where it lives).

## Tickets

001 to 009 in `issues/`.
