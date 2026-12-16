/*
 * Reference implementations used only by the tests. They are deliberately
 * written differently from the production code, so a shared bug is unlikely
 * to slip through both.
 */
import type { CodeSpace } from "../../src/lib/mastermind/solver/codeSpace";
import type { Code } from "../../src/lib/mastermind/types";

/**
 * Response pegs computed by marking pegs off, the way a person scores a
 * physical board: first take out the exact matches, then pair up the rest
 * color by color. No color counting, unlike `scoreGuess` and `buildCodeSpace`.
 */
export function referenceFeedback(secret: Code, guess: Code): { exact: number; misplaced: number } {
  const usedSecret = secret.map(() => false);
  const usedGuess = guess.map(() => false);
  let exact = 0;
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === secret[i]) {
      exact++;
      usedSecret[i] = usedGuess[i] = true;
    }
  }
  let misplaced = 0;
  for (let i = 0; i < guess.length; i++) {
    if (usedGuess[i]) continue;
    for (let j = 0; j < secret.length; j++) {
      if (!usedSecret[j] && secret[j] === guess[i]) {
        usedSecret[j] = true;
        misplaced++;
        break;
      }
    }
  }
  return { exact, misplaced };
}

/** Every code of a configuration, enumerated directly (odometer style). */
export function referenceCodes(pegs: number, colors: number, allowDuplicates: boolean): Code[] {
  const out: Code[] = [];
  const code = new Array<number>(pegs).fill(0);
  for (;;) {
    if (allowDuplicates || new Set(code).size === pegs) out.push([...code]);
    let p = pegs - 1;
    while (p >= 0 && code[p] === colors - 1) code[p--] = 0;
    if (p < 0) return out;
    code[p]!++;
  }
}

/** Response classes of guess g on S, keyed by encoded response. */
export function classesOf(space: CodeSpace, g: number, S: readonly number[]): Map<number, number[]> {
  const classes = new Map<number, number[]>();
  for (const s of S) {
    const f = space.feedback[g * space.size + s]!;
    let c = classes.get(f);
    if (!c) classes.set(f, (c = []));
    c.push(s);
  }
  return classes;
}

export type Step = { guess: number; response: number };
export type Chooser = (S: number[], turn: number, path: readonly Step[]) => number;

/**
 * Builds the full decision tree of a strategy by playing every secret, and
 * reports exact totals. Throws if any secret is not cracked within `limit`.
 */
export function playAll(space: CodeSpace, choose: Chooser, limit = 12) {
  const cache = new Map<string, number>();
  const guessesPerSecret: number[] = [];
  const visits: { key: string; S: number[]; turn: number; guess: number }[] = [];
  const all = [...Array(space.size).keys()];

  for (let secret = 0; secret < space.size; secret++) {
    let S = all;
    let key = "";
    const path: Step[] = [];
    for (let turn = 0; ; turn++) {
      if (turn >= limit) throw new Error(`secret ${secret} not solved within ${limit} guesses`);
      let g = cache.get(key);
      if (g === undefined) {
        g = choose(S, turn, path);
        cache.set(key, g);
        visits.push({ key, S, turn, guess: g });
      }
      const f = space.feedback[g * space.size + secret]!;
      if (f === space.winCode) {
        if (g !== secret) throw new Error(`win response for a guess that is not the secret`);
        guessesPerSecret[secret] = turn + 1;
        break;
      }
      S = S.filter((s) => space.feedback[g! * space.size + s] === f);
      path.push({ guess: g, response: f });
      key += `${g}:${f};`;
    }
  }

  const total = guessesPerSecret.reduce((a, b) => a + b, 0);
  return {
    solved: guessesPerSecret.filter((x) => x > 0).length,
    total,
    average: total / space.size,
    max: Math.max(...guessesPerSecret),
    guessesPerSecret,
    nodes: visits,
  };
}

/* ---------- Baseline strategies (all scan every code as a guess) ---------- */

