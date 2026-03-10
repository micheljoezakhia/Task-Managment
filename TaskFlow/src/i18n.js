import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import en from "./locales/en.json";
import ar from "./locales/ar.json";

i18n
  .use(LanguageDetector) // 👈 detect and persist language automatically
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ar: { translation: ar },
    },
    fallbackLng: "en",
    debug: false,
    detection: {
      // detect language in this order
      order: ["localStorage", "navigator"],
      // keys or params to lookup language from
      caches: ["localStorage"], // persist selection in localStorage
    },
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
