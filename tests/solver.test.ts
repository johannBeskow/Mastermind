import { describe, expect, it } from "vitest";
import { randomSecret, scoreGuess } from "../src/lib/mastermind/engine";
import { buildCodeSpace, codeToIndex, indexToCode } from "../src/lib/mastermind/solver/codeSpace";
import { MastermindStrategy } from "../src/lib/mastermind/solver/strategy";

describe("scoreGuess", () => {
  it("counts exact and misplaced pegs with repeated colors", () => {
    // Example from Arklint's README: blue blue red green vs red red blue green.
    expect(scoreGuess([1, 1, 0, 2], [0, 0, 1, 2], 6)).toEqual({ exact: 1, misplaced: 2 });
    expect(scoreGuess([0, 0, 1, 1], [0, 0, 1, 1], 6)).toEqual({ exact: 4, misplaced: 0 });
    expect(scoreGuess([0, 1, 2, 3], [3, 2, 1, 0], 6)).toEqual({ exact: 0, misplaced: 4 });
    expect(scoreGuess([0, 0, 0, 1], [1, 1, 1, 0], 6)).toEqual({ exact: 0, misplaced: 2 });
  });

  it("randomSecret honours the no-repeats option", () => {
    for (let i = 0; i < 200; i++) {
      const code = randomSecret(4, 5, false);
      expect(new Set(code).size).toBe(4);
      expect(code.every((c) => c >= 0 && c < 5)).toBe(true);
    }
  });
});

describe("codeSpace", () => {
  it("has 1296 codes with repeats and 360 without in 4x6", () => {
    expect(buildCodeSpace({ pegs: 4, colors: 6, allowDuplicates: true }).size).toBe(1296);
    expect(buildCodeSpace({ pegs: 4, colors: 6, allowDuplicates: false }).size).toBe(360);
  });

  it("response table agrees with scoreGuess", () => {
    const space = buildCodeSpace({ pegs: 3, colors: 4, allowDuplicates: true });
    for (let g = 0; g < space.size; g += 7) {
      for (let s = 0; s < space.size; s += 5) {
        const fb = scoreGuess(indexToCode(space, s), indexToCode(space, g), 4);
        expect(space.feedback[g * space.size + s]).toBe(fb.exact * 4 + fb.misplaced);
      }
    }
    expect(codeToIndex(space, indexToCode(space, 42))).toBe(42);
  });
});

describe("MastermindStrategy", () => {
  const space = buildCodeSpace({ pegs: 4, colors: 6, allowDuplicates: true });
  const strategy = new MastermindStrategy(space);

  it("opens with 1123 (0012) in 4x6", () => {
    const r = strategy.suggest([], 10);
    expect(r.guess).toEqual([0, 0, 1, 2]);
    expect(r.candidatesRemaining).toBe(1296);
    expect(r.method).toBe("opening");
  });

  it("filters candidates by the history", () => {
    const secret = [3, 1, 4, 1];
    const guess = [0, 0, 1, 2];
    const history = [{ code: guess, feedback: scoreGuess(secret, guess, 6) }];
    const r = strategy.suggest(history, 9);
    const expected = Array.from({ length: space.size }, (_, i) => indexToCode(space, i)).filter(
      (c) => {
        const fb = scoreGuess(c, guess, 6);
        return fb.exact === history[0]!.feedback.exact && fb.misplaced === history[0]!.feedback.misplaced;
      },
    ).length;
    expect(r.candidatesRemaining).toBe(expected);
    expect(r.worstCase).toBeLessThan(expected);
  });

  it("rejects inconsistent responses", () => {
    const history = [
      { code: [0, 0, 0, 0], feedback: { exact: 0, misplaced: 0 } },
      { code: [1, 1, 1, 1], feedback: { exact: 0, misplaced: 0 } },
      { code: [2, 2, 2, 2], feedback: { exact: 0, misplaced: 0 } },
      { code: [3, 3, 3, 3], feedback: { exact: 0, misplaced: 0 } },
      { code: [4, 4, 4, 4], feedback: { exact: 0, misplaced: 0 } },
      { code: [5, 5, 5, 5], feedback: { exact: 0, misplaced: 0 } },
    ];
    expect(() => strategy.suggest(history, 4)).toThrow();
  });

  it("projecting the hint gives the hint's own numbers", () => {
    const secret = [4, 2, 0, 5];
    const first = [0, 0, 1, 2];
    const history = [{ code: first, feedback: scoreGuess(secret, first, 6) }];
    const hint = strategy.suggest(history, 9);
    const proj = strategy.project(history, hint.guess, 9);
    expect(proj.worstRemaining).toBe(hint.worstCase);
    expect(proj.expectedGuesses).toBeCloseTo(hint.expectedGuesses!, 6);
    expect(proj.worstCaseGuesses).toBe(hint.worstCaseGuesses);
  });

  it("flags a guess that rules nothing out", () => {
    const history = [{ code: [0, 0, 0, 0], feedback: { exact: 0, misplaced: 0 } }];
    const proj = strategy.project(history, [0, 0, 0, 0], 9);
    expect(proj.useless).toBe(true);
    expect(proj.worstRemaining).toBe(625);
  });

  it("skips the guess projection for the opening (too large)", () => {
    const proj = strategy.project([], [0, 0, 1, 1], 10);
    expect(proj.worstRemaining).toBe(256);
    expect(proj.expectedGuesses).toBeNull();
  });
});
