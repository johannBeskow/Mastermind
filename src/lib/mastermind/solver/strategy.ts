import type { Code, GuessRecord, MoveAnalysis, MoveGrade, ProjectionResult, SolverResult } from "../types";
import {
  type CodeSpace,
  codeToIndex,
  configKey,
  encodeFeedback,
  indexToCode,
} from "./codeSpace";

/*
 * The helper's strategy. See docs/ANALYSIS.md for the math behind it.
 *
 * - Opening, and any position with more than EXACT_LIMIT candidates:
 *   "max parts" (Kooi, 2005). Pick the guess that splits the candidates into
 *   the most response classes; on ties prefer a guess that could still be
 *   the secret.
 * - Smaller positions: depth-first branch and bound that minimizes the total
 *   number of guesses, with the depth capped at Knuth's worst case.
 *
 * Over all 1296 secrets of 4x6 this averages 4.346 guesses with a maximum of
 * 5 (Knuth: 4.476 and 5; best known: 4.341 with a maximum of 5).
 */

// Positions with at most this many candidates are solved exactly.
export const EXACT_LIMIT = 300;
// How many guesses the exact search tries per node (the top ones by max parts).
// Trying every guess at the root was measured: slower, and slightly worse overall.
export const GUESS_CAP = 60;
// Past this, a suggestion falls back to the heuristic instead of making the player wait.
export const TIME_BUDGET_MS = 6000;
const MEMO_MAX = 400_000;
// Move rating runs in its own worker, so it can afford to wait longer.
export const ANALYSIS_BUDGET_MS = 30_000;

/*
 * Grade boundaries, as a loss in expected guesses against the helper's move.
 * Calibrated on 4x6 openings: Knuth's 1122 (+0.055) lands on "excellent",
 * 1112 (+0.16) on "inaccuracy" and 1111 (+0.55) on "blunder".
 */
export const GRADE_THRESHOLDS: { grade: MoveGrade; maxLoss: number }[] = [
  { grade: "best", maxLoss: 0.005 },
  { grade: "excellent", maxLoss: 0.06 },
  { grade: "good", maxLoss: 0.15 },
  { grade: "inaccuracy", maxLoss: 0.3 },
  { grade: "mistake", maxLoss: 0.5 },
];

export function gradeFor(loss: number, useless: boolean): MoveGrade {
  if (useless) return "blunder";
  if (loss < -0.005) return "brilliant";
  for (const t of GRADE_THRESHOLDS) if (loss <= t.maxLoss) return t.grade;
  return "blunder";
}

// 0–100 per move; the game's accuracy is the average. A loss of 0.3 scores about 55.
export function scoreFor(loss: number, useless: boolean): number {
  if (useless) return 0;
  return Math.round(100 * Math.exp(-2 * Math.max(0, loss)));
}

// Knuth's worst case per configuration, measured by exhaustive simulation.
// The exact search never plans deeper than this (see ANALYSIS.md §3.4).
export const WORST_CASE_TARGET: Record<string, number> = {
  "2x2": 3, "2x3": 4, "2x4": 4, "2x5": 5, "2x6": 5,
  "3x2": 4, "3x3": 4, "3x4": 4, "3x5": 5, "3x6": 5,
  "4x2": 4, "4x3": 4, "4x4": 4, "4x5": 5, "4x6": 5,
  "2x2-nodup": 2, "2x3-nodup": 3, "2x4-nodup": 3, "2x5-nodup": 4, "2x6-nodup": 4,
  "3x3-nodup": 4, "3x4-nodup": 4, "3x5-nodup": 4, "3x6-nodup": 5,
  "4x4-nodup": 5, "4x5-nodup": 5, "4x6-nodup": 5,
};

