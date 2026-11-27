import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { I18nProvider, type Locale } from "./i18n";
import "./styles.css";

/** Langue : celle du navigateur si elle est servie, sinon le francais (locale du studio). */
function detectLocale(): Locale {
  const languages = typeof navigator === "undefined" ? [] : [...navigator.languages, navigator.language];
  return languages.some((language) => language?.toLowerCase().startsWith("en")) ? "en" : "fr";
}

const container = document.getElementById("root");
if (!container) throw new Error("racine #root absente de index.html");

createRoot(container).render(
  <StrictMode>
    <I18nProvider locale={detectLocale()}>
      <App />
    </I18nProvider>
  </StrictMode>
);
