// DOM and canvas pieces of the page. Each builds nodes from what it is given;
// app.ts owns the state and the events.
import type { ListedCode } from "@zzthis/zz-reader/codes";
import { toGray } from "@zzthis/zz-reader/image";
import type { ScanDetection } from "@zzthis/zz-reader/pipeline";
import type { Row, Shown, Status } from "./receipt.ts";

const REASONS: Record<string, string> = {
  exact: "Read exactly. Check word matches.",
  "exact-no-markers": "Read exactly without zz marks. Check word matches.",
  corrected:
    "A few letters were misread and fixed. Check word matches and no other code is close.",
  "matched-list": "Matched a code on the packing list.",
  "rebuilt-one-word":
    "One word could not be read; it was rebuilt from the check word. Needs a tap.",
  "near-code": "Close to this code, but not certain. Needs a tap.",
  "probably-on-list": "Probably this packing-list code. Needs a tap.",
  "rebuilt-from-list":
    "Partly read; matches this packing-list code. Needs a tap.",
  "no-markers": "Read without zz marks. Needs a tap.",
  unclear: "Looks like a code but could not be read.",
};
export const why = (reason: string) => REASONS[reason.split(";")[0]!] ?? reason;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...kids: (Node | string)[]
) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

type Picture = CanvasImageSource & { width: number; height: number };

export async function decode(src: Blob | string): Promise<Picture> {
  if (src instanceof Blob) {
    try {
      return await createImageBitmap(src, { imageOrientation: "from-image" });
    } catch {
      // fall through to an <img>
    }
  }
  const img = new Image();
  img.src = src instanceof Blob ? URL.createObjectURL(src) : src;
  await img.decode();
  return img;
}

// Grayscale of a picture, cut down so its long side is at most maxSide.
export function grayOf(img: Picture, maxSide: number) {
  const w0 = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const h0 = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const k = Math.min(1, maxSide / Math.max(w0, h0));
  const canvas = el("canvas", {
    width: Math.round(w0 * k),
    height: Math.round(h0 * k),
  });
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const g = toGray(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    canvas.width,
    canvas.height,
  );
  return { g, w: canvas.width, h: canvas.height, canvas };
}

export interface Colors {
  readonly accept: string;
  readonly clarify: string;
  readonly abstain: string;
  readonly off: string;
}

// A box and a tag on each read: green read, orange needs a tap, red could
// not read, blue read but not on the packing list.
export function drawDetections(
  ctx: CanvasRenderingContext2D,
  w: number,
  dets: readonly ScanDetection[],
  shown: (d: ScanDetection) => Shown,
  listOn: boolean,
  col: Colors,
): void {
  const lw = Math.max(3, w / 400);
  const fs = Math.round(Math.max(16, w / 70));
  ctx.font = `600 ${fs}px Barlow, sans-serif`;
  for (const d of dets) {
    const band = shown(d);
    if (!d.box || band === "rejected") continue;
    const listed = !listOn || d.onList !== false;
    const color =
      band === "accept"
        ? listed
          ? col.accept
          : col.off
        : band === "clarify"
          ? col.clarify
          : col.abstain;
    const [x0, y0, x1, y1] = d.box;
    const pad = lw * 2;
    ctx.lineWidth = lw;
    ctx.strokeStyle = color;
    ctx.setLineDash(
      band === "accept"
        ? []
        : band === "clarify"
          ? [lw * 3, lw * 2]
          : [lw, lw * 1.5],
    );
    ctx.strokeRect(x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad);
    ctx.setLineDash([]);
    const tag =
      band === "accept"
        ? listed
          ? "✓"
          : "not on list"
        : band === "clarify"
          ? "check"
          : "?";
    ctx.fillStyle = color;
    ctx.fillRect(
      x0 - pad,
      Math.max(0, y0 - pad - fs - 8),
      ctx.measureText(tag).width + 12,
      fs + 8,
    );
    ctx.fillStyle = "#fff";
    ctx.fillText(tag, x0 - pad + 6, Math.max(fs + 2, y0 - pad - 6));
  }
}

