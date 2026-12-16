import type { GameSettings, Language } from "./types";

/** First-visit language: English if the browser asks for it, Spanish otherwise. */
export function detectLanguage(): Language {
  try {
    return navigator.language.toLowerCase().startsWith("en") ? "en" : "es";
  } catch {
    return "es";
  }
}

export const LIMITS = {
  colors: { min: 2, max: 8 },
  columns: { min: 2, max: 6 },
  maxGuesses: { min: 4, max: 14 },
} as const;

// The helper stops at classic Mastermind; beyond that the response table gets too big.
export const HELPER_LIMITS = { columns: 4, colors: 6 } as const;

export const DEFAULT_SETTINGS: GameSettings = {
  allowDuplicates: true,
  colors: 6,
  columns: 4,
  maxGuesses: 10,
  showNumbers: true,
  helperEnabled: false,
  analysisEnabled: false,
  language: "es",
};

export function isHelperSupported(s: Pick<GameSettings, "columns" | "colors">): boolean {
  return s.columns <= HELPER_LIMITS.columns && s.colors <= HELPER_LIMITS.colors;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Clamps settings coming from storage or the UI into something playable.
 * Without repeated colors there must be at least as many colors as columns.
 */
export function normalizeSettings(input: Partial<GameSettings>): GameSettings {
  const s: GameSettings = {
    allowDuplicates: input.allowDuplicates ?? DEFAULT_SETTINGS.allowDuplicates,
    colors: clamp(input.colors, LIMITS.colors.min, LIMITS.colors.max, DEFAULT_SETTINGS.colors),
    columns: clamp(input.columns, LIMITS.columns.min, LIMITS.columns.max, DEFAULT_SETTINGS.columns),
    maxGuesses: clamp(
      input.maxGuesses,
      LIMITS.maxGuesses.min,
      LIMITS.maxGuesses.max,
      DEFAULT_SETTINGS.maxGuesses,
    ),
    showNumbers: input.showNumbers ?? DEFAULT_SETTINGS.showNumbers,
    helperEnabled: input.helperEnabled ?? DEFAULT_SETTINGS.helperEnabled,
    analysisEnabled: input.analysisEnabled ?? DEFAULT_SETTINGS.analysisEnabled,
    language: input.language === "en" || input.language === "es" ? input.language : DEFAULT_SETTINGS.language,
  };

  if (!s.allowDuplicates && s.colors < s.columns) {
    s.colors = s.columns;
  }

  return s;
}

/** Changing any of these starts a new game. */
export function rulesChanged(a: GameSettings, b: GameSettings): boolean {
  return (
    a.allowDuplicates !== b.allowDuplicates ||
    a.colors !== b.colors ||
    a.columns !== b.columns ||
    a.maxGuesses !== b.maxGuesses
  );
}

const STORAGE_KEY = "mastermind:settings";

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<GameSettings>;
      return normalizeSettings({ language: detectLanguage(), ...stored });
    }
  } catch {
    // Storage unavailable or corrupted: fall through to the defaults.
  }
  return { ...DEFAULT_SETTINGS, language: detectLanguage() };
}

export function saveSettings(s: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Not fatal: the settings just won't survive a reload.
  }
}
