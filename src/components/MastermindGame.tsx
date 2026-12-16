import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { initI18n } from "../i18n";
import Board from "./Board";
import LanguageToggle from "./LanguageToggle";
import Tutorial from "./Tutorial";
import FeedbackLegend from "./FeedbackLegend";
import BottomBar from "./BottomBar";
import HelperPanel from "./HelperPanel";
import HistoryPanel from "./HistoryPanel";
import { type GameRecord, addRecord, clearHistory, loadHistory, updateRecord } from "../lib/mastermind/history";
import SettingsPanel from "./SettingsPanel";
import { useMastermind } from "../hooks/useMastermind";
import { useHelper } from "../hooks/useHelper";
import { useAnalysis } from "../hooks/useAnalysis";
import {
  isHelperSupported,
  loadSettings,
  normalizeSettings,
  rulesChanged,
  saveSettings,
} from "../lib/mastermind/settings";
import type { GameSettings } from "../lib/mastermind/types";

// Initialize once with the saved language, so the first render is already translated.
initI18n(loadSettings().language);

const BOARD_WIDTH = 380;
const HELPER_WIDTH = 560;
const HISTORY_WIDTH = 280;

export default function MastermindGame() {
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // The tutorial opens by itself on the first visit only.
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mastermind:tutorial-seen") !== "true";
    } catch {
      return false;
    }
  });
  const closeTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      localStorage.setItem("mastermind:tutorial-seen", "true");
    } catch {
      // Only means it will show again next visit.
    }
  }, []);
  const game = useMastermind(settings);
  const { state, newGame, place, backspace, move, submit } = game;

  const [helperOpen, setHelperOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mastermind:helper-open") !== "false";
    } catch {
      return true;
    }
  });

  useEffect(() => saveSettings(settings), [settings]);

  const { t, i18n } = useTranslation();
  useEffect(() => {
    if (i18n.language !== settings.language) void i18n.changeLanguage(settings.language);
    document.documentElement.lang = settings.language;
  }, [settings.language, i18n]);

  const [historyOpen, setHistoryOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mastermind:history-open") !== "false";
    } catch {
      return true;
    }
  });
  const toggleHistory = () =>
    setHistoryOpen((open) => {
      try {
        localStorage.setItem("mastermind:history-open", String(!open));
      } catch {
        // Only a display preference; fine to lose.
      }
      return !open;
    });

  const toggleHelper = () =>
    setHelperOpen((open) => {
      try {
        localStorage.setItem("mastermind:helper-open", String(!open));
      } catch {
        // Only a display preference; fine to lose.
      }
      return !open;
    });

  const updateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      const next = normalizeSettings({ ...settings, ...patch });
      if (rulesChanged(settings, next)) newGame(next);
      setSettings(next);
    },
    [settings, newGame],
  );

  const helperActive = settings.helperEnabled && isHelperSupported(settings);
  const helper = useHelper({
    active: helperActive,
    config: {
      pegs: state.rules.columns,
      colors: state.rules.colors,
      allowDuplicates: state.rules.allowDuplicates,
    },
    guesses: state.guesses,
    guessesLeft: state.rules.maxGuesses - state.guesses.length,
    status: state.status,
    current: state.current,
  });

  const playing = state.status === "playing";

  // Measured instead of using a breakpoint so it also works with browser zoom:
  // the history goes beside the board only if it actually fits.
  const mainRef = useRef<HTMLElement>(null);
  const [mainWidth, setMainWidth] = useState(0);
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setMainWidth(entry!.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const analysisActive = settings.analysisEnabled && isHelperSupported(settings);
  const analysis = useAnalysis({
    enabled: analysisActive,
    gameId: state.id,
    config: {
      pegs: state.rules.columns,
      colors: state.rules.colors,
      allowDuplicates: state.rules.allowDuplicates,
    },
    guesses: state.guesses,
    maxGuesses: state.rules.maxGuesses,
  });

  // Record each finished game once.
  const [records, setRecords] = useState<GameRecord[]>(loadHistory);
  const [lastId, setLastId] = useState<string | null>(null);
  useEffect(() => {
    if (state.status === "playing") return;
    const { id, rules, guesses, startedAt, endedAt, helperUsed } = state;
    setRecords((list) =>
      addRecord(list, {
        id,
        finishedAt: endedAt ?? Date.now(),
        won: state.status === "won",
        moves: guesses.length,
        timeMs: startedAt !== null && endedAt !== null ? endedAt - startedAt : 0,
        colors: rules.colors,
        columns: rules.columns,
        allowDuplicates: rules.allowDuplicates,
        maxGuesses: rules.maxGuesses,
        helperUsed,
      }),
    );
    setLastId(id);
  }, [state]);

  // Rating can finish after the game does; attach the accuracy when it arrives.
  useEffect(() => {
    if (state.status === "playing" || !analysis.complete) return;
    setRecords((list) => updateRecord(list, state.id, { accuracy: analysis.accuracy }));
  }, [state.status, state.id, analysis.complete, analysis.accuracy]);
  const rowComplete = state.current.every((c) => c !== null);

  const disabledColors = useMemo(() => {
    if (state.rules.allowDuplicates) return new Set<number>();
    return new Set(
      state.current.filter((c, i): c is number => c !== null && i !== state.cursor),
    );
  }, [state.rules.allowDuplicates, state.current, state.cursor]);

  // Keyboard: 1–8 place colors, arrows move, Backspace/Delete clear, Enter submits.
  useEffect(() => {
    if (settingsOpen || tutorialOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= state.rules.colors) {
        place(n - 1);
      } else if (e.key === "Backspace" || e.key === "Delete") {
        backspace();
      } else if (e.key === "ArrowLeft") {
        move(-1);
      } else if (e.key === "ArrowRight") {
        move(1);
      } else if (e.key === "Enter") {
        if (!playing) newGame(state.rules);
        else submit(helperActive);
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen, tutorialOpen, state.rules, playing, helperActive, place, backspace, move, submit, newGame]);

  const GAP = 16; // gap-4
  const STRIP = 44; // collapsed panel (w-11)
  const needed =
    BOARD_WIDTH +
    (helperActive ? GAP + (helperOpen ? HELPER_WIDTH : STRIP) : 0) +
    GAP +
    (historyOpen ? HISTORY_WIDTH : STRIP);
  const historyBeside = mainWidth >= needed;

  const restart = () => newGame(state.rules);

  return (
    <div className="min-h-dvh bg-app pb-24 text-ink">
      <main ref={mainRef} className="mx-auto flex max-w-[1400px] flex-col items-center gap-4 px-4 pt-12 lg:flex-row lg:flex-wrap lg:items-start lg:justify-center">
        <div className="w-full max-w-[380px] lg:order-2 lg:w-[380px] lg:shrink-0">
          <h1 className="sr-only">Mastermind</h1>


          <Board
            game={state}
            showNumbers={settings.showNumbers}
            onSelect={game.select}
            onClear={game.clear}
            onRestart={restart}
            analysis={analysisActive ? analysis : undefined}
          />
          <div className="mt-3 lg:hidden">
            <FeedbackLegend compact />
          </div>
        </div>

        {helperActive && (
          <aside className="w-full max-w-[380px] sm:max-w-[680px] lg:sticky lg:top-12 lg:order-3 lg:w-auto lg:max-w-none lg:shrink-0">
            <HelperPanel
              data={helper}
              columns={state.rules.columns}
              showNumbers={settings.showNumbers}
              open={helperOpen}
              onToggle={toggleHelper}
              onUse={game.fill}
            />
          </aside>
        )}

        <aside
          className={
            historyBeside
              ? "w-full max-w-[380px] lg:order-1 lg:w-auto lg:max-w-none lg:shrink-0"
              : "w-full max-w-[380px] lg:order-4 lg:flex lg:max-w-none lg:basis-full lg:justify-center"
          }
        >
          <HistoryPanel
            records={records}
            rules={state.rules}
            lastId={lastId}
            open={historyOpen}
            onToggle={toggleHistory}
            onClear={() => setRecords(clearHistory())}
          />
        </aside>
      </main>

      <div className="fixed top-3 right-3 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTutorialOpen(true)}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-board/90 text-xs font-bold text-ink-soft backdrop-blur transition hover:text-ink"
          aria-label={t("tutorial.open")}
          title={t("tutorial.open")}
        >
          ?
        </button>
        <LanguageToggle language={settings.language} onChange={(language) => updateSettings({ language })} />
      </div>

      {tutorialOpen && <Tutorial settings={state.rules} onClose={closeTutorial} />}

      <BottomBar
        colors={state.rules.colors}
        showNumbers={settings.showNumbers}
        disabledColors={disabledColors}
        canSubmit={playing && rowComplete}
        playing={playing}
        onColor={game.place}
        onSubmit={() => submit(helperActive)}
        onSettings={() => setSettingsOpen(true)}
      />

      {settingsOpen && (
        <SettingsPanel
          settings={settings}
          gameInProgress={playing && state.guesses.length > 0}
          onChange={updateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
