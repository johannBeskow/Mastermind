import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import FeedbackLegend from "./FeedbackLegend";
import FeedbackPins from "./FeedbackPins";
import Peg from "./Peg";
import { scoreGuess } from "../lib/mastermind/engine";
import { useColorName } from "../hooks/useFormat";
import type { GameSettings } from "../lib/mastermind/types";

interface TutorialProps {
  settings: Pick<GameSettings, "columns" | "colors" | "maxGuesses" | "allowDuplicates">;
  onClose: () => void;
}

// Worked example for the feedback step. The pins are computed with the same
// scoring function the game uses, so the picture can't disagree with the rules.
const EXAMPLE_SECRET = [0, 2, 3, 0]; // green, blue, yellow, green
const EXAMPLE_GUESS = [0, 0, 1, 2]; // green, green, magenta, blue

function Row({ label, code }: { label: string; code: number[] }) {
  const colorName = useColorName();
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 text-xs text-ink-soft">{label}</span>
      <div className="flex gap-1.5">
        {code.map((c, i) => (
          <Peg key={i} color={c} size={22} label={colorName(c)} />
        ))}
      </div>
    </div>
  );
}

export default function Tutorial({ settings, onClose }: TutorialProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const feedback = scoreGuess(EXAMPLE_SECRET, EXAMPLE_GUESS, 6);

  const steps: { title: string; body: ReactNode }[] = [
    {
      title: t("tutorial.goal.title"),
      body: (
        <>
          <p>{t("tutorial.goal.body", { columns: settings.columns, guesses: settings.maxGuesses })}</p>
          <p className="mt-2 text-ink-soft">
            {settings.allowDuplicates ? t("tutorial.goal.repeats") : t("tutorial.goal.noRepeats")}
          </p>
        </>
      ),
    },
    {
      title: t("tutorial.play.title"),
      body: (
        <>
          <p>{t("tutorial.play.body", { max: settings.colors })}</p>
          <p className="mt-2">{t("tutorial.play.submit")}</p>
        </>
      ),
    },
    {
      title: t("tutorial.feedback.title"),
      body: (
        <>
          <p className="mb-3">{t("tutorial.feedback.body")}</p>
          <FeedbackLegend />
          <p className="mt-3 text-ink-soft">{t("legend.order")}</p>
          <div className="mt-4 rounded-xl border border-line p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
              {t("tutorial.feedback.exampleTitle")}
            </p>
            <div className="space-y-2">
              <Row label={t("tutorial.feedback.secret")} code={EXAMPLE_SECRET} />
              <div className="flex items-center gap-3">
                <Row label={t("tutorial.feedback.guess")} code={EXAMPLE_GUESS} />
                <FeedbackPins columns={4} feedback={feedback} />
              </div>
            </div>
            <p className="mt-3 text-xs text-ink-soft">{t("tutorial.feedback.result")}</p>
          </div>
        </>
      ),
    },
    { title: t("tutorial.deduce.title"), body: <p>{t("tutorial.deduce.body")}</p> },
    {
      title: t("tutorial.tools.title"),
      body: (
        <ul className="list-disc space-y-2 pl-4">
          <li>{t("tutorial.tools.settings")}</li>
          <li>{t("tutorial.tools.helper")}</li>
          <li>{t("tutorial.tools.rating")}</li>
          <li>{t("tutorial.tools.history")}</li>
        </ul>
      ),
    },
  ];

  const last = step === steps.length - 1;
  const current = steps[step]!;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, steps.length - 1));
      else if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Capture phase, so the game's own keyboard shortcuts don't fire underneath.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, steps.length]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
    >
      <div className="flex max-h-full w-full max-w-md flex-col overflow-y-auto rounded-2xl border border-line bg-panel px-6 py-5 text-sm text-ink shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] uppercase tracking-wider text-ink-soft">
            {t("tutorial.step", { n: step + 1, total: steps.length })}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-soft hover:bg-hole hover:text-ink"
            aria-label={t("tutorial.close")}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <h2 id="tutorial-title" className="mt-1 mb-3 text-lg font-bold">
          {current.title}
        </h2>
        <div className="min-h-40 leading-relaxed">{current.body}</div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex gap-1.5" aria-hidden="true">
            {steps.map((_, i) => (
              <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === step ? "bg-ink" : "bg-hole"}`} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-hole"
              >
                {t("tutorial.prev")}
              </button>
            )}
            <button
              type="button"
              onClick={() => (last ? onClose() : setStep(step + 1))}
              className="rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-ink hover:bg-white/85"
            >
              {last ? t("tutorial.done") : t("tutorial.next")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