function pick(space: CodeSpace, S: number[], score: (classes: Map<number, number[]>, g: number) => number[]): number {
  // Lexicographically smallest score wins; ties keep the lowest code index.
  let best = -1;
  let bestScore: number[] = [];
  for (let g = 0; g < space.size; g++) {
    const sc = score(classesOf(space, g, S), g);
    let better = best === -1;
    for (let i = 0; !better && i < sc.length; i++) {
      if (sc[i]! < bestScore[i]!) better = true;
      else if (sc[i]! > bestScore[i]!) break;
    }
    if (better) {
      best = g;
      bestScore = sc;
    }
  }
  return best;
}

/** Knuth (1976): minimize the largest non-winning class, prefer consistent guesses. */
export function knuth(space: CodeSpace): Chooser {
  return (S) => {
    if (S.length <= 2) return S[0]!;
    const inS = new Set(S);
    return pick(space, S, (classes, g) => {
      let worst = 0;
      for (const [f, c] of classes) if (f !== space.winCode) worst = Math.max(worst, c.length);
      return [worst, inS.has(g) ? 0 : 1];
    });
  };
}

/** Max parts alone (Kooi, 2005). */
export function maxParts(space: CodeSpace): Chooser {
  return (S) => {
    if (S.length <= 2) return S[0]!;
    const inS = new Set(S);
    return pick(space, S, (classes, g) => [-classes.size, inS.has(g) ? 0 : 1]);
  };
}

/** Maximum entropy of the response distribution. */
export function maxEntropy(space: CodeSpace): Chooser {
  return (S) => {
    if (S.length <= 2) return S[0]!;
    const inS = new Set(S);
    return pick(space, S, (classes, g) => {
      let h = 0;
      for (const c of classes.values()) {
        const p = c.length / S.length;
        h -= p * Math.log2(p);
      }
      // Round so guesses with mathematically equal entropy tie exactly,
      // regardless of floating-point summation order.
      return [-Math.round(h * 1e9) / 1e9, inS.has(g) ? 0 : 1];
    });
  };
}

/* ---------- Rule checks for the helper ---------- */

/**
 * The max-parts choice as documented: most classes, then consistent guesses,
 * then lowest index. Computed by brute force over every code.
 */
export function documentedMaxParts(space: CodeSpace, S: number[]): number {
  const inS = new Set(S);
  return pick(space, S, (classes, g) => [-classes.size, inS.has(g) ? 0 : 1]);
}

/** G_K(S) as documented in ANALYSIS.md §3.3. */
export function documentedCandidates(space: CodeSpace, S: number[], K: number): number[] {
  const inS = new Set(S);
  const ranked: { g: number; score: number }[] = [];
  for (let g = 0; g < space.size; g++) {
    const parts = classesOf(space, g, S).size;
    if (parts === 1 && !inS.has(g)) continue;
    ranked.push({ g, score: 2 * parts + (inS.has(g) ? 1 : 0) });
  }
  ranked.sort((a, b) => b.score - a.score || a.g - b.g);
  return ranked.slice(0, K).map((r) => r.g);
}

/**
 * C(S, d) from ANALYSIS.md §3.3, evaluated literally: every candidate in
 * G_K(S), every class, no pruning. Only feasible on small boards; used to
 * check that the production search's pruning never discards the optimum.
 */
export function bruteForceCost(space: CodeSpace, S: number[], d: number, K: number, memo = new Map<string, number>()): number {
  if (d <= 0) return Infinity;
  if (S.length === 1) return 1;
  if (d === 1) return Infinity;
  if (S.length === 2) return 3;
  const key = `${d}|${S.join(",")}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  let best = Infinity;
  for (const g of documentedCandidates(space, S, K)) {
    let cost = S.length;
    for (const [f, c] of classesOf(space, g, S)) {
      if (f === space.winCode) continue;
      cost += bruteForceCost(space, c, d - 1, K, memo);
    }
    best = Math.min(best, cost);
  }
  memo.set(key, best);
  return best;
}
