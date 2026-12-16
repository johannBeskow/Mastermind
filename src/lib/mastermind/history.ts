/*
 * Finished games, stored in localStorage only. There is no server and no
 * validation; it is a personal leaderboard.
 */
export interface GameRecord {
  id: string;
  finishedAt: number;
  won: boolean;
  moves: number;
  /** From the first peg placed to the end of the game. */
  timeMs: number;
  colors: number;
  columns: number;
  allowDuplicates: boolean;
  maxGuesses: number;
  helperUsed: boolean;
  /** 0–100, only when guesses were rated. */
  accuracy?: number | null;
}

const KEY = "mastermind:history";
const MAX_RECORDS = 300;

export function loadHistory(): GameRecord[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as GameRecord[]).filter(isRecord) : [];
  } catch {
    return [];
  }
}

function isRecord(r: unknown): r is GameRecord {
  const x = r as GameRecord;
  return (
    typeof x === "object" &&
    x !== null &&
    typeof x.id === "string" &&
    typeof x.moves === "number" &&
    typeof x.timeMs === "number" &&
    typeof x.won === "boolean"
  );
}

function persist(list: GameRecord[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // No storage: the history only lasts for this session.
  }
}

/** Adds a game unless it is already there, and returns the new list. */
export function addRecord(list: GameRecord[], record: GameRecord): GameRecord[] {
  if (list.some((r) => r.id === record.id)) return list;
  const next = [record, ...list].slice(0, MAX_RECORDS);
  persist(next);
  return next;
}

/** Patches a stored game (used to attach the accuracy once rating finishes). */
export function updateRecord(list: GameRecord[], id: string, patch: Partial<GameRecord>): GameRecord[] {
  const index = list.findIndex((r) => r.id === id);
  if (index === -1) return list;
  const current = list[index]!;
  if (Object.entries(patch).every(([k, v]) => current[k as keyof GameRecord] === v)) return list;
  const next = [...list];
  next[index] = { ...current, ...patch };
  persist(next);
  return next;
}

export function clearHistory(): GameRecord[] {
  persist([]);
  return [];
}

export function configKeyOf(r: Pick<GameRecord, "columns" | "colors" | "allowDuplicates" | "maxGuesses">): string {
  return `${r.columns}x${r.colors}${r.allowDuplicates ? "" : "-nodup"}-${r.maxGuesses}`;
}

/**
 * Wins first, ordered by fewer guesses, then less time. Unsolved games go
 * last, most recent first.
 */
export function rankRecords(list: GameRecord[]): GameRecord[] {
  return [...list].sort((a, b) => {
    if (a.won !== b.won) return a.won ? -1 : 1;
    if (!a.won) return b.finishedAt - a.finishedAt;
    return a.moves - b.moves || a.timeMs - b.timeMs || a.finishedAt - b.finishedAt;
  });
}

export function formatTime(ms: number, tenths = false): string {
  const total = Math.max(0, ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const base = `${minutes}:${seconds.toString().padStart(2, "0")}`;
  return tenths ? `${base}.${Math.floor((total % 1000) / 100)}` : base;
}
