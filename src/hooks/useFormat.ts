import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { localeFor } from "../i18n";
import { PEG_COLORS } from "../lib/mastermind/palette";

/** Number and date formatters for the current language (1.296 vs 1,296). */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = localeFor(i18n.language);
  return useMemo(
    () => ({
      locale,
      num: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
      num1: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
      fixed2: new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      date: new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit" }),
    }),
    [locale],
  );
}

/** Translated name of a peg color. */
export function useColorName() {
  const { t } = useTranslation();
  return (color: number) => {
    const key = PEG_COLORS[color]?.key;
    return key ? t(`colors.${key}`) : "";
  };
}
