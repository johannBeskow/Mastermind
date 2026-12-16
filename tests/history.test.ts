import { describe, expect, it } from "vitest";
import { type GameRecord, formatTime, rankRecords } from "../src/lib/mastermind/history";

const base = { colors: 6, columns: 4, allowDuplicates: true, maxGuesses: 10, helperUsed: false };
const rec = (id: string, won: boolean, moves: number, timeMs: number, finishedAt = 0): GameRecord => ({
  id, won, moves, timeMs, finishedAt, ...base,
});

describe("history", () => {
  it("ranks by guesses, then time, with unsolved games last", () => {
    const ranked = rankRecords([
      rec("a", true, 5, 10_000),
      rec("b", false, 10, 1_000, 2),
      rec("c", true, 4, 60_000),
      rec("d", true, 4, 30_000),
      rec("e", false, 10, 1_000, 5),
    ]);
    expect(ranked.map((r) => r.id)).toEqual(["d", "c", "a", "e", "b"]);
  });

  it("formats durations", () => {
    expect(formatTime(65_430)).toBe("1:05");
    expect(formatTime(65_430, true)).toBe("1:05.4");
  });
});
