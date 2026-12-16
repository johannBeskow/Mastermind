import type {
  Code,
  GuessRecord,
  MoveAnalysis,
  ProjectionResult,
  SolverConfig,
  SolverRequest,
  SolverResponse,
  SolverResult,
} from "../types";

type AnyResult = SolverResult | ProjectionResult | MoveAnalysis;
type Pending = { resolve: (r: AnyResult) => void; reject: (e: Error) => void };

/**
 * Promise-based wrapper around the solver worker, so the UI can `await` a
 * suggestion without ever blocking the main thread.
 */
export class SolverClient {
  private worker: Worker;
  private nextId = 0;
  private pending = new Map<number, Pending>();

  constructor() {
    this.worker = new Worker(new URL("./solver.worker.ts", import.meta.url), {
      type: "module",
    });

    this.worker.onmessage = (event: MessageEvent<SolverResponse>) => {
      const response = event.data;
      const entry = this.pending.get(response.id);
      if (!entry) return;
      this.pending.delete(response.id);
      if (response.ok) entry.resolve(response.result);
      else entry.reject(new Error(response.error));
    };

    this.worker.onerror = (event) => {
      this.rejectAll(new Error(event.message || "errors.workerFailed"));
    };
  }

  /** The helper's next guess. */
  suggest(config: SolverConfig, history: GuessRecord[], guessesLeft: number): Promise<SolverResult> {
    return this.send({ kind: "suggest", id: ++this.nextId, config, guessesLeft, history: copy(history) }) as Promise<SolverResult>;
  }

  /** What playing `guess` now would achieve. */
  project(
    config: SolverConfig,
    history: GuessRecord[],
    guess: Code,
    guessesLeft: number,
  ): Promise<ProjectionResult> {
    return this.send({
      kind: "project",
      id: ++this.nextId,
      config,
      guessesLeft,
      guess: [...guess],
      history: copy(history),
    }) as Promise<ProjectionResult>;
  }

  /** Rates `move`, which was played after `historyBefore`. */
  analyze(
    config: SolverConfig,
    historyBefore: GuessRecord[],
    move: GuessRecord,
    guessesLeft: number,
  ): Promise<MoveAnalysis> {
    return this.send({
      kind: "analyze",
      id: ++this.nextId,
      config,
      guessesLeft,
      guess: [...move.code],
      feedback: { ...move.feedback },
      history: copy(historyBefore),
    }) as Promise<MoveAnalysis>;
  }

  dispose(): void {
    this.worker.terminate();
    this.rejectAll(new Error("errors.helperClosed"));
  }

  private send(request: SolverRequest): Promise<AnyResult> {
    return new Promise((resolve, reject) => {
      this.pending.set(request.id, { resolve, reject });
      this.worker.postMessage(request);
    });
  }

  private rejectAll(error: Error): void {
    for (const entry of this.pending.values()) entry.reject(error);
    this.pending.clear();
  }
}

function copy(history: GuessRecord[]): GuessRecord[] {
  return history.map((h) => ({ code: [...h.code], feedback: { ...h.feedback } }));
}