// Average and worst number of guesses when following the helper from the
// first move. Shown for the opening, where solving exactly would take too long.
// tests/simulation.test.ts checks these against a full run.
export const OPENING_STATS: Record<string, { average: number; worst: number }> = {
  "2x2": { average: 2, worst: 3 }, "2x3": { average: 2.3333, worst: 3 },
  "2x4": { average: 2.8125, worst: 4 }, "2x5": { average: 3.24, worst: 4 },
  "2x6": { average: 3.6667, worst: 5 }, "3x2": { average: 2.25, worst: 3 },
  "3x3": { average: 2.7037, worst: 4 }, "3x4": { average: 3.25, worst: 4 },
  "3x5": { average: 3.608, worst: 5 }, "3x6": { average: 3.9537, worst: 5 },
  "4x2": { average: 2.75, worst: 4 }, "4x3": { average: 3.0741, worst: 4 },
  "4x4": { average: 3.5352, worst: 4 }, "4x5": { average: 3.944, worst: 5 },
  "4x6": { average: 4.3457, worst: 5 },
  "2x2-nodup": { average: 1.5, worst: 2 }, "2x3-nodup": { average: 2.1667, worst: 3 },
  "2x4-nodup": { average: 2.5, worst: 3 }, "2x5-nodup": { average: 3, worst: 4 },
  "2x6-nodup": { average: 3.4333, worst: 4 }, "3x3-nodup": { average: 2.5, worst: 4 },
  "3x4-nodup": { average: 3, worst: 4 }, "3x5-nodup": { average: 3.2667, worst: 4 },
  "3x6-nodup": { average: 3.6333, worst: 5 }, "4x4-nodup": { average: 3.5833, worst: 5 },
  "4x5-nodup": { average: 3.85, worst: 5 }, "4x6-nodup": { average: 4.0167, worst: 5 },
};

interface ExactResult {
  cost: number; // sum, over the candidates, of the guesses needed to solve each one
  depth: number; // guesses needed for the hardest candidate
  guess: number;
}

const UNSOLVABLE: ExactResult = { cost: Infinity, depth: Infinity, guess: -1 };

class TimeoutError extends Error {}

export class MastermindStrategy {
  readonly space: CodeSpace;
  private readonly key: string;
  private readonly buckets: Int32Array;
  private readonly mask: Uint8Array;
  private readonly memo = new Map<string, ExactResult>();
  private opening: number | null = null;
  private readonly timeBudgetMs: number;

  /**
   * `timeBudgetMs` caps a single suggestion. Tests pass Infinity so results
   * never depend on how fast the machine is.
   */
  constructor(space: CodeSpace, options: { timeBudgetMs?: number } = {}) {
    this.space = space;
    this.timeBudgetMs = options.timeBudgetMs ?? TIME_BUDGET_MS;
    this.key = configKey(space);
    this.buckets = new Int32Array(space.bucketCount);
    this.mask = new Uint8Array(space.size);
  }

  /** Codes consistent with every response received so far. */
  candidates(history: GuessRecord[]): number[] {
    const { size, feedback, pegs } = this.space;
    const rows = history.map((entry) => {
      const g = codeToIndex(this.space, entry.code);
      if (g < 0) throw new Error("errors.invalidHistory");
      return { row: g * size, fb: encodeFeedback(entry.feedback, pegs) };
    });

    const out: number[] = [];
    for (let s = 0; s < size; s++) {
      let ok = true;
      for (const { row, fb } of rows) {
        if (feedback[row + s] !== fb) {
          ok = false;
          break;
        }
      }
      if (ok) out.push(s);
    }
    return out;
  }

  /**
   * Number of response classes `guess` splits S into, and the size of the
   * largest one (not counting the "cracked it" class).
   */
  partition(guess: number, S: readonly number[]): { parts: number; worst: number } {
    const { buckets } = this;
    const { feedback, size, winCode } = this.space;
    buckets.fill(0);
    const row = guess * size;
    let parts = 0;
    let worst = 0;
    for (const s of S) {
      const f = feedback[row + s]!;
      const b = ++buckets[f]!;
      if (b === 1) parts++;
      if (f !== winCode && b > worst) worst = b;
    }
    return { parts, worst };
  }

