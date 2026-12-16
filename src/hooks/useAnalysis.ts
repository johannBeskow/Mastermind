import { useEffect, useRef, useState } from "react";
import { SolverClient } from "../lib/mastermind/solver/solverClient";
import type { GuessRecord, MoveAnalysis, SolverConfig } from "../lib/mastermind/types";

export type MoveReview =
  | { kind: "loading" }
  | { kind: "ready"; analysis: MoveAnalysis }
  | { kind: "error"; message: string };

interface Options {
  enabled: boolean;
  gameId: string;
  config: SolverConfig;
  guesses: GuessRecord[];
  maxGuesses: number;
}

export interface AnalysisData {
  /** One entry per submitted guess; undefined until it is requested. */
  reviews: (MoveReview | undefined)[];
  /** Mean score of the guesses rated so far (0–100), or null. */
  accuracy: number | null;
  complete: boolean;
}

/**
 * Rates each submitted guess. Uses its own worker so a slow rating (the first
 * guess can take a few seconds) never delays the helper's suggestions.
 * Guesses are rated one at a time, in order.
 */
export function useAnalysis({ enabled, gameId, config, guesses, maxGuesses }: Options): AnalysisData {
  const clientRef = useRef<SolverClient | null>(null);
  const [state, setState] = useState<{ gameId: string; reviews: (MoveReview | undefined)[] }>({
    gameId,
    reviews: [],
  });
  const { pegs, colors, allowDuplicates } = config;

  useEffect(
    () => () => {
      clientRef.current?.dispose();
      clientRef.current = null;
    },
    [],
  );

  // A new game invalidates every rating from the previous one.
  const reviews = state.gameId === gameId ? state.reviews : [];
  useEffect(() => {
    if (state.gameId !== gameId) setState({ gameId, reviews: [] });
  }, [gameId, state.gameId]);

  // Next guess without a rating, if any.
  const pendingIndex = reviews.findIndex((r) => r === undefined);
  const next = pendingIndex === -1 ? (reviews.length < guesses.length ? reviews.length : -1) : pendingIndex;
  const busy = reviews.some((r) => r?.kind === "loading");

  useEffect(() => {
    if (!enabled || next === -1 || busy || state.gameId !== gameId) return;
    clientRef.current ??= new SolverClient();
    const index = next;
    const setReview = (review: MoveReview) =>
      setState((prev) => {
        if (prev.gameId !== gameId) return prev;
        const list = [...prev.reviews];
        list[index] = review;
        return { ...prev, reviews: list };
      });

    setReview({ kind: "loading" });
    clientRef.current
      .analyze(
        { pegs, colors, allowDuplicates },
        guesses.slice(0, index),
        guesses[index]!,
        maxGuesses - index,
      )
      .then((analysis) => setReview({ kind: "ready", analysis }))
      .catch((error: Error) => setReview({ kind: "error", message: error.message }));
  }, [enabled, next, busy, gameId, state.gameId, guesses, pegs, colors, allowDuplicates, maxGuesses]);

  const ready = reviews.filter((r): r is Extract<MoveReview, { kind: "ready" }> => r?.kind === "ready");
  const accuracy =
    ready.length > 0
      ? Math.round(ready.reduce((acc, r) => acc + r.analysis.score, 0) / ready.length)
      : null;

  return {
    reviews,
    accuracy,
    complete: guesses.length > 0 && ready.length === guesses.length,
  };
}
