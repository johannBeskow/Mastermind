import type { Code, Feedback } from "./types";

/** Response pegs for `guess` against `secret`. */
export function scoreGuess(secret: Code, guess: Code, colors: number): Feedback {
  if (secret.length !== guess.length) {
    throw new Error("Guess and secret have different lengths.");
  }

  let exact = 0;
  const secretCount = new Array<number>(colors).fill(0);
  const guessCount = new Array<number>(colors).fill(0);

  for (let i = 0; i < secret.length; i++) {
    const s = secret[i]!;
    const g = guess[i]!;
    if (s === g) exact++;
    secretCount[s]!++;
    guessCount[g]!++;
  }

  let common = 0;
  for (let c = 0; c < colors; c++) {
    common += Math.min(secretCount[c]!, guessCount[c]!);
  }

  return { exact, misplaced: common - exact };
}

export function randomSecret(
  columns: number,
  colors: number,
  allowDuplicates: boolean,
  random: () => number = Math.random,
): Code {
  if (allowDuplicates) {
    return Array.from({ length: columns }, () => Math.floor(random() * colors));
  }

  if (colors < columns) {
    throw new Error("Without duplicates there must be at least as many colors as columns.");
  }

  // Partial Fisher–Yates: only the first `columns` positions need shuffling.
  const pool = Array.from({ length: colors }, (_, i) => i);
  for (let i = 0; i < columns; i++) {
    const j = i + Math.floor(random() * (colors - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, columns);
}

export function hasDuplicates(code: readonly (number | null)[]): boolean {
  const seen = new Set<number>();
  for (const c of code) {
    if (c === null) continue;
    if (seen.has(c)) return true;
    seen.add(c);
  }
  return false;
}
