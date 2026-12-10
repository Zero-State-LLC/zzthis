import { describe, expect, it } from "vitest";
import { ENGINE, engineCore, pgmBytes, WORKER_SOURCE } from "../src/engine.ts";

// A stand-in for the Tesseract WebAssembly module, recording what it is asked.
function fakeScope(modelData: Uint8Array | null, initResult = 0) {
  const files = new Map<string, Uint8Array>();
  const calls: string[] = [];
  const scope: Record<string, unknown> = {
    TesseractCore: async () => ({
      FS: {
        writeFile: (p: string, d: Uint8Array) => files.set(p, d),
        unlink: (p: string) => files.delete(p),
      },
      OEM_LSTM_ONLY: 1,
      PSM_SINGLE_BLOCK: 6,
      PSM_SINGLE_LINE: 7,
      PSM_SPARSE_TEXT: 11,
      TessBaseAPI: class {
        Init = () => initResult;
        SetVariable = () => true;
        SetPageSegMode = (m: number) => calls.push(`psm ${m}`);
        SetImageFile = () => calls.push(`image ${files.get("/input")?.length}`);
        GetTSVText = () => "5\t1\t1\t1\t1\t1\t0\t0\t9\t9\t90\tzz";
        Clear = () => calls.push("clear");
      },
    }),
  };
  const loaded: string[] = [];
  const load = async (url: string) => {
    loaded.push(url);
    if (url.endsWith("traineddata.js") && modelData) {
      // the real package sets a global on `window`
      (scope.window as Record<string, unknown>).TESSDATA_ENG = {
        code: "eng",
        gzip: false,
        data: modelData,
      };
    }
  };
  return { scope, files, calls, loaded, load };
}

describe("engineCore", () => {
  it("loads the engine, finds the model, and reads an image", async () => {
    const f = fakeScope(new Uint8Array([1, 2, 3]));
    const stages: string[] = [];
    const core = engineCore(f.scope);
    expect(() => core.ocr(new Uint8Array(1), 11)).toThrow("not loaded");
    await core.init(ENGINE, f.load, (s) => stages.push(s));
    expect(stages).toEqual(["engine", "model", "start"]);
    expect(f.loaded[0]).toMatch(
      /tesseract\.js-core@6\.1\.2\/tesseract-core-(simd-)?lstm\.wasm\.js$/,
    );
    expect(f.loaded[1]).toBe(ENGINE.model);
    expect("window" in f.scope).toBe(false);
    expect("TESSDATA_ENG" in f.scope).toBe(false);
    expect(f.files.has("eng.traineddata")).toBe(false);
    expect(core.ocr(new Uint8Array(20), 6)).toContain("zz");
    core.ocr(new Uint8Array(5), 7);
    core.ocr(new Uint8Array(5), 11);
    expect(f.calls).toEqual([
      "psm 6",
      "image 20",
      "clear",
      "psm 7",
      "image 5",
      "clear",
      "psm 11",
      "image 5",
      "clear",
    ]);
    expect(f.files.has("/input")).toBe(false);
  });
  it("finds a model exported as default and keeps an existing window", async () => {
    const f = fakeScope(null);
    f.scope.window = f.scope;
    const load = async (url: string) => {
      if (url.endsWith("traineddata.js"))
        f.scope.MODEL = { default: { code: "eng", data: [1, 2] } };
    };
    await engineCore(f.scope).init(ENGINE, load, () => undefined);
    expect(f.scope.window).toBe(f.scope);
  });
  it("says so when the model is missing or will not start", async () => {
    await expect(
      engineCore(fakeScope(null).scope).init(
        ENGINE,
        async () => undefined,
        () => undefined,
      ),
    ).rejects.toThrow("could not be found");
    const bad = fakeScope(new Uint8Array([1]), -1);
    await expect(
      engineCore(bad.scope).init(ENGINE, bad.load, () => undefined),
    ).rejects.toThrow("did not start");
  });
});

describe("worker and image bytes", () => {
  it("ships the same core inside the worker", () => {
    expect(WORKER_SOURCE).toContain("importScripts(url)");
    expect(WORKER_SOURCE).toContain("tesseract-core-simd-lstm.wasm.js");
  });
  it("writes a binary PGM header before the pixels", () => {
    const out = pgmBytes(new Uint8Array([7, 8, 9, 10]), 2, 2);
    expect(new TextDecoder().decode(out.subarray(0, 11))).toBe(
      "P5\n2 2\n255\n",
    );
    expect([...out.subarray(11)]).toEqual([7, 8, 9, 10]);
  });
});
