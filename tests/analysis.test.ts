import { describe, expect, it } from "vitest";
import { scoreGuess } from "../src/lib/mastermind/engine";
import { buildCodeSpace } from "../src/lib/mastermind/solver/codeSpace";
import { MastermindStrategy, gradeFor } from "../src/lib/mastermind/solver/strategy";

describe("move rating", () => {
  const strategy = new MastermindStrategy(buildCodeSpace({ pegs: 4, colors: 6, allowDuplicates: true }));

  it("maps losses to grades", () => {
    expect(gradeFor(-0.02, false)).toBe("brilliant");
    expect(gradeFor(0, false)).toBe("best");
    expect(gradeFor(0.05, false)).toBe("excellent");
    expect(gradeFor(0.1, false)).toBe("good");
    expect(gradeFor(0.2, false)).toBe("inaccuracy");
    expect(gradeFor(0.4, false)).toBe("mistake");
    expect(gradeFor(0.8, false)).toBe("blunder");
    expect(gradeFor(0, true)).toBe("blunder");
  });

  it("grades 4x6 openings as calibrated", () => {
    expect(strategy.analyze([], [0, 0, 1, 2], 10).grade).toBe("best");
    expect(strategy.analyze([], [0, 0, 1, 1], 10).grade).toBe("excellent");
    expect(strategy.analyze([], [0, 0, 0, 0], 10).grade).toBe("blunder");
  }, 60_000);

  it("following the hint is always best", () => {
    const secret = [2, 5, 5, 1];
    const history = [{ code: [0, 0, 1, 2], feedback: scoreGuess(secret, [0, 0, 1, 2], 6) }];
    const hint = strategy.suggest(history, 9);
    const r = strategy.analyze(history, hint.guess, 9);
    expect(r.grade).toBe("best");
    expect(r.loss).toBe(0);
  });

  it("reports what was left and detects the winning guess", () => {
    const secret = [2, 5, 5, 1];
    const first = { code: [0, 0, 1, 2], feedback: scoreGuess(secret, [0, 0, 1, 2], 6) };
    const r = strategy.analyze([], first.code, 10, undefined, first.feedback);
    expect(r.candidatesAfter).toBe(strategy.candidates([first]).length);
    expect(r.solved).toBe(false);
    const win = strategy.analyze([first], secret, 9, undefined, { exact: 4, misplaced: 0 });
    expect(win.solved).toBe(true);
  });

  it("repeating a guess is a blunder", () => {
    const secret = [2, 5, 5, 1];
    const history = [{ code: [0, 0, 1, 2], feedback: scoreGuess(secret, [0, 0, 1, 2], 6) }];
    const r = strategy.analyze(history, [0, 0, 1, 2], 9);
    expect(r.grade).toBe("blunder");
  });
});
