/** A code: one color index (0..colors-1) per column. */
export type Code = number[];

export interface Feedback {
  /** Right color, right position. */
  exact: number;
  /** Right color, wrong position. */
  misplaced: number;
}

export interface GuessRecord {
  code: Code;
  feedback: Feedback;
}

export type Language = "es" | "en";

export interface GameSettings {
  allowDuplicates: boolean;
  colors: number;
  columns: number;
  maxGuesses: number;
  showNumbers: boolean;
  helperEnabled: boolean;
  /** Rate every guess (best, good, mistake…), chess.com style. */
  analysisEnabled: boolean;
  language: Language;
}

export type GameStatus = "playing" | "won" | "lost";

/** The part of the settings the solver cares about. */
export interface SolverConfig {
  pegs: number;
  colors: number;
  allowDuplicates: boolean;
}

export type SolverMethod = "opening" | "exact" | "heuristic" | "solved";

interface BaseRequest {
  id: number;
  config: SolverConfig;
  history: GuessRecord[];
  /** Guesses the player has left, including the next one. */
  guessesLeft: number;
}

export type SolverRequest =
  | (BaseRequest & { kind: "suggest" })
  | (BaseRequest & { kind: "project"; guess: Code })
  | (BaseRequest & { kind: "analyze"; guess: Code; feedback?: Feedback });

export interface SolverResult {
  guess: Code;
  candidatesRemaining: number;
  totalCodes: number;
  /** Size of the largest class the suggestion can leave. */
  worstCase: number;
  /** The suggestion could be the secret itself. */
  isCandidate: boolean;
  /** Guesses to finish, counting the suggestion. null when not computed. */
  expectedGuesses: number | null;
  worstCaseGuesses: number | null;
  method: SolverMethod;
  elapsedMs: number;
}

/** What playing a given code would do (used for the unsubmitted row). */
export interface ProjectionResult {
  guess: Code;
  candidatesBefore: number;
  worstRemaining: number;
  averageRemaining: number;
  distinctResponses: number;
  isCandidate: boolean;
  /** Assuming the helper plays afterwards. null when the position is too large. */
  expectedGuesses: number | null;
  worstCaseGuesses: number | null;
  /** The guess rules nothing out. */
  useless: boolean;
  elapsedMs: number;
}

/** Move grades, best to worst, named after chess.com's game review. */
export type MoveGrade =
  | "brilliant"
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

/** A played guess compared with the helper's choice. */
export interface MoveAnalysis {
  guess: Code;
  candidatesBefore: number;
  candidatesAfter: number;
  solved: boolean;
  /** Average number of candidates this guess was expected to leave. */
  expectedAfter: number;
  expectedGuesses: number;
  bestExpectedGuesses: number;
  bestGuess: Code;
  /** expectedGuesses - bestExpectedGuesses. Negative means it beat the helper. */
  loss: number;
  grade: MoveGrade;
  score: number;
  /** Part of the value was estimated instead of solved exactly. */
  estimated: boolean;
  elapsedMs: number;
}

export type SolverResponse =
  | { id: number; ok: true; result: SolverResult | ProjectionResult | MoveAnalysis }
  | { id: number; ok: false; error: string };
