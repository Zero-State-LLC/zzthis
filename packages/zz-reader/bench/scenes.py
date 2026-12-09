"""Synthetic pallet photos for the zz batch reader bench.

Each scene is a grid of cartons photographed at an angle. Each carton carries
one zz code: on a printed label, stenciled on the cardboard, or in a
marker-style font. The photo then gets a perspective tilt, uneven light,
blur, sensor noise and JPEG loss. Ground truth goes to scenes.json.

These are synthetic images. They test the pipeline and its error rates;
they do not replace a field bench with real photos and real handwriting.

Usage: python3 scenes.py codes.json out_dir

Writes <name>.png and <name>.pgm per scene, scenes.json (truth and packing
list per scene), and truth.csv (photo,code) for the real-photo mode of run.ts.
"""

import csv
import json
import random
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = "/usr/share/fonts"
PRINTED = [
    "truetype/dejavu/DejaVuSans-Bold.ttf",
    "truetype/liberation/LiberationMono-Bold.ttf",
    "truetype/liberation/LiberationSans-Bold.ttf",
]
STENCIL = ["truetype/dejavu/DejaVuSans-Bold.ttf", "truetype/liberation/LiberationSans-Bold.ttf"]
MARKER = ["ComicRelief-Bold.ttf", "ComicRelief-Regular.ttf"]

ITEMS = [
    "RATIONS, CASE", "WATER, 24 BTL", "BATTERY, BOX", "MEDICAL KIT", "TENT STAKES",
    "FILTER, FUEL", "CABLE, 50 FT", "SANDBAGS, BALE", "OIL, ENGINE 1QT", "GLOVES, WORK",
    "TARP, 12X16", "LIGHT STICKS", "TAPE, DUCT", "ROPE, 100 FT", "PAPER, A4",
]


def find_font(name):
    for p in Path(FONTS).rglob(Path(name).name):
        return str(p)
    raise FileNotFoundError(name)


def font(name, size):
    return ImageFont.truetype(find_font(name), size)


def cardboard(w, h, rnd):
    base = np.array([rnd.randint(150, 185), rnd.randint(115, 140), rnd.randint(75, 95)], np.float32)
    img = np.ones((h, w, 3), np.float32) * base
    grain = cv2.GaussianBlur(np.random.default_rng(rnd.randint(0, 1 << 30)).normal(0, 9, (h, w)).astype(np.float32), (0, 0), 3)
    img += grain[..., None]
    for _ in range(rnd.randint(0, 2)):  # tape strip
        y = rnd.randint(0, h - 1)
        cv2.rectangle(img, (0, y), (w, y + rnd.randint(12, 30)), (190, 170, 130), -1)
    return np.clip(img, 0, 255).astype(np.uint8)


def text_size(draw, text, f):
    b = draw.textbbox((0, 0), text, font=f)
    return b[2] - b[0], b[3] - b[1], b


def printed_label(code, item, rnd, scale):
    f_code = font(rnd.choice(PRINTED), int(40 * scale))
    f_small = font(PRINTED[0], int(20 * scale))
    tmp = ImageDraw.Draw(Image.new("L", (10, 10)))
    cw, ch, _ = text_size(tmp, code, f_code)
    pad = int(24 * scale)
    w = cw + 2 * pad
    h = ch + int(110 * scale)
    lab = Image.new("RGB", (w, h), (245, 245, 238))
    d = ImageDraw.Draw(lab)
    d.rectangle([2, 2, w - 3, h - 3], outline=(30, 30, 30), width=max(2, int(3 * scale)))
    d.text((pad, int(14 * scale)), item, font=f_small, fill=(25, 25, 25))
    d.text((pad, int(44 * scale)), code, font=f_code, fill=(10, 10, 10))
    d.text((pad, h - int(34 * scale)), f"QTY {rnd.randint(1, 48)}   LOT {rnd.randint(1000, 9999)}", font=f_small, fill=(25, 25, 25))
    return lab


