# PRD: ready for the next Army competition

Bundle: B12 Advanced Recognition (research), continuing the batch reader pilot
(`prd-batch-reader.md`).
Started: 2026-12-08, by operator direction in an agent session ("continue",
with the commercial viability doc open at "Competitions and solicitations to
target").

## Problem

Army sustainment competitions (xTech, G-TEAD events, Army SBIR openings) come
around every few months and reward a field demonstration. The commercial
viability doc lists what zzThis should have before the next one:

1. A field handwriting bench: Soldier-style writing and stencils on tape,
   cardboard, painted metal and crates, in rain and low light.
2. A batch demo: one phone sweep reconciling a pallet or a Conex against a
   packing list.
3. The ATAK plugin running on a TAK-signed build.
4. A frozen wordlist (bundle B6).
5. A one-page dual-use story: the same reader at a warehouse receiving dock.

The batch reader pilot covers most of item 2 with single photos. Items 1, 3
and 4 need people, access or decisions. This PRD does the parts agents can do
and writes down the rest as HITL tickets.

## Who it is for

- The field team collecting handwriting photos (item 1).
- A receiving clerk sweeping a pallet with several photos (item 2).
- Danny, preparing a competition submission and a sponsor pitch (items 3 to 5).

## User stories

1. As a field team lead, I print a kit of stations, each with codes to write,
   a surface, a tool and a light condition, and hand it to writers.
2. As a field team lead, I name each photo after its station and get the
   bench's truth CSV without typing any codes.
3. As a reviewer, I see that the kit spreads codes across every surface, tool
   and light condition the doc names.
4. As a clerk, I take several photos around one pallet and see each carton
   counted once, from whichever photo read it best.
5. As Danny, I hand a sponsor one page that shows the same reader at an Army
   supply room and at a commercial dock.

## Rules

- Everything in the batch reader PRD still holds: zz-core is the only source
  of the check word, issuer rule and wordlist; 0 wrong Accept; recognition
  runs on the device; demo data only.
- Kit codes are demo codes from zz-core's issuer with a recorded seed, so a
  kit can be rebuilt exactly.
- Field photos never enter this repo if they show people, faces, unit
  markings or places (ticket 007).
- Pitch claims say only what the bench and the repo show, with the date.

## Out of scope

- Writing the ATAK plugin (needs the TAK SDK and signing: ticket 013).
- Freezing the production wordlist (B6: issue #14, Danny and Michael).
- Submitting to any competition.

## Tickets

| Ticket | Type | What |
|---|---|---|
| 010 | AFK | Field handwriting kit: stations, printable sheets, truth from photo names |
| 011 | AFK | Pallet sweep sample: several photos of one pallet against one list |
| 012 | AFK | Dual-use one-pager draft, for Danny and Michael to review |
| 013 | HITL (Danny) | ATAK SDK access, TAK signing, a test device |
| 014 | HITL (Danny) | An Army sponsor and a host unit for the field demo |

Ticket 007 (field bench, HITL) now runs on ticket 010's kit.