export function confirmButtons(
  yesText: string,
  answer: (yes: boolean) => void,
): HTMLDivElement {
  return el(
    "div",
    { className: "acts" },
    el("button", {
      type: "button",
      className: "yes",
      textContent: yesText,
      onclick: () => answer(true),
    }),
    el("button", {
      type: "button",
      textContent: "No",
      onclick: () => answer(false),
    }),
  );
}

// What one read on the photo means, for the panel under the photo.
export function detailNodes(
  d: ScanDetection,
  band: Shown,
  note: { confirmOnly: boolean; listOn: boolean },
): Node[] {
  const rows: [string, string][] = [
    [
      "Why",
      note.confirmOnly
        ? "Confirm-only mode: every read needs a tap."
        : why(d.reason),
    ],
    ["OCR saw", d.raw || "nothing legible"],
    [
      "Packing list",
      d.item ?? (note.listOn && d.onList === false ? "not on this list" : ""),
    ],
    [
      "Found by",
      d.pass === "photo" ? "whole-photo read" : `second look (${d.pass})`,
    ],
  ];
  return [
    el("h3", {
      textContent:
        band === "accept"
          ? "Read"
          : band === "clarify"
            ? "Needs a tap"
            : "Could not read",
    }),
    el("div", { className: "code", textContent: d.canonical ?? "no code" }),
    el(
      "dl",
      {},
      ...rows
        .filter(([, v]) => v)
        .flatMap(([k, v]) => [
          el("dt", { textContent: k }),
          el("dd", { textContent: v }),
        ]),
    ),
  ];
}

export const SAY: Record<Status, string> = {
  found: "found",
  check: "need a tap",
  missing: "missing",
  unlisted: "not on list",
};
const TILE: Record<Status, string> = {
  found: "t-ok",
  check: "t-check",
  missing: "t-miss",
  unlisted: "t-off",
};
const MARK: Record<Status, string> = {
  found: "✓",
  check: "?",
  missing: "",
  unlisted: "+",
};

export function tallyTiles(t: Record<Status, number>): HTMLDivElement[] {
  return (["found", "check", "missing", "unlisted"] as const).map((s) =>
    el(
      "div",
      { className: TILE[s] },
      el("b", { textContent: String(t[s]) }),
      el("span", { textContent: SAY[s] }),
    ),
  );
}

// One line of the packing list; open shows where it was read.
export function rowItem(
  r: Row,
  open: (() => void) | null,
  answer: (yes: boolean) => void,
): HTMLLIElement {
  const where = r.hit
    ? `Photo ${r.hit.photo} · ${why(r.hit.d.reason).split(".")[0]}`
    : "Not seen in any photo yet";
  const mid = el(
    "div",
    {},
    el("div", {
      className: "item",
      textContent:
        r.label ||
        (r.status === "unlisted"
          ? "Not on the packing list"
          : "Read from photo"),
    }),
    el("div", { className: "code", textContent: r.canonical }),
    el("div", { className: "why", textContent: where }),
  );
  if (open) {
    mid.style.cursor = "pointer";
    mid.addEventListener("click", open);
  }
  const mark = el("span", { className: "mark", textContent: MARK[r.status] });
  mark.setAttribute("aria-label", SAY[r.status]);
  return el(
    "li",
    { className: `s-${r.status}` },
    mark,
    mid,
    r.status === "check" ? confirmButtons("Yes", answer) : el("span"),
  );
}

// Printable labels for a packing list, to photograph in a demo.
export function labelCards(list: readonly ListedCode[]): HTMLDivElement[] {
  return list.map((e, i) =>
    el(
      "div",
      { className: "label" },
      el("small", { textContent: e.label || "ITEM" }),
      el("strong", { textContent: e.canonical }),
      el("span", {
        textContent: `QTY ${((i * 7) % 40) + 4}   LOT ${4100 + i * 37}`,
      }),
    ),
  );
}