def stencil_text(code, rnd, scale):
    f = font(rnd.choice(STENCIL), int(52 * scale))
    text = code.upper() if rnd.random() < 0.5 else code
    tmp = ImageDraw.Draw(Image.new("L", (10, 10)))
    tw, th, b = text_size(tmp, text, f)
    m = int(10 * scale)
    mask = Image.new("L", (tw + 2 * m, th + 2 * m), 0)
    d = ImageDraw.Draw(mask)
    d.text((m - b[0], m - b[1]), text, font=f, fill=255)
    # stencil bridges: break each letter with thin vertical gaps
    x = m - b[0]
    for ch in text:
        cw = d.textlength(ch, font=f)
        if ch in "abdegopqABDOPQR04689":  # letters with closed counters get bridges
            gx = int(x + cw * 0.5)
            gap = max(3, int(4 * scale))
            d.rectangle([gx - gap // 2, 0, gx + gap // 2, int(m + th * 0.35)], fill=0)
            d.rectangle([gx - gap // 2, int(m + th * 0.7), gx + gap // 2, mask.height], fill=0)
        x += cw
    mask = mask.filter(ImageFilter.GaussianBlur(1.2 * scale))  # spray edge
    return mask


def marker_text(code, rnd, scale):
    f = font(rnd.choice(MARKER), int(46 * scale))
    tmp = ImageDraw.Draw(Image.new("L", (10, 10)))
    tw, th, _ = text_size(tmp, code, f)
    m = int(20 * scale)
    img = Image.new("L", (tw + 2 * m + 40, th + 2 * m + 20), 0)
    x = m
    for ch in code:  # wobble each letter a little, as a hand would
        g = Image.new("L", (int(80 * scale), int(100 * scale)), 0)
        ImageDraw.Draw(g).text((10, 10), ch, font=f, fill=255)
        g = g.rotate(rnd.uniform(-7, 7), resample=Image.BICUBIC)
        img.paste(255, (int(x) - 10, m + rnd.randint(-3, 3) - 10), g)
        x += tmp.textlength(ch, font=f) * rnd.uniform(0.95, 1.08)
    return img.crop((0, 0, int(x) + m, img.height))


def scene(codes, kind, rnd, hard):
    cols, rows = (4, 3) if hard else (3, 2)
    W, H = 3000, 2250
    canvas = np.full((H, W, 3), (70, 75, 80), np.uint8)
    mx, my = int(W * 0.07), int(H * 0.07)  # keep cartons inside the frame after the tilt
    cw, ch = (W - 2 * mx) // cols, (H - 2 * my) // rows
    truth = []
    for i, code in enumerate(codes):
        r, c = divmod(i, cols)
        x0, y0 = mx + c * cw + rnd.randint(4, 30), my + r * ch + rnd.randint(4, 30)
        bw, bh = cw - rnd.randint(30, 70), ch - rnd.randint(30, 70)
        item, box = carton(canvas, code, kind, rnd, (x0, y0, bw, bh), hard)
        truth.append({"code": code, "item": item, "box": box})
    return photo_effects(canvas, rnd, hard, truth)


def carton(canvas, code, kind, rnd, cell, hard):
    """Draw one carton with its code at (x0, y0), bw by bh; return item and label box."""
    x0, y0, bw, bh = cell
    canvas[y0:y0 + bh, x0:x0 + bw] = cardboard(bw, bh, rnd)
    scale = (0.75 if hard else 1.15) * rnd.uniform(0.85, 1.1)
    item = rnd.choice(ITEMS)
    if kind == "printed":
        lab = np.array(printed_label(code, item, rnd, scale))
        ang = rnd.uniform(-6, 6) if hard else rnd.uniform(-3, 3)
        lab = rotate_rgb(lab, ang, (0, 0, 0))
        lh, lw = lab.shape[:2]
        if lw > bw - 10:
            k = (bw - 10) / lw
            lab = cv2.resize(lab, (int(lw * k), int(lh * k)), interpolation=cv2.INTER_AREA)
            lh, lw = lab.shape[:2]
        px = x0 + rnd.randint(5, max(6, bw - lw - 5))
        py = y0 + rnd.randint(5, max(6, bh - lh - 5))
        region = canvas[py:py + lh, px:px + lw]
        alpha = (lab.sum(axis=2) > 0)[..., None]
        region[:] = np.where(alpha, lab, region)
        box = [px, py, px + lw, py + lh]
    else:
        mask = np.array(stencil_text(code, rnd, scale) if kind == "stencil" else marker_text(code, rnd, scale)).astype(np.float32) / 255
        mask = rotate_gray(mask, rnd.uniform(-4, 4))
        mh, mw = mask.shape
        if mw > bw - 10:
            k = (bw - 10) / mw
            mask = cv2.resize(mask, (int(mw * k), int(mh * k)), interpolation=cv2.INTER_AREA)
            mh, mw = mask.shape
        px = x0 + rnd.randint(5, max(6, bw - mw - 5))
        py = y0 + rnd.randint(5, max(6, bh - mh - 5))
        ink = np.array((20, 20, 25) if kind == "stencil" else (15, 25, 90), np.float32)
        region = canvas[py:py + mh, px:px + mw].astype(np.float32)
        region = region * (1 - mask[..., None] * 0.92) + ink * mask[..., None] * 0.92
        canvas[py:py + mh, px:px + mw] = region.astype(np.uint8)
        box = [px, py, px + mw, py + mh]
    return item, box


def sweep(codes, rnd):
    """One pallet face, 4 cartons by 3, photographed three times: the left three
    columns, the right three, and the whole face from further back. Each photo
    frames whole columns, so no label is cut; truth is per photo."""
    kinds = ["printed", "stencil", "marker"]
    cols, rows, cw, ch = 4, 3, 860, 645
    W, H = cols * cw, rows * ch
    face = np.full((H, W, 3), (70, 75, 80), np.uint8)
    cartons = []
    for i, code in enumerate(codes):
        r, c = divmod(i, cols)
        cell = (c * cw + rnd.randint(4, 30), r * ch + rnd.randint(4, 30), cw - rnd.randint(30, 70), ch - rnd.randint(30, 70))
        item, box = carton(face, code, kinds[i % 3], rnd, cell, False)
        cartons.append({"code": code, "item": item, "box": box, "col": c})
    shots = []
    for first, last in ((0, 2), (1, 3), (0, 3)):
        x0, x1 = first * cw, (last + 1) * cw
        mx, my = int((x1 - x0) * 0.08), int(H * 0.08)  # room for the tilt
        img = np.full((H + 2 * my, x1 - x0 + 2 * mx, 3), (70, 75, 80), np.uint8)
        img[my:my + H, mx:mx + x1 - x0] = face[:, x0:x1]
        truth = [
            {"code": t["code"], "item": t["item"], "box": [t["box"][0] - x0 + mx, t["box"][1] + my, t["box"][2] - x0 + mx, t["box"][3] + my]}
            for t in cartons if first <= t["col"] <= last
        ]
        shots.append(photo_effects(img, rnd, False, truth))
    return shots


def rotate_rgb(img, ang, border):
    h, w = img.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, 1)
    cos, sin = abs(M[0, 0]), abs(M[0, 1])
    nw, nh = int(h * sin + w * cos), int(h * cos + w * sin)
    M[0, 2] += nw / 2 - w / 2
    M[1, 2] += nh / 2 - h / 2
    return cv2.warpAffine(img, M, (nw, nh), borderValue=border)


def rotate_gray(img, ang):
    return rotate_rgb(img, ang, 0)


def photo_effects(img, rnd, hard, truth):
    H, W = img.shape[:2]
    j = 0.09 if hard else 0.05
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
    dst = np.float32([[x + rnd.uniform(-j, j) * W, y + rnd.uniform(-j, j) * H] for x, y in src])
    M = cv2.getPerspectiveTransform(src, dst)
    img = cv2.warpPerspective(img, M, (W, H), borderValue=(40, 40, 45))
    for t in truth:
        x0, y0, x1, y1 = t["box"]
        pts = cv2.perspectiveTransform(np.float32([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]]), M)[0]
        t["box"] = [float(pts[:, 0].min()), float(pts[:, 1].min()), float(pts[:, 0].max()), float(pts[:, 1].max())]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    a, b = rnd.uniform(-0.35, 0.35), rnd.uniform(-0.35, 0.35)
    light = 1 + a * (xx / W - 0.5) + b * (yy / H - 0.5)
    if hard:
        cx, cy = rnd.uniform(0, W), rnd.uniform(0, H)
        light *= 1 - 0.35 * np.exp(-(((xx - cx) / (W * 0.25)) ** 2 + ((yy - cy) / (H * 0.25)) ** 2))
    img = np.clip(img.astype(np.float32) * light[..., None] * rnd.uniform(0.75, 1.05), 0, 255)
    sigma = rnd.uniform(1.2, 2.4) if hard else rnd.uniform(0.6, 1.3)
    img = cv2.GaussianBlur(img, (0, 0), sigma)
    img += np.random.default_rng(rnd.randint(0, 1 << 30)).normal(0, 7 if hard else 4, img.shape)
    img = np.clip(img, 0, 255).astype(np.uint8)
    q = rnd.randint(55, 75) if hard else rnd.randint(70, 90)
    img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)  # everything above is RGB
    ok, enc = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, q])
    return cv2.imdecode(enc, cv2.IMREAD_COLOR), truth


