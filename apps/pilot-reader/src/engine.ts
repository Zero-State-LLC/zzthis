// The OCR engine for the page: Tesseract's WebAssembly build in a Web Worker,
// so the page stays responsive. The engine script and the English model load
// from jsDelivr once (pinned versions), then from the browser cache. Photos
// reach the worker in memory; nothing is uploaded.
import type { Engine } from "@zzthis/zz-reader/pipeline";

export const ENGINE = {
  core: "https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2/",
  model: "https://cdn.jsdelivr.net/npm/@tess-data/eng@0.1.3/traineddata.js",
  modelMB: 31,
} as const;

export type Stage = "engine" | "model" | "start" | "fallback";

interface TessApi {
  Init(path: null, lang: string, oem: number): number;
  SetVariable(name: string, value: string): boolean;
  SetPageSegMode(mode: number): void;
  SetImageFile(): void;
  GetTSVText(page: number): string;
  Clear(): void;
}

interface TessModule {
  FS: {
    writeFile(path: string, data: Uint8Array): void;
    unlink(path: string): void;
  };
  TessBaseAPI: new () => TessApi;
  OEM_LSTM_ONLY: number;
  PSM_SINGLE_BLOCK: number;
  PSM_SINGLE_LINE: number;
  PSM_SPARSE_TEXT: number;
}

type Scope = Record<string, unknown> & {
  TesseractCore?: () => Promise<TessModule>;
};

// Runs inside the worker (as source text) or in the page as a fallback, so
// it may only use what it is given: no imports, no closures over this module.
export function engineCore(scope: Scope) {
  const SIMD = new Uint8Array([
    0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1,
    8, 0, 65, 0, 253, 15, 253, 98, 11,
  ]);
  let M: TessModule | null = null;
  let api: TessApi | null = null;
  // The model package sets one global holding { code: "eng", data }.
  const findModel = (before: Set<string>) => {
    for (const key of Object.keys(scope)) {
      if (before.has(key)) continue;
      const v = scope[key] as
        | {
            code?: string;
            data?: Uint8Array;
            default?: { code?: string; data?: Uint8Array };
          }
        | undefined;
      for (const m of [v, v?.default])
        if (m?.code === "eng" && m.data) return { key, data: m.data };
    }
    return null;
  };
  return {
    async init(
      cfg: { core: string; model: string },
      load: (url: string) => Promise<void>,
      progress: (s: Stage) => void,
    ) {
      const simd =
        typeof WebAssembly === "object" && WebAssembly.validate(SIMD);
      progress("engine");
      await load(
        cfg.core +
          (simd
            ? "tesseract-core-simd-lstm.wasm.js"
            : "tesseract-core-lstm.wasm.js"),
      );
      M = await scope.TesseractCore!();
      progress("model");
      const hadWindow = "window" in scope;
      if (!hadWindow) scope.window = scope; // the model package expects a window
      const before = new Set(Object.keys(scope));
      await load(cfg.model);
      const found = findModel(before);
      if (!hadWindow) delete scope.window;
      if (!found)
        throw new Error("The OCR model loaded but could not be found.");
      progress("start");
      M.FS.writeFile(
        "eng.traineddata",
        found.data instanceof Uint8Array
          ? found.data
          : new Uint8Array(found.data),
      );
      delete scope[found.key];
      api = new M.TessBaseAPI();
      if (api.Init(null, "eng", M.OEM_LSTM_ONLY) !== 0)
        throw new Error("The OCR model did not start.");
      M.FS.unlink("eng.traineddata");
      api.SetVariable("user_defined_dpi", "300");
      return { simd };
    },
    ocr(pgm: Uint8Array, psm: number): string {
      if (!M || !api) throw new Error("The reader is not loaded.");
      const mode =
        psm === 6
          ? M.PSM_SINGLE_BLOCK
          : psm === 7
            ? M.PSM_SINGLE_LINE
            : M.PSM_SPARSE_TEXT;
      M.FS.writeFile("/input", pgm);
      api.SetPageSegMode(mode);
      api.SetImageFile();
      const tsv = api.GetTSVText(0);
      api.Clear();
      M.FS.unlink("/input");
      return tsv;
    },
  };
}

// The worker's whole program: the core above plus a message loop.
export const WORKER_SOURCE = `
const core = (${engineCore.toString()})(self);
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      const info = await core.init(m.cfg, async (url) => importScripts(url), (stage) => self.postMessage({ id: m.id, progress: stage }));
      self.postMessage({ id: m.id, ok: true, info });
    } else {
      self.postMessage({ id: m.id, ok: true, tsv: core.ocr(new Uint8Array(m.pgm), m.psm) });
    }
  } catch (err) {
    self.postMessage({ id: m.id, ok: false, error: String((err && err.message) || err) });
  }
};`;

export function pgmBytes(g: Uint8Array, w: number, h: number): Uint8Array {
  const head = new TextEncoder().encode(`P5\n${w} ${h}\n255\n`);
  const out = new Uint8Array(head.length + g.length);
  out.set(head);
  out.set(g, head.length);
  return out;
}

export interface PageEngine {
  init(): Promise<unknown>;
  ocr: Engine;
  mode(): "worker" | "page" | "none";
}

function loadScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = url;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Could not load ${url}`));
    document.head.append(s);
  });
}

type Reply = {
  id: number;
  ok: boolean;
  progress?: Stage;
  error?: string;
  tsv?: string;
  info?: unknown;
};

// A worker first; if the browser will not run one here, the page itself.
export function createEngine(
  onProgress: (s: Stage, err?: unknown) => void,
): PageEngine {
  let worker: Worker | null = null;
  let inPage: ReturnType<typeof engineCore> | null = null;
  let seq = 0;
  let ready: Promise<unknown> | null = null;
  const pending = new Map<
    number,
    { resolve: (r: Reply) => void; reject: (e: Error) => void }
  >();
  const call = (msg: object, transfer: Transferable[] = []) =>
    new Promise<Reply>((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      worker!.postMessage({ ...msg, id }, transfer);
    });
  const startWorker = () => {
    worker = new Worker(
      URL.createObjectURL(
        new Blob([WORKER_SOURCE], { type: "text/javascript" }),
      ),
    );
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const m = e.data;
      const p = pending.get(m.id);
      if (!p) return;
      if (m.progress) return onProgress(m.progress);
      pending.delete(m.id);
      if (m.ok) p.resolve(m);
      else p.reject(new Error(m.error));
    };
    worker.onerror = (e) => {
      for (const p of pending.values())
        p.reject(new Error(e.message || "The OCR worker stopped."));
      pending.clear();
    };
    return call({ type: "init", cfg: ENGINE });
  };
  const startInPage = () => {
    inPage = engineCore(globalThis as unknown as Scope);
    return inPage.init(ENGINE, loadScript, onProgress);
  };
  const engine: PageEngine = {
    mode: () => (inPage ? "page" : worker ? "worker" : "none"),
    init() {
      ready ??= startWorker().catch((err: unknown) => {
        worker?.terminate();
        worker = null;
        onProgress("fallback", err);
        return startInPage();
      });
      return ready;
    },
    async ocr(g, w, h, psm) {
      await engine.init();
      const pgm = pgmBytes(g, w, h);
      if (inPage) {
        await new Promise((r) => setTimeout(r, 0)); // let the page paint between passes
        return inPage.ocr(pgm, psm);
      }
      return (
        (await call({ type: "ocr", pgm: pgm.buffer, psm }, [pgm.buffer])).tsv ??
        ""
      );
    },
  };
  return engine;
}
