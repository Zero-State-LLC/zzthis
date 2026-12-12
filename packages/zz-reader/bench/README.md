# Batch reader bench

Scores `scanPhoto` with the Tesseract CLI, the same engine family and English
model the pilot page runs in the browser. It runs on a developer machine, not in
CI: it needs Tesseract, and Python with OpenCV, NumPy and Pillow.

The scorer exits 1 if any code is shown as read (Accept) that is not on the photo.

## Synthetic scenes

```sh
cd packages/zz-reader
node bench/codes.ts 400 2026 /tmp/bench/codes.json
python3 bench/scenes.py /tmp/bench/codes.json /tmp/bench/scenes
node bench/run.ts --scenes /tmp/bench/scenes --out /tmp/bench/report.json
```

`scenes.py` draws 32 pallet photos of cartons: printed labels (6 per photo),
printed labels small and in poor light (12 per photo), codes stenciled on the
cardboard, and codes in a marker-style font. Each photo gets a perspective tilt,
uneven light, blur, sensor noise and JPEG loss. Each scene also has a packing
list: every code on the photo except one, plus two codes that never arrived.

OCR output is cached by image in `$TMPDIR/zz-bench-tsv`, so a rerun after a
change to decoding only takes seconds.

## Real photos

For the field bench: a folder of photos and a CSV of the codes on each.

```sh
node bench/run.ts --photos <dir> --truth truth.csv [--list packing-list.csv]
```

- `truth.csv`: header row, then `photo,code` with one row per code on a photo
  (`IMG_0412.jpg,zz-copper-cedar-anchor-zz`). The photo name is relative to `<dir>`.
- `packing-list.csv` (optional): header row, then `code,item`. Codes that fail the
  check word are left out.
- Any format Pillow opens; photos are turned upright by their EXIF tag.

Check: run on the synthetic scenes, `--photos /tmp/bench/scenes --truth
/tmp/bench/scenes/truth.csv` gives the same totals as `--scenes` (207 read, 4
taps, 29 missed, 0 wrong on 2026-12-08).

## Field kit

`bench/fieldkit.ts` plans a field handwriting kit (stations of surface, tool
and light, printable sheets, a packing list) and turns photos named after
their station (`S07-1.jpg`) into `truth.csv` for `--photos`. The protocol is
in [FIELD.md](FIELD.md).

## Other wordlists

`--wordlist <list.txt>` on `fieldkit.ts`, `run.ts` and `codes.ts` (fourth
argument) issues and reads codes on another list, such as the release
candidate `../zz-core/wordlists/candidates/prod-v1-rc1.txt`. The default is
`proto-v0`. `node bench/listcheck.ts <list.txt> ...` compares lists: size,
word lengths, code length, number and radio words, and word pairs the reader
could mistake for each other.

## Results

2026-12-08. Tesseract 5.3.4 (Leptonica 1.82), Ubuntu's `eng.traineddata`
(4.1 MB integer model), Node 22.23, Python 3.13, OpenCV 5.0, Pillow 13.0.
Working photo 1,600 px on the long side.

| Photo set                     | Codes | Read (Accept) | Needs a tap | Missed | Wrong Accept |
| ----------------------------- | ----: | ------------: | ----------: | -----: | -----------: |
| Printed labels                |    48 |            47 |           1 |      0 |            0 |
| Printed, small and poorly lit |    96 |            65 |           3 |     28 |            0 |
| Stenciled on cardboard        |    48 |            47 |           0 |      1 |            0 |
| Marker-style font             |    48 |            48 |           0 |      0 |            0 |
| Pallet sweep, per photo       |    60 |            60 |           0 |      0 |            0 |

With the packing list, the small and poorly lit set reads 67 with 4 taps and 25
missed; the other sets do not change. No wrong Accept in either mode.

Pallet sweeps (added the same day, ticket 011): two pallets of 12 cartons,
printed, stenciled and marker-style in turn, each photographed three times
(left three columns, right three, whole face from further back). Counting each
code once per sweep, both sweeps read 12 of 12, with or without the packing
list. The earlier sets' scenes and results are unchanged by the sweep code.

These are synthetic photos. They say how the pipeline behaves, not how it does
on real phones, real handwriting, rain, dirt or curved boxes. That is the field
bench (`issues/007-field-bench.md`).
