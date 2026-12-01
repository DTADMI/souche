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

// Enregistrement du service worker : installabilite et hors ligne. Refuse en
// developpement, ou un cache de /assets sert des morceaux perimes.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Un navigateur qui refuse le service worker n'empeche pas le simulateur de
      // tourner : l'echec n'est pas annule a la personne, il reste dans la console.
    });
  });
}

createRoot(container).render(
  <StrictMode>
    <I18nProvider locale={detectLocale()}>
      <App />
    </I18nProvider>
  </StrictMode>
);
