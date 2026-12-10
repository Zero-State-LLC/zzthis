// Page wiring: photos in, boxes on the photo, the packing list ticked off.
import {
  issueDemoCodes,
  parseListedCode,
  PROTO_V0,
  type ListedCode,
} from "@zzthis/zz-reader/codes";
import { makeMatcher } from "@zzthis/zz-reader/ocrDistance";
import {
  fitPhoto,
  scanPhoto,
  type ScanDetection,
} from "@zzthis/zz-reader/pipeline";
import { createEngine, ENGINE, type PageEngine, type Stage } from "./engine.ts";
import {
  byUrgency,
  csv,
  listToText,
  parseList,
  receipt,
  shownBand,
  tally,
  type Confirm,
} from "./receipt.ts";
import {
  confirmButtons,
  decode,
  detailNodes,
  drawDetections,
  el,
  grayOf,
  labelCards,
  rowItem,
  tallyTiles,
} from "./view.ts";

export interface Sample {
  readonly id: string;
  readonly title: string;
  // one photo, or a sweep read in turn into one checklist
  readonly photos: readonly string[];
  readonly list: readonly { readonly code: string; readonly item: string }[];
}

interface ShownPhoto {
  readonly name: string;
  readonly view: HTMLCanvasElement;
  readonly w: number;
  readonly h: number;
  readonly thumb: string;
  detections: readonly ScanDetection[];
}

const FULL_MAX = 3200; // camera photos are cut down to this before line crops
const DEMO_ITEMS = [
  "WATER, 24 BTL",
  "RATIONS, CASE",
  "BATTERY, BOX",
  "MEDICAL KIT",
  "FILTER, FUEL",
  "TARP, 12X16",
  "CABLE, 50 FT",
  "GLOVES, WORK",
];

const sampleList = (s: Sample) =>
  s.list.flatMap((e) => {
    const r = parseListedCode(e.code, e.item);
    return r.ok ? [r.code] : [];
  });

// What the page takes from the browser; the DOM test passes stand-ins.
export interface Browser {
  readonly engine: (onProgress: (s: Stage) => void) => PageEngine;
  readonly photo: (src: Blob | string) => Promise<{
    readonly g: Uint8Array;
    readonly w: number;
    readonly h: number;
    readonly canvas: CanvasImageSource;
  }>;
  readonly copy: (text: string) => Promise<void>;
}

const BROWSER: Browser = {
  engine: createEngine,
  photo: async (src) => grayOf(await decode(src), FULL_MAX),
  copy: (text) => navigator.clipboard.writeText(text),
};

