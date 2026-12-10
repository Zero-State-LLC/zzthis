"""Pick sample photos from the synthetic scenes for the pilot page.

Writes <id>.jpg and samples.json (title, photo, packing list with items) into
the page's samples folder. The photos are synthetic; the page says so.

Usage: python3 bench/samples.py <scenes dir> ../../apps/pilot-reader/samples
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
]
SPARE_ITEMS = ["GENERATOR FILTER", "COT, FOLDING", "FIRST AID REFILL", "CHEMLIGHTS, BOX"]


def main():
    src = Path(sys.argv[1])
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    scenes = {s["name"]: s for s in json.load(open(src / "scenes.json"))}
    samples = []
    for i, (name, title, side) in enumerate(PICKS):
        s = scenes[name]
        img = Image.open(src / f"{name}.png").convert("RGB")
        k = side / max(img.size)
        if k < 1:
            img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
        img.save(out / f"{name}.jpg", "JPEG", quality=72, optimize=True)
        items = {t["code"]: t["item"] for t in s["truth"]}
        listed = [
            {"code": c, "item": items.get(c, SPARE_ITEMS[(i + j) % len(SPARE_ITEMS)])}
            for j, c in enumerate(s["packing_list"])
        ]
        samples.append({"id": name, "title": title, "photo": f"{name}.jpg", "list": listed, "onPhoto": len(s["truth"])})
    (out / "samples.json").write_text(json.dumps(samples, indent=1) + "\n")
    print(f"wrote {len(samples)} samples to {out}")


if __name__ == "__main__":
    main()
