import { useEffect, useRef } from "react";
import Peg from "./Peg";
import type { MoveReview } from "../hooks/useAnalysis";
import { useTranslation } from "react-i18next";
import { GRADE_STYLE } from "../lib/mastermind/grades";
import { useColorName, useFormat } from "../hooks/useFormat";
import { translateError } from "../i18n";

interface MoveReviewBadgeProps {
  review: MoveReview;
  open: boolean;
  /** Which way the popover opens, so it stays inside the board. */
  placement: "up" | "down";
  showNumbers: boolean;
  onToggle: () => void;
  onClose: () => void;
}


/** Grade badge next to a row; click it for the breakdown. */
export default function MoveReviewBadge({ review, open, placement, showNumbers, onToggle, onClose }: MoveReviewBadgeProps) {
  const { t } = useTranslation();
  const f = useFormat();
  const colorName = useColorName();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (review.kind === "loading") {
    return (
      <span
        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-soft border-t-transparent"
        title={t("review.analyzing")}
        aria-label={t("review.analyzing")}
      />
    );
  }

  if (review.kind === "error") {
    return (
      <span className="text-[10px] text-ink-soft" title={translateError(review.message)}>
        —
      </span>
    );
  }

  const a = review.analysis;
  const style = GRADE_STYLE[a.grade];
  const label = t(`grades.${a.grade}.label`);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={t("review.details", { grade: label })}
        title={label}
        className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black leading-none text-white shadow-[0_0_0_2px_#000] transition hover:scale-110"
        style={{ backgroundColor: style.color }}
      >
        {style.symbol}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("review.dialog", { grade: label })}
          className={`absolute left-7 z-20 w-64 rounded-xl ${placement === "up" ? "bottom-0" : "top-0"} border border-line bg-panel p-3 text-left text-xs shadow-2xl shadow-black`}
        >
          <p className="flex items-center gap-2 text-sm font-bold" style={{ color: style.color }}>
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-white"
              style={{ backgroundColor: style.color }}
            >
              {style.symbol}
            </span>
            {label}
          </p>
          <p className="mt-1 text-ink-soft">{t(`grades.${a.grade}.description`)}</p>

          <dl className="mt-2 space-y-1">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-soft">{t("review.expected")}</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {f.fixed2.format(a.expectedGuesses)}
                <span className="font-normal text-ink-soft">
                  {" "}
                  ({a.loss >= 0 ? "+" : "−"}
                  {f.fixed2.format(Math.abs(a.loss))})
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-soft">{t("review.withBest")}</dt>
              <dd className="font-semibold tabular-nums text-ink">{f.fixed2.format(a.bestExpectedGuesses)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-soft">{a.solved ? t("review.result") : t("review.remaining")}</dt>
              <dd className="text-right font-semibold tabular-nums text-ink">
                {a.solved ? (
                  t("review.solved")
                ) : (
                  <>
                    {t("review.ofTotal", { n: f.num.format(a.candidatesAfter), total: f.num.format(a.candidatesBefore) })}{" "}
                    <span className="font-normal text-ink-soft">
                      {t("review.expectedAfter", { n: f.num1.format(a.expectedAfter) })}
                    </span>
                  </>
                )}
              </dd>
            </div>
          </dl>

          {a.grade !== "best" && a.grade !== "brilliant" && (
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
              <span className="text-ink-soft">{t("review.bestMove")}</span>
              <div className="flex gap-1">
                {a.bestGuess.map((c, i) => (
                  <Peg key={i} color={c} size={18} showNumber={showNumbers} label={colorName(c)} />
                ))}
              </div>
            </div>
          )}

          <p className="mt-2 text-[10px] text-ink-soft/80">
            {a.estimated ? `${t("review.estimated")} ` : ""}
            {t("review.computedIn", { ms: a.elapsedMs })}
          </p>
        </div>
      )}
    </div>
  );
}
