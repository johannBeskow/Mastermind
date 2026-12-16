import type { Code, Feedback, SolverConfig } from "../types";

/**
 * Every code of a configuration plus the response for every (guess, secret)
 * pair, computed once. After that the solver never compares pegs again; it
 * only reads bytes. For 4x6 that is 1296 codes and a 1296 x 1296 table (1.7 MB).
 */
export interface CodeSpace {
  pegs: number;
  colors: number;
  allowDuplicates: boolean;
  /** Number of valid codes. Codes are referred to by their index, 0..size-1. */
  size: number;
  /** Colors of every code, flattened: code i is digits[i*pegs .. i*pegs+pegs-1]. */
  digits: Uint8Array;
  /** feedback[guess * size + secret], encoded as exact * (pegs + 1) + misplaced. */
  feedback: Uint8Array;
  /** Upper bound on encoded responses, used to size counting arrays. */
  bucketCount: number;
  /** Encoded response for "all pegs exact". */
  winCode: number;
  /** Maps a code read as a base-`colors` number to its index, or -1 if excluded. */
  indexOfRaw: Int32Array;
}

export function encodeFeedback(fb: Feedback, pegs: number): number {
  return fb.exact * (pegs + 1) + fb.misplaced;
}

export function configKey(c: SolverConfig): string {
  return `${c.pegs}x${c.colors}${c.allowDuplicates ? "" : "-nodup"}`;
}

export function buildCodeSpace(config: SolverConfig): CodeSpace {
  const { pegs, colors, allowDuplicates } = config;
  const rawTotal = colors ** pegs;

  const indexOfRaw = new Int32Array(rawTotal).fill(-1);
  const list: number[] = [];
  const tmp = new Array<number>(pegs);

  for (let raw = 0; raw < rawTotal; raw++) {
    let v = raw;
    for (let p = pegs - 1; p >= 0; p--) {
      tmp[p] = v % colors;
      v = Math.floor(v / colors);
    }
    if (!allowDuplicates && new Set(tmp).size !== pegs) continue; // repeated color
    indexOfRaw[raw] = list.length;
    list.push(raw);
  }

  const size = list.length;
  const digits = new Uint8Array(size * pegs);
  const counts = new Uint8Array(size * colors); // how many pegs of each color a code has

  list.forEach((raw, i) => {
    let v = raw;
    for (let p = pegs - 1; p >= 0; p--) {
      const color = v % colors;
      v = Math.floor(v / colors);
      digits[i * pegs + p] = color;
      counts[i * colors + color]!++;
    }
  });

  const width = pegs + 1;
  const feedback = new Uint8Array(size * size);

  for (let g = 0; g < size; g++) {
    const gd = g * pegs;
    const gc = g * colors;
    const row = g * size;
    for (let s = 0; s < size; s++) {
      const sd = s * pegs;
      const sc = s * colors;
      let exact = 0;
      for (let p = 0; p < pegs; p++) {
        if (digits[gd + p] === digits[sd + p]) exact++;
      }
      // Pegs that match in color regardless of position; the misplaced ones
      // are whatever is left after removing the exact matches.
      let common = 0;
      for (let c = 0; c < colors; c++) {
        const a = counts[gc + c]!;
        const b = counts[sc + c]!;
        common += a < b ? a : b;
      }
      feedback[row + s] = exact * width + (common - exact);
    }
  }

  return {
    pegs,
    colors,
    allowDuplicates,
    size,
    digits,
    feedback,
    bucketCount: width * width,
    winCode: pegs * width,
    indexOfRaw,
  };
}

export function codeToIndex(space: CodeSpace, code: Code): number {
  if (code.length !== space.pegs) return -1;
  let raw = 0;
  for (const c of code) {
    if (!Number.isInteger(c) || c < 0 || c >= space.colors) return -1;
    raw = raw * space.colors + c;
  }
  return space.indexOfRaw[raw] ?? -1;
}

export function indexToCode(space: CodeSpace, index: number): Code {
  return Array.from(space.digits.subarray(index * space.pegs, (index + 1) * space.pegs));
}
