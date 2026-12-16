import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./en";
import { es } from "./es";
import type { Language } from "../lib/mastermind/types";

export const LANGUAGES: { code: Language; name: string; locale: string }[] = [
  { code: "es", name: "Español", locale: "es-AR" },
  { code: "en", name: "English", locale: "en-US" },
];

export function localeFor(language: string): string {
  return LANGUAGES.find((l) => l.code === language)?.locale ?? "es-AR";
}

export function initI18n(language: Language) {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: { es: { translation: es }, en: { translation: en } },
      lng: language,
      fallbackLng: "es",
      interpolation: { escapeValue: false }, // React already escapes
      returnNull: false,
    });
  }
  return i18n;
}

/**
 * Solver errors cross the worker boundary as keys ("errors.noCandidates") so
 * the worker doesn't need i18next. Anything else is shown as is.
 */
export function translateError(message: string): string {
  return i18n.exists(message) ? (i18n.t(message as never) as string) : message;
}

export default i18n;
