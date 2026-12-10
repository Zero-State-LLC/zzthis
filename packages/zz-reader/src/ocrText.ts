// From OCR words to pieces: split on separators, fold lookalike digits to
// letters, and find zz markers as OCR tends to return them.

export type Box = readonly [number, number, number, number];

// One word as an OCR engine returns it. `line` is any key shared by the words
// of one text line, in reading order; `conf` runs from 0 to 100.
export interface OcrWord {
  readonly text: string;
  readonly conf: number;
  readonly box: Box;
  readonly line: string;
}

export interface Piece {
  readonly raw: string;
  // letters only; null marks a blot where a word should be
  readonly l: string | null;
  readonly marker: boolean;
  // index of the OCR word the piece came from
  readonly word: number;
}

const DIGIT_TO_LETTER: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "l",
  "2": "z",
  "3": "e",
  "4": "a",
  "5": "s",
  "6": "b",
  "7": "t",
  "8": "b",
  "9": "g",
  "|": "l",
  "!": "i",
  $: "s",
  "@": "a",
  "€": "e",
  "£": "e",
  "¢": "c",
  "©": "c",
  "®": "r",
};

export function letters(raw: string): string {
  let out = "";
  for (const ch of raw.toLowerCase().normalize("NFKD")) {
    if (ch >= "a" && ch <= "z") out += ch;
    else out += DIGIT_TO_LETTER[ch] ?? "";
  }
  return out;
}

// zz, 22, z2, 2z, ZZ!, or a lone z where one z was lost. Stenciled Z often
// comes back as 7, so 77 counts; ss does not. Seeing a marker wrongly only
// starts a span that must still pass the check word.
const MARKER = /^[z2s7]{1,3}$/;
export function isMarker(raw: string): boolean {
  const t = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  return MARKER.test(t) && (/[z2]/.test(t) || t === "77");
}

const OPEN_ATTACHED = /^(zz|z2|2z|22)([a-z0-9|!$@]{3,})$/i;
const CLOSE_ATTACHED = /^([a-z0-9|!$@]{3,})(zz|z2|2z|22)$/i;
const SEPARATORS = /[\s\-‐-―−_~=·•.,:;/\\'"`()[\]{}<>«»*+^‘-‟…]+/;

// No list word starts or ends with zz, so a marker stuck to a word splits off.
function splitAttached(part: string): {
  open: string | null;
  body: string;
  close: string | null;
} {
  if (isMarker(part)) return { open: null, body: part, close: null };
  const o = OPEN_ATTACHED.exec(part);
  const open = o?.[1] ?? null;
  const rest = o?.[2] ?? part;
  const c = CLOSE_ATTACHED.exec(rest);
  return { open, body: c?.[1] ?? rest, close: c?.[2] ?? null };
}

// Split one line of OCR words into pieces, remembering which OCR word each
// piece came from so a detection can be boxed on the photo.
export function piecesOfLine(lineWords: readonly OcrWord[]): Piece[] {
  const pieces: Piece[] = [];
  lineWords.forEach((w, word) => {
    for (const part of w.text.split(SEPARATORS)) {
      if (!part) continue;
      const { open, body, close } = splitAttached(part);
      if (open) pieces.push({ raw: open, l: null, marker: true, word });
      if (isMarker(body)) {
        pieces.push({ raw: body, l: null, marker: true, word });
      } else {
        const l = letters(body);
        if (l) pieces.push({ raw: body, l, marker: false, word });
        else if (body.length >= 2) {
          pieces.push({ raw: body, l: null, marker: false, word });
        }
      }
      if (close) pieces.push({ raw: close, l: null, marker: true, word });
    }
  });
  return pieces;
}
