/*
 * Exhaustive verification of the solver. Everything here is computed over every
 * possible secret of every supported board size: nothing is sampled.
 *
 * 1. The response table matches an independent scoring function on every pair.
 * 2. Every secret is cracked, and the "you won" response only ever comes from
 *    guessing the secret itself.
 * 3. Totals, averages and worst cases are exact and match the published numbers.
 * 4. Every guess the helper makes follows the rules in docs/ANALYSIS.md.
 */
import { describe, expect, it } from "vitest";
import { buildCodeSpace, configKey, indexToCode, type CodeSpace } from "../src/lib/mastermind/solver/codeSpace";
import {
  EXACT_LIMIT,
  GUESS_CAP,
  MastermindStrategy,
  OPENING_STATS,
  WORST_CASE_TARGET,
} from "../src/lib/mastermind/solver/strategy";
import type { GuessRecord, SolverConfig, SolverResult } from "../src/lib/mastermind/types";
import {
  bruteForceCost,
  documentedCandidates,
  documentedMaxParts,
  knuth,
  maxEntropy,
  maxParts,
  playAll,
  referenceCodes,
  referenceFeedback,
} from "./support/reference";

const MAX_GUESSES = 10;

const CONFIGS: SolverConfig[] = [];
for (const allowDuplicates of [true, false])
  for (const pegs of [2, 3, 4])
    for (const colors of [2, 3, 4, 5, 6])
      if (allowDuplicates || colors >= pegs) CONFIGS.push({ pegs, colors, allowDuplicates });

const spaces = new Map<string, CodeSpace>();
function spaceFor(config: SolverConfig): CodeSpace {
  const key = configKey(config);
  if (!spaces.has(key)) spaces.set(key, buildCodeSpace(config));
  return spaces.get(key)!;
}

/** Plays the helper on every secret, keeping what it reported at each decision. */
function playHelper(config: SolverConfig) {
  const space = spaceFor(config);
  // No time budget: results must not depend on how fast the machine is.
  const strategy = new MastermindStrategy(space, { timeBudgetMs: Infinity });
  const reports = new Map<string, SolverResult>();
  const run = playAll(space, (_S, turn, path) => {
    const history: GuessRecord[] = path.map(({ guess, response }) => ({
      code: indexToCode(space, guess),
      feedback: { exact: Math.floor(response / (config.pegs + 1)), misplaced: response % (config.pegs + 1) },
    }));
    const result = strategy.suggest(history, MAX_GUESSES - turn);
    reports.set(path.map((p) => `${p.guess}:${p.response};`).join(""), result);
    return space.indexOfRaw[result.guess.reduce((acc, c) => acc * config.colors + c, 0)]!;
  });
  return { space, run, reports };
}

describe("response table", () => {
  it("matches an independent scoring function on every (guess, secret) pair", () => {
    for (const config of CONFIGS) {
      const space = spaceFor(config);
      const codes = referenceCodes(config.pegs, config.colors, config.allowDuplicates);
      expect(space.size, configKey(config)).toBe(codes.length);
      const width = config.pegs + 1;
      for (let g = 0; g < space.size; g++) {
        expect(indexToCode(space, g)).toEqual(codes[g]);
        for (let s = 0; s < space.size; s++) {
          const { exact, misplaced } = referenceFeedback(codes[s]!, codes[g]!);
          if (space.feedback[g * space.size + s] !== exact * width + misplaced) {
            throw new Error(`${configKey(config)}: mismatch for guess ${codes[g]} vs secret ${codes[s]}`);
          }
        }
      }
    }
  }, 120_000);

  it("produces exactly the 14 valid responses in 4x6, never (3,1)", () => {
    const space = spaceFor({ pegs: 4, colors: 6, allowDuplicates: true });
    const seen = new Set(space.feedback);
    expect(seen.size).toBe(14);
    expect(seen.has(3 * 5 + 1)).toBe(false);
  });
});

