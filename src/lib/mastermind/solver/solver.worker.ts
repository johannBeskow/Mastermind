/// <reference lib="webworker" />
import type { SolverRequest, SolverResponse } from "../types";
import { buildCodeSpace, configKey } from "./codeSpace";
import { MastermindStrategy } from "./strategy";
import { HELPER_LIMITS } from "../settings";

declare const self: DedicatedWorkerGlobalScope;

// One strategy per configuration. Keeping them alive means the response table
// and the search cache carry over between turns and between games.
const strategies = new Map<string, MastermindStrategy>();

function getStrategy(request: SolverRequest): MastermindStrategy {
  const { config } = request;
  if (config.pegs > HELPER_LIMITS.columns || config.colors > HELPER_LIMITS.colors) {
    throw new Error("errors.helperUnsupported");
  }
  const key = configKey(config);
  let strategy = strategies.get(key);
  if (!strategy) {
    strategy = new MastermindStrategy(buildCodeSpace(config));
    strategies.set(key, strategy);
  }
  return strategy;
}

self.onmessage = (event: MessageEvent<SolverRequest>) => {
  const request = event.data;
  let response: SolverResponse;
  try {
    const strategy = getStrategy(request);
    const result =
      request.kind === "suggest"
        ? strategy.suggest(request.history, request.guessesLeft)
        : request.kind === "project"
          ? strategy.project(request.history, request.guess, request.guessesLeft)
          : strategy.analyze(
              request.history,
              request.guess,
              request.guessesLeft,
              undefined,
              request.feedback,
            );
    response = { id: request.id, ok: true, result };
  } catch (error) {
    response = {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : "errors.workerFailed",
    };
  }
  self.postMessage(response);
};
