import Peg from "./Peg";
import FeedbackPins from "./FeedbackPins";
import Timer from "./Timer";
import MoveReviewBadge from "./MoveReviewBadge";
import type { AnalysisData } from "../hooks/useAnalysis";
import { useState } from "react";
import type { GameState } from "../hooks/useMastermind";
import { useTranslation } from "react-i18next";
import { useColorName } from "../hooks/useFormat";
import { formatTime } from "../lib/mastermind/history";

interface BoardProps {
  game: GameState;
  showNumbers: boolean;
  onSelect: (index: number) => void;
  onClear: (index: number) => void;
  onRestart: () => void;
  /** Present only when move rating is on. */
  analysis?: AnalysisData;
}

function pegSize(columns: number): number {
  if (columns <= 4) return 30;
  if (columns === 5) return 26;
  return 23;
}

export default function Board({ game, showNumbers, onSelect, onClear, onRestart, analysis }: BoardProps) {
  const { t } = useTranslation();
  const colorName = useColorName();
  const [openReview, setOpenReview] = useState<number | null>(null);
  const { rules, guesses, current, cursor, status, secret } = game;
  const size = pegSize(rules.columns);
  const revealed = status !== "playing";
  const activeRow = status === "playing" ? guesses.length : -1;

  // Rows fill from the bottom up, like the physical board.
  const rows = Array.from({ length: rules.maxGuesses }, (_, i) => rules.maxGuesses - 1 - i);

  return (
    <div className="w-full rounded-2xl border border-line bg-board">
      <header className="flex items-center justify-between gap-3 rounded-t-2xl border-b border-line bg-board-head px-4 py-3">
        <div className="flex gap-1.5" aria-label={revealed ? t("board.secret") : t("board.hidden")}>
          {secret.map((color, i) => (
            <Peg
              key={i}
              color={color}
              size={size - 5}
              hidden={!revealed}
              showNumber={showNumbers}
              label={revealed ? colorName(color) : t("board.hiddenPeg")}
            />
          ))}
        </div>
        {revealed ? (
          <>
            <span className="text-center text-xs font-semibold leading-tight" role="status">
              {status === "won" ? t("board.won", { count: guesses.length }) : t("board.lost")}
              <br />
              <span className="whitespace-nowrap font-mono font-normal text-ink-soft">
                {game.startedAt !== null && game.endedAt !== null
                  ? formatTime(game.endedAt - game.startedAt, true)
                  : "0:00.0"}
                {analysis && analysis.accuracy !== null && (
                  <span title={analysis.complete ? t("board.accuracy") : t("board.accuracyPending")}>
                    {" "}· {analysis.accuracy}%{analysis.complete ? "" : "…"}
                  </span>
                )}
              </span>
            </span>
            <button
              type="button"
              onClick={onRestart}
              className="shrink-0 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-ink hover:bg-white/85"
            >
              {t("board.playAgain")}
            </button>
          </>
        ) : (
          <>
            <Timer startedAt={game.startedAt} endedAt={game.endedAt} />
            <button
              type="button"
              onClick={onRestart}
              className="rounded-full p-1.5 text-ink transition hover:bg-hole"
              aria-label={t("board.newGame")}
              title={t("board.newGame")}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 12a8 8 0 1 1-2.34-5.66" />
                <path d="M20 4v5h-5" />
              </svg>
            </button>
          </>
        )}
      </header>


      <ol className="flex flex-col py-1">
        {rows.map((r) => {
          const record = guesses[r];
          const isActive = r === activeRow;
          const pegs = record ? record.code : isActive ? current : Array<null>(rules.columns).fill(null);

          return (
            <li
              key={r}
              className={[
                "flex items-center justify-between gap-3 px-5 py-[7px] transition-colors",
                isActive ? "bg-row-active" : "",
                r === 0 ? "rounded-b-2xl" : "",
              ].join(" ")}
              aria-current={isActive ? "step" : undefined}
            >
              <span className="flex w-5 shrink-0 justify-end text-[10px] tabular-nums text-ink-soft/60">
                {analysis && record && analysis.reviews[r] ? (
                  <MoveReviewBadge
                    review={analysis.reviews[r]!}
                    open={openReview === r}
                    placement={r < rules.maxGuesses / 2 ? "up" : "down"}
                    showNumbers={showNumbers}
                    onToggle={() => setOpenReview((o) => (o === r ? null : r))}
                    onClose={() => setOpenReview(null)}
                  />
                ) : (
                  r + 1
                )}
              </span>
              <div className="flex flex-1 justify-center gap-3">
                {pegs.map((color, i) => (
                  <Peg
                    key={i}
                    color={color}
                    size={size}
                    showNumber={showNumbers}
                    selected={isActive && i === cursor}
                    label={
                      isActive
                        ? color !== null
                          ? t("board.slot", { n: i + 1, color: colorName(color) })
                          : t("board.slotEmpty", { n: i + 1 })
                        : color !== null
                          ? colorName(color)
                          : undefined
                    }
                    onClick={
                      isActive
                        ? () => (i === cursor && color !== null ? onClear(i) : onSelect(i))
                        : undefined
                    }
                  />
                ))}
              </div>
              <FeedbackPins columns={rules.columns} feedback={record?.feedback} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