export function startApp(
  doc: Document,
  samples: readonly Sample[],
  browser: Browser = BROWSER,
): void {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    doc.getElementById(id) as T;
  const state = {
    list: [] as ListedCode[],
    listTitle: "Packing list",
    photos: [] as ShownPhoto[],
    current: -1,
    confirm: new Map<string, Confirm>(),
    confirmOnly: false,
    deep: false,
    busy: false,
    ready: false,
  };
  const matcher = makeMatcher(PROTO_V0);
  const shown = (d: ScanDetection) =>
    shownBand(d, state.confirm, state.confirmOnly);
  const log = (text: string) => ($("passlog").textContent = text);
  const progress = (pct: number) => ($("barFill").style.width = `${pct}%`);

  // ---------------------------------------------------------------- engine
  const STAGES: Record<Stage, string> = {
    engine: "Loading the OCR engine…",
    model: `Downloading the English model (${ENGINE.modelMB} MB, once)…`,
    start: "Starting the reader…",
    fallback: "Running the reader in the page instead of a worker…",
  };
  const setEngine = (st: string, text: string) => {
    $("engine").dataset.state = st;
    $("engineText").textContent = text;
  };
  const engine = browser.engine((s) => setEngine("busy", STAGES[s]));
  async function ensureEngine(): Promise<boolean> {
    if (state.ready) return true;
    const btn = $<HTMLButtonElement>("loadBtn");
    btn.disabled = true;
    setEngine("busy", STAGES.engine);
    const t0 = performance.now();
    try {
      await engine.init();
      state.ready = true;
      const where = engine.mode() === "page" ? " (in the page)" : "";
      setEngine(
        "ready",
        `Reader ready in ${((performance.now() - t0) / 1000).toFixed(1)} s. Runs on this device${where}.`,
      );
      btn.hidden = true;
      return true;
    } catch (e) {
      setEngine(
        "error",
        `The reader could not start: ${(e as Error).message}. Check the connection for the first load, then try again.`,
      );
      btn.disabled = false;
      btn.textContent = "Try again";
      return false;
    }
  }
  $("loadBtn").addEventListener("click", () => ensureEngine());

  // ---------------------------------------------------------------- scanning
  const setTools = (on: boolean) => {
    for (const b of doc.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
      "#samples button, #deepBtn, #clearPhotos, #camera, #files",
    ))
      b.disabled = !on;
  };

  async function read(src: Blob | string, name: string): Promise<void> {
    const full = await browser.photo(src);
    const work = fitPhoto(full.g, full.w, full.h);
    const view = el("canvas", { width: work.w, height: work.h });
    view.getContext("2d")?.drawImage(full.canvas, 0, 0, work.w, work.h);
    const photo: ShownPhoto = {
      name,
      view,
      w: work.w,
      h: work.h,
      thumb: view.toDataURL("image/jpeg", 0.6),
      detections: [],
    };
    state.photos.push(photo);
    state.current = state.photos.length - 1;
    render();
    const t0 = performance.now();
    let lines = 0;
    const res = await scanPhoto(
      { ...work, full: { g: full.g, w: full.w, h: full.h } },
      {
        ocr: engine.ocr,
        matcher,
        expected: state.list,
        deep: state.deep,
        onPass(pass, dets) {
          if (pass.name.startsWith("line")) lines += 1;
          photo.detections = dets;
          const what =
            pass.name === "photo"
              ? "Read the whole photo"
              : `Second look at line ${lines}`;
          log(
            `${what} · ${(pass.ms / 1000).toFixed(1)} s · ${dets.filter((d) => d.band !== "abstain").length} codes so far`,
          );
          progress(Math.min(95, 20 + lines * 6));
          render();
        },
      },
    );
    photo.detections = res.detections;
    const n = res.detections.filter((d) => d.band !== "abstain").length;
    const s = (k: number) => (k === 1 ? "" : "s");
    log(
      `Done in ${((performance.now() - t0) / 1000).toFixed(1)} s: ${n} code${s(n)} on this photo, ${lines} line${s(lines)} looked at twice. Tap a box for details.`,
    );
    render();
  }

  async function scan(src: Blob | string, name: string): Promise<void> {
    if (state.busy) return;
    state.busy = true;
    setTools(false);
    log("Reading the photo…");
    progress(8);
    try {
      if (await ensureEngine()) await read(src, name);
    } catch (e) {
      log(`That photo could not be read: ${(e as Error).message}`);
    } finally {
      progress(0);
      state.busy = false;
      setTools(true);
    }
  }

  for (const id of ["camera", "files"]) {
    const input = $<HTMLInputElement>(id);
    input.addEventListener("change", async () => {
      for (const f of input.files ?? []) await scan(f, f.name || "photo");
      input.value = "";
    });
  }
  $("deepBtn").addEventListener("click", () => {
    state.deep = !state.deep;
    $("deepBtn").setAttribute("aria-pressed", String(state.deep));
    $("deepBtn").textContent = state.deep
      ? "Sideways labels: on"
      : "Read sideways labels too";
  });

  // ---------------------------------------------------------------- photo and detail
  // Canvas cannot read light-dark() tokens, so they are resolved through an element.
  const probe = el("i", { hidden: true });
  doc.body.append(probe);
  const colorOf = (token: string) => {
    probe.style.color = `var(${token})`;
    return getComputedStyle(probe).color;
  };
  const canvas = $<HTMLCanvasElement>("canvas");
  function draw(): void {
    const p = state.photos[state.current];
    $("empty").hidden = !!p;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (!p) return ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.width = p.w;
    canvas.height = p.h;
    ctx.drawImage(p.view, 0, 0);
    drawDetections(ctx, p.w, p.detections, shown, state.list.length > 0, {
      accept: colorOf("--ok"),
      clarify: colorOf("--check"),
      abstain: colorOf("--bad"),
      off: colorOf("--off"),
    });
  }
  new MutationObserver(() => draw()).observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  canvas.addEventListener("click", (e) => {
    const p = state.photos[state.current];
    if (!p) return;
    const r = canvas.getBoundingClientRect();
    const k = Math.min(r.width / p.w, r.height / p.h);
    const x = (e.clientX - r.left - (r.width - p.w * k) / 2) / k;
    const y = (e.clientY - r.top - (r.height - p.h * k) / 2) / k;
    const m = Math.max(12, p.w / 80);
    showDetail(
      p.detections.find(
        (d) =>
          d.box &&
          x >= d.box[0] - m &&
          x <= d.box[2] + m &&
          y >= d.box[1] - m &&
          y <= d.box[3] + m,
      ) ?? null,
    );
  });

  const answer = (code: string) => (yes: boolean) => {
    state.confirm.set(code, yes ? "yes" : "no");
    showDetail(null);
    render();
  };
  function showDetail(d: ScanDetection | null): void {
    const box = $("detail");
    box.hidden = !d;
    if (!d) return;
    const band = shown(d);
    const pending =
      state.confirmOnly &&
      d.band === "accept" &&
      !state.confirm.has(d.canonical ?? "");
    box.replaceChildren(
      ...detailNodes(d, band, {
        confirmOnly: pending,
        listOn: state.list.length > 0,
      }),
    );
    if (d.canonical && band === "clarify")
      box.append(confirmButtons("Yes, that's it", answer(d.canonical)));
  }

  // ---------------------------------------------------------------- checklist
  function render(): void {
    const rows = receipt(
      state.photos,
      state.list,
      state.confirm,
      state.confirmOnly,
    );
    $("tally").replaceChildren(...tallyTiles(tally(rows)));
    $("listTitle").textContent = state.list.length
      ? `${state.listTitle} · ${state.list.length} lines`
      : "Codes read";
    $("rows").replaceChildren(
      ...byUrgency(rows).map((r) => {
        const hit = r.hit;
        const open = hit
          ? () => {
              state.current = hit.photo - 1;
              render();
              showDetail(hit.d);
            }
          : null;
        return rowItem(r, open, answer(r.canonical));
      }),
    );
    $("thumbs").replaceChildren(
      ...state.photos.map((p, i) => {
        const count = p.detections.filter((d) => shown(d) === "accept").length;
        const open = () => {
          state.current = i;
          showDetail(null);
          render();
        };
        const b = el(
          "button",
          { type: "button", onclick: open },
          el("img", { src: p.thumb, alt: "" }),
          el("span", { textContent: String(count) }),
        );
        b.setAttribute("aria-current", String(i === state.current));
        b.setAttribute("aria-label", `Photo ${i + 1}: ${p.name}`);
        return b;
      }),
    );
    draw();
  }

  function setList(list: ListedCode[], title: string): void {
    state.list = list;
    state.listTitle = title;
    $<HTMLTextAreaElement>("listText").value = listToText(list);
    $("listProblems").textContent = "";
    try {
      localStorage.setItem(
        "zz-pilot-list",
        JSON.stringify({ title, text: listToText(list) }),
      );
    } catch {
      // storage may be off; the list still works for this visit
    }
    $("sheet").replaceChildren(...labelCards(list));
    render();
  }

  const listText = $<HTMLTextAreaElement>("listText");
  listText.addEventListener(
    "input",
    () =>
      ($("listProblems").textContent = parseList(listText.value).problems.join(
        " · ",
      )),
  );
  $("applyList").addEventListener("click", () => {
    const { list, problems } = parseList(listText.value);
    setList(list, "Packing list");
    $("listProblems").textContent = problems.length
      ? `Left out: ${problems.join(" · ")}`
      : "";
  });
  $("newCodes").addEventListener("click", () =>
    setList(
      issueDemoCodes(8, (Date.now() % 100000) + 1, DEMO_ITEMS),
      "Demo list",
    ),
  );
  $<HTMLInputElement>("confirmOnly").addEventListener("change", (e) => {
    state.confirmOnly = (e.target as HTMLInputElement).checked;
    render();
  });
  $("copyCsv").addEventListener("click", async () => {
    const text = csv(
      receipt(state.photos, state.list, state.confirm, state.confirmOnly),
    );
    try {
      await browser.copy(text);
      $("copyNote").textContent = "Copied.";
    } catch {
      listText.value = text;
      $("copyNote").textContent =
        "Copy was blocked here; the CSV is in the list box below, ready to select.";
      doc.querySelector<HTMLDetailsElement>("details.edit")!.open = true;
    }
  });
  const clear = () => {
    state.photos = [];
    state.current = -1;
    state.confirm.clear();
    showDetail(null);
  };
  $("clearPhotos").addEventListener("click", () => {
    clear();
    log("");
    render();
  });

  for (const s of samples) {
    const start = async () => {
      if (state.busy) return;
      clear();
      setList(sampleList(s), `Sample: ${s.title.toLowerCase()}`);
      for (const [k, src] of s.photos.entries())
        await scan(src, s.photos.length > 1 ? `${s.title} ${k + 1}` : s.title);
    };
    $("samples").append(
      el("button", { type: "button", textContent: s.title, onclick: start }),
    );
  }

  let saved: { title?: string; text?: string } | null = null;
  try {
    saved = JSON.parse(localStorage.getItem("zz-pilot-list") ?? "null");
  } catch {
    // no saved list
  }
  const restored = saved?.text ? parseList(saved.text).list : [];
  const first = samples[0];
  if (restored.length) setList(restored, saved?.title || "Packing list");
  else if (first)
    setList(sampleList(first), `Sample: ${first.title.toLowerCase()}`);
  else render();
}
