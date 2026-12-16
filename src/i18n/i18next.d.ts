import "i18next";
import type { Translation } from "./es";

// Makes t() keys type-checked: t("no.such.key") is a compile error.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: Translation };
  }
}
