import { useEffect, useRef, useState } from "react";
import { SolverClient } from "../lib/mastermind/solver/solverClient";
import type {
  GameStatus,
  GuessRecord,
  ProjectionResult,
  SolverConfig,
  SolverResult,
} from "../lib/mastermind/types";

export type Async<T> =
  | { kind: "off" }
  | { kind: "loading" }
  | { kind: "ready"; result: T }
  | { kind: "error"; message: string };

interface Options {
  active: boolean;
  config: SolverConfig;
  guesses: GuessRecord[];
  guessesLeft: number;
  status: GameStatus;
  /** The row being built; only projected once every slot is filled. */
  current: (number | null)[];
}

export interface HelperData {
  suggestion: Async<SolverResult>;
  projection: Async<ProjectionResult>;
}

/**
 * Asks the worker for a suggestion whenever the history changes, and for a
 * projection whenever the current row is complete. Answers to outdated
 * requests are dropped.
 */
export function useHelper({ active, config, guesses, guessesLeft, status, current }: Options): HelperData {
  const clientRef = useRef<SolverClient | null>(null);
  const [suggestion, setSuggestion] = useState<Async<SolverResult>>({ kind: "off" });
  const [projection, setProjection] = useState<Async<ProjectionResult>>({ kind: "off" });
  const { pegs, colors, allowDuplicates } = config;
  const enabled = active && status === "playing";

  const rowKey = current.every((c) => c !== null) ? current.join(",") : null;

  useEffect(
    () => () => {
      clientRef.current?.dispose();
      clientRef.current = null;
    },
    [],
  );

  // Suggestion and "current" stats.
  useEffect(() => {
    if (!enabled) {
      setSuggestion({ kind: "off" });
      return;
    }
    clientRef.current ??= new SolverClient();
    let cancelled = false;
    setSuggestion({ kind: "loading" });
    clientRef.current
      .suggest({ pegs, colors, allowDuplicates }, guesses, guessesLeft)
      .then((result) => !cancelled && setSuggestion({ kind: "ready", result }))
      .catch((error: Error) => !cancelled && setSuggestion({ kind: "error", message: error.message }));
    return () => {
      cancelled = true;
    };
  }, [enabled, pegs, colors, allowDuplicates, guesses, guessesLeft]);

  // Projection of the unsubmitted row.
  useEffect(() => {
    if (!enabled || rowKey === null) {
      setProjection({ kind: "off" });
      return;
    }
    clientRef.current ??= new SolverClient();
    const client = clientRef.current;
    const guess = rowKey.split(",").map(Number);
    let cancelled = false;
    setProjection({ kind: "loading" });
    // Small debounce so quickly swapping colors doesn't queue up work.
    const timer = setTimeout(() => {
      client
        .project({ pegs, colors, allowDuplicates }, guesses, guess, guessesLeft)
        .then((result) => !cancelled && setProjection({ kind: "ready", result }))
        .catch((error: Error) => !cancelled && setProjection({ kind: "error", message: error.message }));
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, rowKey, pegs, colors, allowDuplicates, guesses, guessesLeft]);

  return { suggestion, projection };
}