  /** The non-winning response classes of `guess` on S, largest first. */
  groups(guess: number, S: readonly number[]): number[][] {
    const { feedback, size, winCode, bucketCount } = this.space;
    const row = guess * size;
    const groups: number[][] = [];
    const slot = new Int32Array(bucketCount).fill(-1);
    for (const s of S) {
      const f = feedback[row + s]!;
      if (f === winCode) continue;
      let idx = slot[f]!;
      if (idx < 0) {
        idx = groups.length;
        slot[f] = idx;
        groups.push([]);
      }
      groups[idx]!.push(s);
    }
    return groups.sort((a, b) => b.length - a.length);
  }

  /**
   * Solves S the way the helper would at turn `turn` (0 = first guess): first
   * within Knuth's worst case, then, if that is impossible, with whatever
   * guesses the player has left. Returns null when S is too large or nothing
   * fits; throws TimeoutError when the deadline passes.
   */
  private solveSet(S: number[], turn: number, guessesLeft: number, deadline: number): ExactResult | null {
    if (S.length > EXACT_LIMIT) return null;
    const target = (WORST_CASE_TARGET[this.key] ?? 8) - turn;
    const depths = [...new Set([Math.min(target, guessesLeft), guessesLeft])].filter((d) => d > 0);
    for (const depth of depths) {
      const r = this.exact(S, depth, deadline);
      if (Number.isFinite(r.cost)) return r;
    }
    return null;
  }

  /**
   * Max parts. `2 * parts + isCandidate` orders by parts first and breaks ties
   * in favour of consistent guesses; strict `>` keeps the lowest code otherwise.
   */
  heuristic(S: readonly number[]): number {
    const { mask } = this;
    for (const s of S) mask[s] = 1;
    let best = -1;
    let bestScore = -1;
    for (let g = 0; g < this.space.size; g++) {
      const score = this.partition(g, S).parts * 2 + mask[g]!;
      if (score > bestScore) {
        bestScore = score;
        best = g;
      }
    }
    for (const s of S) mask[s] = 0;
    return best;
  }

  /**
   * Cheapest tree that solves every candidate in S within `depth` guesses.
   * This is C(S, d) in ANALYSIS.md §3.3.
   */
  private exact(S: number[], depth: number, deadline: number): ExactResult {
    const n = S.length;
    if (depth <= 0) return UNSOLVABLE;
    if (n === 1) return { cost: 1, depth: 1, guess: S[0]! };
    if (depth === 1) return UNSOLVABLE;
    if (n === 2) return { cost: 3, depth: 2, guess: S[0]! }; // play one: 1 + 2

    const key = `${depth}|${S.join(",")}`;
    const cached = this.memo.get(key);
    if (cached) return cached;

    const { size } = this.space;
    const { mask } = this;

    // Good guesses usually split S into many classes, so try those first and
    // only keep the top GUESS_CAP.
    for (const s of S) mask[s] = 1;
    const ranked: { g: number; score: number }[] = [];
    for (let g = 0; g < size; g++) {
      const { parts } = this.partition(g, S);
      if (parts === 1 && !mask[g]) continue; // tells us nothing
      ranked.push({ g, score: parts * 2 + mask[g]! });
    }
    for (const s of S) mask[s] = 0;
    ranked.sort((a, b) => b.score - a.score);

    let best = UNSOLVABLE;
    const limit = Math.min(GUESS_CAP, ranked.length);

    for (let i = 0; i < limit; i++) {
      if (performance.now() > deadline) throw new TimeoutError();

      const g = ranked[i]!.g;
      const groups = this.groups(g, S);

      // Lower bound (Lemma 1): a class of m candidates needs at least 2m - 1
      // more guesses, since the next guess can hit at most one of them.
      // `rest` is the bound for the classes not solved yet.
      let rest = 0;
      for (const grp of groups) rest += 2 * grp.length - 1;
      if (n + rest >= best.cost) continue;

      let cost = n; // every candidate pays for this guess
      let maxDepth = 1;
      let ok = true;
      for (const grp of groups) {
        rest -= 2 * grp.length - 1;
        const child = this.exact(grp, depth - 1, deadline);
        cost += child.cost;
        if (!Number.isFinite(child.cost) || cost + rest >= best.cost) {
          ok = false;
          break;
        }
        maxDepth = Math.max(maxDepth, child.depth + 1);
      }

      if (ok && cost < best.cost) best = { cost, depth: maxDepth, guess: g };
    }

    if (this.memo.size > MEMO_MAX) this.memo.clear();
    this.memo.set(key, best);
    return best;
  }

