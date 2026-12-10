# Field handwriting bench: protocol

For ticket 007. The synthetic bench says nothing about real handwriting, real
phones, rain or dusk. This kit collects that evidence with truth that nobody
has to type.

## 1. Plan and print the kit

```sh
node bench/fieldkit.ts plan --out kit --stations 24 --per 3 --seed 1
```

To test the list that will be frozen, add
`--wordlist ../zz-core/wordlists/candidates/prod-v1-rc1.txt` here and to the
`truth` and `run.ts` steps below.

This writes `kit/stations.csv` (the plan), `kit/list.csv` (a packing list of
every kit code) and `kit/sheets.html` (one card per station; print it). Keep
the seed: the same seed rebuilds the same codes.

Each station is one surface (tape, cardboard, painted metal, wood crate), one
tool (marker, paint pen, stencil, chalk) and one light (daylight, warehouse
light, dusk, rain). Any 16 stations in a row pair every surface with every
tool and every light, so 16 is the smallest kit and 24 or 32 give repeats.

## 2. Write

- One writer per station; at least 10 writers across the kit.
- Copy each code from the card exactly, `zz` at both ends, in your own hand.
  Do not trace or neaten it.
- Write a station's codes close together on one surface, so one photo holds
  all of them.
- Stencil stations: cut or assemble the stencil from the card's letters.

## 3. Photograph

- At least three phones, at least 200 photos in all.
- Shoot in the station's light. Rain means wet surface or shooting through
  rain, not a sprayed lens.
- Vary distance and angle: close, arm's length, across the room, from the side.
- Name each photo after its station: `S07-1.jpg`, `S07-2.jpg`. Every photo
  shows all of the station's codes and no other station's.

Never photograph faces, names, unit markings, real labels or anything that
shows where the photo was taken. Photos that show any of these stay out of
this repo and go where Danny decides (ticket 007).

## 4. Score

```sh
node bench/fieldkit.ts truth --photos <photo dir> --stations kit/stations.csv
node bench/run.ts --photos <photo dir> --truth <photo dir>/truth.csv --list kit/list.csv
```

`truth` lists photos whose name names no station and stations with no photo
yet. A photo cut off so that a code is out of frame counts that code as
missed: retake it. Record the bench totals, the
date, the phones and the kit seed in `bench/README.md`.
