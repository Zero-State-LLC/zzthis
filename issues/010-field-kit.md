# 010: Field handwriting kit

Type: AFK
PRD: prd-competition-readiness.md
Blocked by: 009
Stories: 1, 2, 3

## What

A kit the field team prints and works from, so ticket 007's photos come with
truth for free. `src/fieldkit.ts` (pure, tested) plans stations: each station
is one surface (tape, cardboard, painted metal, wood crate) written with one
tool (marker, paint pen, stencil, chalk) and photographed in one light
(daylight, warehouse light, dusk, rain), and carries a few demo codes. Every
pairing of surface with tool and of surface with light appears. The CLI
`bench/fieldkit.ts` writes the station table, a packing list, and printable
sheets, and later turns a folder of photos named `S07-...` into the bench's
`truth.csv`. `bench/FIELD.md` is the protocol.

## Done when

- [ ] `plan` covers every surface-tool and surface-light pair and is the same for the same seed
- [ ] `truth` maps photos to their station's codes and reports photos with no station and stations with no photo
- [ ] Printable sheets: one card per station with its ID, codes, surface, tool, light and photo naming rule
- [ ] `bench/FIELD.md`: what to collect, naming, what never to photograph, how to score
- [ ] 100% coverage; CI green

## Notes
