import type { MoveGrade } from "./types";

// Badge symbol and color for each grade, borrowed from chess.com's game review.
// Names and descriptions live in the translation files (grades.<grade>).
export const GRADE_STYLE: Record<MoveGrade, { symbol: string; color: string }> = {
  brilliant: { symbol: "!!", color: "#1baca6" },
  best: { symbol: "★", color: "#81b64c" },
  excellent: { symbol: "!", color: "#96bc4b" },
  good: { symbol: "✓", color: "#95af8a" },
  inaccuracy: { symbol: "?!", color: "#f7c631" },
  mistake: { symbol: "?", color: "#ffa459" },
  blunder: { symbol: "??", color: "#fa412d" },
};
