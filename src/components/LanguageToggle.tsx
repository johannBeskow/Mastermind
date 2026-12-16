import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../i18n";
import type { Language } from "../lib/mastermind/types";

interface LanguageToggleProps {
  language: Language;
  onChange: (language: Language) => void;
}

/** Always-visible ES/EN switch in the top-right corner. */
export default function LanguageToggle({ language, onChange }: LanguageToggleProps) {
  const { t } = useTranslation();
  return (
    <div
      className="fixed top-3 right-3 z-30 flex rounded-full border border-line bg-board/90 p-0.5 text-[11px] font-semibold backdrop-blur"
      role="radiogroup"
      aria-label={t("settings.language")}
    >
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          lang={l.code}
          aria-checked={language === l.code}
          aria-label={l.name}
          title={l.name}
          onClick={() => onChange(l.code)}
          className={[
            "rounded-full px-2.5 py-1 uppercase tracking-wide transition",
            language === l.code ? "bg-accent text-accent-ink" : "text-ink-soft hover:text-ink",
          ].join(" ")}
        >
          {l.code}
        </button>
      ))}
    </div>
  );
}