  /** The helper's suggestion for the current position. */
  suggest(history: GuessRecord[], guessesLeft: number): SolverResult {
    const t0 = performance.now();
    const S = this.candidates(history);
    const total = this.space.size;

    if (S.length === 0) {
      throw new Error("errors.noCandidates");
    }

    const finish = (
      guess: number,
      method: SolverResult["method"],
      expectedGuesses: number | null,
      worstCaseGuesses: number | null,
    ): SolverResult => {
      const { worst } = this.partition(guess, S);
      return {
        guess: indexToCode(this.space, guess),
        candidatesRemaining: S.length,
        totalCodes: total,
        worstCase: worst,
        isCandidate: S.includes(guess),
        expectedGuesses,
        worstCaseGuesses,
        method,
        elapsedMs: Math.round(performance.now() - t0),
      };
    };

    if (S.length === 1) return finish(S[0]!, "solved", 1, 1);

    if (history.length === 0) {
      this.opening ??= this.heuristic(S);
      const stats = OPENING_STATS[this.key];
      return finish(this.opening, "opening", stats?.average ?? null, stats?.worst ?? null);
    }

    try {
      const r = this.solveSet(S, history.length, guessesLeft, t0 + this.timeBudgetMs);
      if (r) return finish(r.guess, "exact", r.cost / S.length, r.depth);
    } catch (error) {
      if (!(error instanceof TimeoutError)) throw error;
    }

    return finish(this.heuristic(S), "heuristic", null, null);
  }

  /**
   * Rough total cost of solving n candidates, for classes too big to solve
   * exactly: log-interpolates between 1 candidate (1 guess) and the full
   * space (the opening's measured average). Only matters on the first turn.
   */
  private estimateCost(n: number): number {
    if (n <= 1) return n;
    const opening = OPENING_STATS[this.key]?.average ?? 1 + Math.log2(this.space.size) / 2;
    return n * (1 + ((opening - 1) * Math.log(n)) / Math.log(this.space.size));
  }

  /** Expected guesses to finish if `g` is played now and the helper takes over after it. */
  private expectedFor(
    S: number[],
    g: number,
    turn: number,
    guessesLeft: number,
    deadline: number,
  ): { expected: number; estimated: boolean } {
    let cost = S.length;
    let estimated = false;
    for (const grp of this.groups(g, S)) {
      let r: ExactResult | null = null;
      if (performance.now() < deadline) {
        try {
          r = this.solveSet(grp, turn + 1, Math.max(1, guessesLeft - 1), deadline);
        } catch (error) {
          if (!(error instanceof TimeoutError)) throw error;
        }
      }
      if (r) cost += r.cost;
      else {
        cost += this.estimateCost(grp.length);
        estimated = true;
      }
    }
    return { expected: cost / S.length, estimated };
  }

