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

- [x] `plan` covers every surface-tool and surface-light pair and is the same for the same seed
- [x] `truth` maps photos to their station's codes and reports photos with no station and stations with no photo
- [x] Printable sheets: one card per station with its ID, codes, surface, tool, light and photo naming rule
- [x] `bench/FIELD.md`: what to collect, naming, what never to photograph, how to score
- [x] 100% coverage; CI green

## Notes

2026-12-08: `src/fieldkit.ts` (planKit, stationsCsv/parseStations, listCsv,
truthFromPhotos/truthCsv, sheetsHtml) and the `bench/fieldkit.ts` CLI. Station
i takes surface i mod 4, tool (i / 4) mod 4 and light (surface + tool) mod 4,
two orthogonal Latin squares, so any 16 stations in a row cover every pair;
past 16 the light turns by one per round. Every photo must show all of its
station's codes (the sheets and FIELD.md say so), because truth gives a photo
every code of its station. A 24-station kit prints as 12 pages, two cards a
page (checked in headless Chrome). Photo names match `S7`, `s07`, `S007`.
