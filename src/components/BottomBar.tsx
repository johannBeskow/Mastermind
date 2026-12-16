import { useTranslation } from "react-i18next";
import { PEG_COLORS } from "../lib/mastermind/palette";
import FeedbackLegend from "./FeedbackLegend";

interface BottomBarProps {
  colors: number;
  showNumbers: boolean;
  disabledColors: Set<number>;
  canSubmit: boolean;
  playing: boolean;
  onColor: (color: number) => void;
  onSubmit: () => void;
  onSettings: () => void;
}

export default function BottomBar({
  colors,
  showNumbers,
  disabledColors,
  canSubmit,
  playing,
  onColor,
  onSubmit,
  onSettings,
}: BottomBarProps) {
  const { t } = useTranslation();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-bar-line bg-bar">
      {/* Pin legend in the bottom-left corner (desktop; mobile shows it under the board). */}
      <div className="absolute top-1/2 left-4 hidden -translate-y-1/2 lg:block">
        <FeedbackLegend />
      </div>
      <div className="mx-auto flex max-w-3xl items-center justify-center gap-1 px-2 py-2.5 sm:gap-3 sm:py-3">
        <button
          type="button"
          onClick={onSettings}
          className="rounded-full p-2 text-ink transition hover:bg-white/10"
          aria-label={t("bar.settings")}
          title={t("bar.settings")}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
            <path d="M15 4v4M9 10v4M17 16v4" />
          </svg>
        </button>

        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
          {PEG_COLORS.slice(0, colors).map((peg, i) => {
            const disabled = !playing || disabledColors.has(i);
            const label = t("bar.color", { name: t(`colors.${peg.key}`), key: i + 1 });
            return (
              <button
                key={peg.key}
                type="button"
                disabled={disabled}
                onClick={() => onColor(i)}
                className={`flex ${colors > 6 ? "h-8 w-8 text-sm" : "h-9 w-9 text-base"} items-center justify-center rounded-full font-bold shadow-[inset_0_-3px_0_rgba(0,0,0,0.18)] transition hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:scale-100 sm:h-12 sm:w-12 sm:text-lg`}
                style={{ backgroundColor: peg.hex, color: peg.ink }}
                aria-label={label}
                title={label}
              >
                {showNumbers ? i + 1 : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          className="rounded-full p-2 text-ink transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
          aria-label={t("bar.submit")}
          title={t("bar.submit")}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
