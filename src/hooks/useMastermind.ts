import { useMemo, useReducer } from "react";
import { randomSecret, scoreGuess } from "../lib/mastermind/engine";
import type { Code, GameSettings, GameStatus, GuessRecord } from "../lib/mastermind/types";

type Rules = Pick<GameSettings, "allowDuplicates" | "colors" | "columns" | "maxGuesses">;

export interface GameState {
  /** Lets the history record each game exactly once. */
  id: string;
  rules: Rules;
  secret: Code;
  guesses: GuessRecord[];
  /** Row being built; null is an empty slot. */
  current: (number | null)[];
  /** Selected slot in the current row. */
  cursor: number;
  status: GameStatus;
  /** Timestamp of the first peg placed; the timer starts here. */
  startedAt: number | null;
  endedAt: number | null;
  /** Some guess was submitted with the helper on. */
  helperUsed: boolean;
}

type Action =
  | { type: "new"; rules: Rules }
  | { type: "place"; color: number; now: number }
  | { type: "select"; index: number }
  | { type: "clear"; index: number }
  | { type: "backspace" }
  | { type: "move"; delta: number }
  | { type: "fill"; code: Code; now: number }
  | { type: "submit"; now: number; helperActive: boolean };

function createGame(rules: Rules): GameState {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    rules,
    startedAt: null,
    endedAt: null,
    helperUsed: false,
    secret: randomSecret(rules.columns, rules.colors, rules.allowDuplicates),
    guesses: [],
    current: Array<number | null>(rules.columns).fill(null),
    cursor: 0,
    status: "playing",
  };
}

function nextEmpty(row: (number | null)[], from: number): number {
  for (let k = 1; k <= row.length; k++) {
    const i = (from + k) % row.length;
    if (row[i] === null) return i;
  }
  return Math.min(from + 1, row.length - 1);
}

function reducer(state: GameState, action: Action): GameState {
  if (action.type === "new") return createGame(action.rules);
  if (state.status !== "playing") return state;

  const { columns, allowDuplicates, colors, maxGuesses } = state.rules;

  switch (action.type) {
    case "place": {
      if (action.color < 0 || action.color >= colors) return state;
      const row = [...state.current];
      if (!allowDuplicates) {
        const other = row.findIndex((c, i) => c === action.color && i !== state.cursor);
        if (other !== -1) return state; // color already used in this row
      }
      row[state.cursor] = action.color;
      return {
        ...state,
        current: row,
        cursor: nextEmpty(row, state.cursor),
        startedAt: state.startedAt ?? action.now,
      };
    }
    case "select":
      return { ...state, cursor: Math.max(0, Math.min(columns - 1, action.index)) };
    case "clear": {
      const row = [...state.current];
      row[action.index] = null;
      return { ...state, current: row, cursor: action.index };
    }
    case "backspace": {
      const row = [...state.current];
      let i = state.cursor;
      if (row[i] === null && i > 0) i--;
      row[i] = null;
      return { ...state, current: row, cursor: i };
    }
    case "move":
      return { ...state, cursor: (state.cursor + action.delta + columns) % columns };
    case "fill":
      if (action.code.length !== columns) return state;
      return {
        ...state,
        current: [...action.code],
        cursor: columns - 1,
        startedAt: state.startedAt ?? action.now,
      };
    case "submit": {
      if (state.current.some((c) => c === null)) return state;
      const code = state.current as number[];
      const feedback = scoreGuess(state.secret, code, colors);
      const guesses = [...state.guesses, { code, feedback }];
      const status: GameStatus =
        feedback.exact === columns ? "won" : guesses.length >= maxGuesses ? "lost" : "playing";
      return {
        ...state,
        guesses,
        status,
        startedAt: state.startedAt ?? action.now,
        endedAt: status === "playing" ? null : action.now,
        helperUsed: state.helperUsed || action.helperActive,
        current: Array<number | null>(columns).fill(null),
        cursor: 0,
      };
    }
  }
}

export function useMastermind(initial: Rules) {
  const [state, dispatch] = useReducer(reducer, initial, createGame);

  const actions = useMemo(
    () => ({
      newGame: (rules: Rules) => dispatch({ type: "new", rules }),
      place: (color: number) => dispatch({ type: "place", color, now: Date.now() }),
      select: (index: number) => dispatch({ type: "select", index }),
      clear: (index: number) => dispatch({ type: "clear", index }),
      backspace: () => dispatch({ type: "backspace" }),
      move: (delta: number) => dispatch({ type: "move", delta }),
      fill: (code: Code) => dispatch({ type: "fill", code, now: Date.now() }),
      submit: (helperActive: boolean) => dispatch({ type: "submit", now: Date.now(), helperActive }),
    }),
    [],
  );

  return { state, ...actions };
}
