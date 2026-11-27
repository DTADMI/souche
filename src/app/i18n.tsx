import { useContext, createContext, useMemo } from "react";

/**
 * i18n minimal, sans dependance : deux langues, aucun texte en dur dans les composants.
 * Le jour ou une troisieme langue arrive, ce fichier est le seul a changer.
 */
export type Locale = "fr" | "en";

const fr = {
  "app.title": "Souche",
  "app.subtitle": "Simulateur d'evolution : un mecanisme a la fois, des consequences observees.",
  "app.privacy": "Tout se calcule dans votre navigateur. Aucun compte, aucun envoi, aucune mesure.",
  "tab.curves": "Courbes",
  "tab.data": "Donnees",
  "tab.contagion": "Contagion",
  "tab.help": "Aide",
  "control.play": "Lecture",
  "control.pause": "Pause",
  "control.step": "Pas a pas",
  "control.reset": "Reinitialiser",
  "control.speed": "Vitesse",
  "control.preset": "Scenario",
  "control.shortcuts": "Espace : lecture ou pause. S : pas a pas. R : reinitialiser.",
  "status.generation": "Generation {generation}",
  "status.population": "{count} individus",
  "status.day": "Jour {day}",
  "status.infected": "{count} infectes",
  "status.r0": "R0 = {r0}",
  "legend.title": "Legende",
  "data.title": "Les memes chiffres, sans dessin",
  "data.caption": "Chaque graphique a sa table : c'est le chemin sans canvas, pour le clavier et les lecteurs d'ecran.",
  "data.empty": "Aucune donnee pour le moment.",
  "chart.empty": "Serie vide : le graphique n'a rien a montrer.",
  "help.title": "Ce que montre cette page",
  "help.body":
    "Chaque scenario isole un mecanisme. La vue Courbes montre ce qu'il produit, la vue Donnees donne les memes grandeurs en table, et la vue Contagion applique la meme demarche a une epidemie. Aucun classement, aucun score : des populations, pas des gagnants.",
  "limits.title": "Limites assumees",
  "limits.body":
    "8000 individus au plus (10 a 14 ms par generation mesurees) et 16 locus : au-dela, la carte ne se lit plus et il faut filtrer, pas agrandir.",
  "a11y.canvas": "Graphique : {title}. La vue Donnees donne les memes valeurs en table.",
} as const;

type Key = keyof typeof fr;

const en: Record<Key, string> = {
  "app.title": "Souche",
  "app.subtitle": "Evolution simulator: one mechanism at a time, observed consequences.",
  "app.privacy": "Everything runs in your browser. No account, no upload, no tracking.",
  "tab.curves": "Curves",
  "tab.data": "Data",
  "tab.contagion": "Contagion",
  "tab.help": "Help",
  "control.play": "Play",
  "control.pause": "Pause",
  "control.step": "Step",
  "control.reset": "Reset",
  "control.speed": "Speed",
  "control.preset": "Scenario",
  "control.shortcuts": "Space: play or pause. S: step. R: reset.",
  "status.generation": "Generation {generation}",
  "status.population": "{count} individuals",
  "status.day": "Day {day}",
  "status.infected": "{count} infected",
  "status.r0": "R0 = {r0}",
  "legend.title": "Legend",
  "data.title": "The same numbers, without the drawing",
  "data.caption": "Every chart has its table: that is the canvas-free path, for keyboards and screen readers.",
  "data.empty": "No data yet.",
  "chart.empty": "Empty series: nothing to show.",
  "help.title": "What this page shows",
  "help.body":
    "Each scenario isolates one mechanism. The Curves view shows what it produces, the Data view gives the same quantities as a table, and the Contagion view applies the same method to an epidemic. No ranking, no score: populations, not winners.",
  "limits.title": "Stated limits",
  "limits.body":
    "At most 8000 individuals (10 to 14 ms per generation, measured) and 16 loci: beyond that the map cannot be read, and the answer is to filter, not to enlarge.",
  "a11y.canvas": "Chart: {title}. The Data view gives the same values as a table.",
};

const dictionaries: Record<Locale, Record<Key, string>> = { fr, en };
const I18nContext = createContext<Locale>("fr");

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <I18nContext.Provider value={locale}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const locale = useContext(I18nContext);
  return useMemo(() => {
    const t = (key: Key, params?: Record<string, string | number>): string => {
      const template = dictionaries[locale][key] ?? key;
      if (!params) return template;
      return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
    };
    const number = (value: number, decimals: number): string =>
      Number.isFinite(value)
        ? new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }).format(value)
        : "-";
    return { t, locale, number };
  }, [locale]);
}