describe("baselines", () => {
  const space = () => spaceFor({ pegs: 4, colors: 6, allowDuplicates: true });

  it("Knuth's minimax reproduces his published 4x6 result (5801 guesses, max 5)", () => {
    const r = playAll(space(), knuth(space()));
    expect(r.solved).toBe(1296);
    expect(r.total).toBe(5801);
    expect(r.max).toBe(5);
  }, 60_000);

  it("max parts and max entropy give the figures quoted in the analysis", () => {
    const parts = playAll(space(), maxParts(space()));
    expect([parts.total, parts.max]).toEqual([5668, 6]);
    const entropy = playAll(space(), maxEntropy(space()));
    expect([entropy.total, entropy.max]).toEqual([5722, 6]);
  }, 120_000);
});

describe("helper, exhaustively, on every board size", () => {
  for (const config of CONFIGS) {
    const key = configKey(config);

    it(`${key}: solves every secret, matches its stats, never loses to Knuth, follows the rules`, () => {
      const { space, run, reports } = playHelper(config);
      const k = playAll(space, knuth(space));
      const stats = OPENING_STATS[key]!;

      // 1–3: every secret, exact totals, worst case.
      expect(run.solved).toBe(space.size);
      expect(run.guessesPerSecret.every((n) => n >= 1)).toBe(true);
      expect(run.total).toBe(Math.round(stats.average * space.size));
      expect(run.max).toBe(stats.worst);

      // The depth cap is Knuth's real worst case, and the helper never does worse than Knuth.
      expect(WORST_CASE_TARGET[key]).toBe(k.max);
      expect(run.total).toBeLessThanOrEqual(k.total);
      expect(run.max).toBeLessThanOrEqual(k.max);

      // 4: each decision against the documented rules.
      const small = space.size <= 81; // the unpruned reference search is only fast enough here
      const memo = new Map<string, number>();
      const checked = { solved: 0, maxParts: 0, exact: 0, bruteForce: 0 };
      for (const node of run.nodes) {
        const report = reports.get(node.key)!;
        const left = node.S.map((s) => run.guessesPerSecret[s]! - node.turn);
        const realizedCost = left.reduce((a, b) => a + b, 0);
        const realizedDepth = Math.max(...left);

        if (node.S.length === 1) {
          expect(report.method).toBe("solved");
          expect(node.guess).toBe(node.S[0]);
          checked.solved++;
          continue;
        }
        if (node.turn === 0 || node.S.length > EXACT_LIMIT) {
          // Opening and large positions: max parts, chosen by brute force over every code.
          expect(node.guess).toBe(documentedMaxParts(space, node.S));
          checked.maxParts++;
          continue;
        }

        // Exact search: no timeouts allowed, guess drawn from G_K(S), and the
        // reported cost/depth are what actually happens when the game is played out.
        expect(report.method).toBe("exact");
        expect(documentedCandidates(space, node.S, GUESS_CAP)).toContain(node.guess);
        expect(Math.round(report.expectedGuesses! * node.S.length)).toBe(realizedCost);
        expect(report.worstCaseGuesses).toBe(realizedDepth);
        expect(node.turn + realizedDepth).toBeLessThanOrEqual(k.max);
        checked.exact++;

        // Pruning and caching never discard the optimum of C(S, d).
        if (small) {
          let d = Math.min(k.max - node.turn, MAX_GUESSES - node.turn);
          let optimum = bruteForceCost(space, node.S, d, GUESS_CAP, memo);
          if (!Number.isFinite(optimum)) {
            d = MAX_GUESSES - node.turn;
            optimum = bruteForceCost(space, node.S, d, GUESS_CAP, memo);
          }
          expect(realizedCost).toBe(optimum);
          checked.bruteForce++;
        }
      }

      // Every decision in the tree was checked against one of the rules above.
      expect(checked.solved + checked.maxParts + checked.exact).toBe(run.nodes.length);
    }, 120_000);
  }
});