def main():
    codes = json.load(open(sys.argv[1]))
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    rnd = random.Random(20261208)
    np.random.seed(7)
    sets = [("printed", False, 8), ("printed", True, 8), ("stencil", False, 8), ("marker", False, 8)]
    scenes = []
    k = 0
    for kind, hard, count in sets:
        for n in range(count):
            per = 12 if hard else 6
            in_scene = codes[k:k + per]
            k += per
            img, truth = scene(in_scene, kind, rnd, hard)
            name = f"{kind}{'-hard' if hard else ''}-{n + 1:02d}"
            cv2.imwrite(str(out / f"{name}.png"), img)
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            Image.fromarray(gray).save(out / f"{name}.pgm")
            # packing list: what is on the photo, minus one carton that was
            # not on the list, plus two that never arrived
            listed = [t["code"] for t in truth[1:]] + codes[k:k + 2]
            k += 2
            scenes.append({"name": name, "kind": kind, "hard": hard, "truth": truth, "packing_list": listed})
    # pallet sweeps: three photos of one pallet face, one packing list
    for n in range(2):
        pallet = codes[k:k + 12]
        k += 12
        listed = pallet[1:] + codes[k:k + 2]
        k += 2
        for side, (img, truth) in zip("abc", sweep(pallet, rnd)):
            name = f"sweep-{n + 1:02d}-{side}"
            cv2.imwrite(str(out / f"{name}.png"), img)
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            Image.fromarray(gray).save(out / f"{name}.pgm")
            scenes.append({"name": name, "kind": "sweep", "hard": False, "sweep": f"sweep-{n + 1:02d}", "truth": truth, "packing_list": listed})
    json.dump(scenes, open(out / "scenes.json", "w"), indent=1)
    with open(out / "truth.csv", "w", newline="") as f:
        rows = csv.writer(f)
        rows.writerow(["photo", "code"])
        for s in scenes:
            for t in s["truth"]:
                rows.writerow([f"{s['name']}.png", t["code"]])
    print(f"wrote {len(scenes)} scenes, {k} codes used")


if __name__ == "__main__":
    main()
