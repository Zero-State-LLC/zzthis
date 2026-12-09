"""Pick sample photos from the synthetic scenes for the pilot page.

Writes <id>.jpg and samples.json (title, photos, packing list with items) into
the page's samples folder. A pick is one scene, or a pallet sweep: every scene
whose "sweep" is that name, read in turn. The photos are synthetic; the page
says so.

Usage: python3 bench/samples.py <scenes dir> ../../apps/pilot-reader/samples
       then npx prettier --write ../../apps/pilot-reader/samples/samples.json
"""

import json
import sys
from pathlib import Path

from PIL import Image

PICKS = [
    ("printed-02", "Printed labels", 2000),
    ("stencil-03", "Stenciled cartons", 2000),
    ("marker-02", "Marker-style lettering", 2000),
    ("printed-hard-03", "Far shot, poor light", 2600),
    ("sweep-01", "Pallet sweep, three photos", 2000),
]
SPARE_ITEMS = ["GENERATOR FILTER", "COT, FOLDING", "FIRST AID REFILL", "CHEMLIGHTS, BOX"]


def main():
    src = Path(sys.argv[1])
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    scenes = json.load(open(src / "scenes.json"))
    samples = []
    for i, (name, title, side) in enumerate(PICKS):
        shots = [s for s in scenes if s["name"] == name or s.get("sweep") == name]
        for s in shots:
            img = Image.open(src / f"{s['name']}.png").convert("RGB")
            k = side / max(img.size)
            if k < 1:
                img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
            img.save(out / f"{s['name']}.jpg", "JPEG", quality=72, optimize=True)
        items = {t["code"]: t["item"] for s in shots for t in s["truth"]}
        listed = [
            {"code": c, "item": items.get(c, SPARE_ITEMS[(i + j) % len(SPARE_ITEMS)])}
            for j, c in enumerate(shots[0]["packing_list"])
        ]
        photos = [f"{s['name']}.jpg" for s in shots]
        samples.append({"id": name, "title": title, "photos": photos, "list": listed, "onPhoto": len(items)})
    (out / "samples.json").write_text(json.dumps(samples, indent=1) + "\n")
    print(f"wrote {len(samples)} samples to {out}")


if __name__ == "__main__":
    main()
