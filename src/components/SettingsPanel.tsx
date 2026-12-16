import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { HELPER_LIMITS, LIMITS, isHelperSupported } from "../lib/mastermind/settings";
import type { GameSettings } from "../lib/mastermind/types";

interface SettingsPanelProps {
  settings: GameSettings;
  gameInProgress: boolean;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

function Toggle({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={[
        "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        checked ? "bg-accent" : "border border-line bg-hole",
      ].join(" ")}
    >
      <span
        className={[
          "absolute top-0.5 h-5 w-5 rounded-full shadow transition-all",
          checked ? "left-5.5 bg-black" : "left-0.5 bg-white",
        ].join(" ")}
      />
    </button>
  );
}

function Row({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-5 border-b border-line py-3 last:border-b-0">
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        {hint && <p className="mt-0.5 text-xs text-ink-soft">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Slider({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label: string;
}) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      aria-label={label}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-32 accent-accent sm:w-36"
    />
  );
}

export default function SettingsPanel({ settings, gameInProgress, onChange, onClose }: SettingsPanelProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { t } = useTranslation();
  const helperSupported = isHelperSupported(settings);
  const unsupported = t("settings.unsupported", { columns: HELPER_LIMITS.columns, colors: HELPER_LIMITS.colors });
  const minColors = settings.allowDuplicates ? LIMITS.colors.min : Math.max(LIMITS.colors.min, settings.columns);
  const maxColumns = settings.allowDuplicates ? LIMITS.columns.max : Math.min(LIMITS.columns.max, settings.colors);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-line bg-panel px-6 py-4 shadow-2xl">
        <div className="flex items-center justify-between pb-2">
          <h2 id="settings-title" className="text-base font-bold text-ink">
            {t("settings.title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-soft hover:bg-hole hover:text-ink"
            aria-label={t("settings.close")}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {gameInProgress && (
          <p className="mb-1 rounded-xl bg-hole/60 px-3 py-2 text-xs text-ink-soft">
            {t("settings.restartWarning")}
          </p>
        )}

        <Row title={t("settings.allowDuplicates")}>
          <Toggle
            label={t("settings.allowDuplicates")}
            checked={settings.allowDuplicates}
            onChange={(v) => onChange({ allowDuplicates: v })}
          />
        </Row>

        <Row title={t("settings.colors", { n: settings.colors })}>
          <Slider label={t("settings.colorsLabel")} value={settings.colors} min={minColors} max={LIMITS.colors.max} onChange={(v) => onChange({ colors: v })} />
        </Row>

        <Row title={t("settings.columns", { n: settings.columns })}>
          <Slider label={t("settings.columnsLabel")} value={settings.columns} min={LIMITS.columns.min} max={maxColumns} onChange={(v) => onChange({ columns: v })} />
        </Row>

        <Row title={t("settings.guesses", { n: settings.maxGuesses })}>
          <Slider
            label={t("settings.guessesLabel")}
            value={settings.maxGuesses}
            min={LIMITS.maxGuesses.min}
            max={LIMITS.maxGuesses.max}
            onChange={(v) => onChange({ maxGuesses: v })}
          />
        </Row>

        <Row
          title={t("settings.helper")}
          hint={helperSupported ? t("settings.helperHint") : unsupported}
        >
          <Toggle
            label={t("settings.helper")}
            checked={settings.helperEnabled && helperSupported}
            disabled={!helperSupported}
            onChange={(v) => onChange({ helperEnabled: v })}
          />
        </Row>

        <Row
          title={t("settings.analysis")}
          hint={helperSupported ? t("settings.analysisHint") : unsupported}
        >
          <Toggle
            label={t("settings.analysis")}
            checked={settings.analysisEnabled && helperSupported}
            disabled={!helperSupported}
            onChange={(v) => onChange({ analysisEnabled: v })}
          />
        </Row>

        <Row title={t("settings.showNumbers")}>
          <Toggle label={t("settings.showNumbers")} checked={settings.showNumbers} onChange={(v) => onChange({ showNumbers: v })} />
        </Row>


      </div>
    </div>
  );
}