  /**
   * Rates a guess that was played after `historyBefore`. The loss is how many
   * expected guesses it cost compared to the helper's own move. Pass the real
   * `feedback` to also report how many candidates were actually left.
   */
  analyze(
    historyBefore: GuessRecord[],
    code: Code,
    guessesLeft: number,
    budgetMs = ANALYSIS_BUDGET_MS,
    feedback?: GuessRecord["feedback"],
  ): MoveAnalysis {
    const t0 = performance.now();
    const deadline = t0 + budgetMs;
    const g = codeToIndex(this.space, code);
    if (g < 0) throw new Error("errors.invalidCode");
    const S = this.candidates(historyBefore);
    if (S.length === 0) throw new Error("errors.noCandidates");
    const turn = historyBefore.length;

    // What the helper would have played, and what that was worth.
    let best: number;
    let bestExpected: number;
    let estimated = false;
    if (S.length === 1) {
      best = S[0]!;
      bestExpected = 1;
    } else if (turn === 0 && OPENING_STATS[this.key]) {
      this.opening ??= this.heuristic(S);
      best = this.opening;
      bestExpected = OPENING_STATS[this.key]!.average;
    } else {
      const hint = this.suggest(historyBefore, guessesLeft);
      best = codeToIndex(this.space, hint.guess);
      if (hint.expectedGuesses !== null) bestExpected = hint.expectedGuesses;
      else {
        const e = this.expectedFor(S, best, turn, guessesLeft, deadline);
        bestExpected = e.expected;
        estimated ||= e.estimated;
      }
    }

    // What the player's guess was worth.
    const groups = this.groups(g, S);
    const isCandidate = S.includes(g);
    const useless = groups.length === 1 && !isCandidate && groups[0]!.length === S.length;
    let expected: number;
    if (g === best) expected = bestExpected;
    else {
      const e = this.expectedFor(S, g, turn, guessesLeft, deadline);
      expected = e.expected;
      estimated ||= e.estimated;
    }

    const loss = expected - bestExpected;
    return {
      guess: [...code],
      candidatesBefore: S.length,
      candidatesAfter: feedback
        ? this.candidates([...historyBefore, { code, feedback }]).length
        : 0,
      solved: feedback?.exact === this.space.pegs,
      // A secret lands in class r with probability |S_r| / |S|, so the expected
      // size of what is left is the sum of |S_r|^2 / |S|.
      expectedAfter: groups.reduce((a, grp) => a + grp.length * grp.length, 0) / S.length,
      expectedGuesses: expected,
      bestExpectedGuesses: bestExpected,
      bestGuess: indexToCode(this.space, best),
      loss,
      grade: gradeFor(loss, useless),
      score: scoreFor(loss, useless),
      estimated,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }

  /**
   * What playing `code` now would do: how it splits the candidates, and how
   * the game would go if the helper took over afterwards. The second part is
   * skipped for large positions, where it would take seconds.
   */
  project(history: GuessRecord[], code: Code, guessesLeft: number): ProjectionResult {
    const t0 = performance.now();
    const g = codeToIndex(this.space, code);
    if (g < 0) throw new Error("errors.invalidCode");

    const S = this.candidates(history);
    if (S.length === 0) {
      throw new Error("errors.noCandidates");
    }

    const isCandidate = S.includes(g);
    const groups = this.groups(g, S);
    const worstRemaining = groups[0]?.length ?? 0;
    const averageRemaining = groups.reduce((acc, grp) => acc + grp.length * grp.length, 0) / S.length;
    const distinctResponses = groups.length + (isCandidate ? 1 : 0);
    const useless = distinctResponses === 1 && !isCandidate;

    let expectedGuesses: number | null = null;
    let worstCaseGuesses: number | null = null;

    if (!useless && S.length <= EXACT_LIMIT && guessesLeft > 1) {
      try {
        const deadline = t0 + this.timeBudgetMs;
        let cost = S.length;
        let depth = 1;
        for (const grp of groups) {
          const r = this.solveSet(grp, history.length + 1, guessesLeft - 1, deadline);
          if (!r) throw new TimeoutError();
          cost += r.cost;
          depth = Math.max(depth, r.depth + 1);
        }
        expectedGuesses = cost / S.length;
        worstCaseGuesses = depth;
      } catch (error) {
        if (!(error instanceof TimeoutError)) throw error;
      }
    }

    return {
      guess: [...code],
      candidatesBefore: S.length,
      worstRemaining,
      averageRemaining,
      distinctResponses,
      isCandidate,
      expectedGuesses,
      worstCaseGuesses,
      useless,
      elapsedMs: Math.round(performance.now() - t0),
    };
  }
}
