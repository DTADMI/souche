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

  "axis.generation": "generation",
  "axis.day": "jour",
  "axis.phenotypeUnits": "unites de phenotype",
  "axis.variance": "variance",
  "axis.proportion": "proportion",
  "axis.allele1": "frequence de l'allele 1",
  "axis.individuals": "individus",
  "axis.newCases": "nouveaux cas",
  "axis.speed": "vitesse",
  "axis.perception": "perception",
  "axis.traitValue": "valeur du trait",
  "axis.deme": "sous-population",
  "axis.creatures": "creatures",
  "axis.phenotypeClasses": "phenotype (classes de {width})",
  "chart.phenotype.title": "Phenotype moyen",
  "chart.phenotype.series.0": "phenotype moyen",
  "chart.phenotype.note": "La moyenne bouge sous l'effet de la selection, de la migration et de la derive ; seule une execution isolee dit laquelle.",
  "chart.variance.title": "Variance phenotypique",
  "chart.variance.series.0": "variance",
  "chart.variance.note": "Une variance qui tombe a zero signifie une population fixee, pas un optimum atteint.",
  "chart.heterozygosity.title": "Heterozygosite attendue et observee",
  "chart.heterozygosity.series.0": "attendue (2pq)",
  "chart.heterozygosity.series.1": "observee",
  "chart.heterozygosity.note": "L'ecart entre les deux est la signature d'un appariement non aleatoire ou d'une structure.",
  "chart.fst.title": "Structure entre sous-populations (Fst)",
  "chart.fst.series.0": "Fst",
  "chart.fst.note": "Fst = (Ht - Hs)/Ht ; 0 = panmixie, 1 = sous-populations fixees sur des alleles differents.",
  "chart.frequencies.title": "Frequences alleliques par locus",
  "chart.frequencies.series": "locus {n}",
  "chart.frequencies.note": "Au-dela de 8 locus, les courbes se confondent : le graphique n'est pas propose.",
  "chart.distribution.title": "Distribution des phenotypes",
  "chart.distribution.series.0": "individus",
  "chart.distribution.note": "Deux bosses = deux groupes de phenotypes ; ce n'est pas encore une espece.",
  "chart.scatter.title": "Espace des phenotypes",
  "chart.scatter.series.0": "individus",
  "chart.scatter.note": "Un point par individu : une moyenne tracee sur ce meme graphique masquerait un groupe separe.",
  "chart.population.title": "Population et capacite de charge",
  "chart.population.series.0": "population",
  "chart.population.series.1": "naissances",
  "chart.population.series.2": "morts",
  "chart.population.note": "Capacite de charge : {food} nourritures par jour, donc environ {food} creatures qui en mangent une chacune.",
  "chart.traits.title": "Traits moyens",
  "chart.traits.series.0": "vitesse",
  "chart.traits.series.1": "taille",
  "chart.traits.series.2": "perception",
  "chart.traits.note": "Chaque trait a un cout : une moyenne qui monte n'est pas un progres, c'est un compromis qui a change.",
  "chart.trait-space.title": "Espace des traits (vitesse et perception)",
  "chart.trait-space.series.0": "creatures",
  "chart.trait-space.note": "Un point par creature : deux groupes separes sont une population en train de se scinder, pas une espece.",
  "chart.compartments.title": "Compartiments S-I-R",
  "chart.compartments.series.0": "sains",
  "chart.compartments.series.1": "infectes",
  "chart.compartments.series.2": "gueris",
  "chart.compartments.note": "R0 = {r0} : au-dessous de 1, l'epidemie s'eteint d'elle-meme.",
  "chart.new-infections.title": "Nouveaux cas par jour",
  "chart.new-infections.series.0": "nouveaux cas",
  "chart.new-infections.note": "Le pic des nouveaux cas precede le pic des infectes : ce sont deux courbes differentes.",
  "preset.derive.label": "Derive seule",
  "preset.derive.description": "Aucune selection, aucune mutation, aucune migration : les frequences alleliques marchent au hasard. Sert de temoin.",
  "preset.selection.label": "Selection directionnelle",
  "preset.selection.description": "Un optimum eloigne du phenotype moyen tire la population vers lui : la moyenne monte, la variance se resserre.",
  "preset.clines.label": "Cline et migration",
  "preset.clines.description": "Deux sous-populations, deux optimums, une migration : la cline se forme entre les deux.",
  "preset.disruption.label": "Selection disruptive et homogamie",
  "preset.disruption.description": "Un optimum central defavorise, un appariement assortatif : la population peut se scinder en deux groupes.",
  "preset.personnalise.label": "Reglages personnalises",
  "preset.personnalise.description": "Configuration ecrite a la main : les bornes viennent du registre de limites, et chaque refus nomme sa borne.",
  "settings.title": "Reglages",
  "settings.hint": "Les bornes viennent du registre de limites mesure quand il en existe une, sinon de la validation du moteur. Une valeur refusee n'est jamais appliquee en silence.",
  "settings.apply": "Appliquer",
  "settings.cancel": "Fermer",
  "settings.error": "Configuration refusee",
  "export.csv": "Exporter en CSV",
  "export.config": "Exporter la configuration",
  "export.import": "Importer une configuration",
  "export.importError": "Fichier refuse : {reason}",
  "export.done": "Telechargement prepare : {name}",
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

  "axis.generation": "generation",
  "axis.day": "day",
  "axis.phenotypeUnits": "phenotype units",
  "axis.variance": "variance",
  "axis.proportion": "proportion",
  "axis.allele1": "frequency of allele 1",
  "axis.individuals": "individuals",
  "axis.newCases": "new cases",
  "axis.speed": "speed",
  "axis.perception": "perception",
  "axis.traitValue": "trait value",
  "axis.deme": "sub-population",
  "axis.creatures": "creatures",
  "axis.phenotypeClasses": "phenotype (bins of {width})",
  "chart.phenotype.title": "Mean phenotype",
  "chart.phenotype.series.0": "mean phenotype",
  "chart.phenotype.note": "The mean moves under selection, migration and drift; only an isolated run says which one.",
  "chart.variance.title": "Phenotypic variance",
  "chart.variance.series.0": "variance",
  "chart.variance.note": "A variance falling to zero means a fixed population, not an optimum reached.",
  "chart.heterozygosity.title": "Expected and observed heterozygosity",
  "chart.heterozygosity.series.0": "expected (2pq)",
  "chart.heterozygosity.series.1": "observed",
  "chart.heterozygosity.note": "The gap between the two is the signature of non-random mating or of structure.",
  "chart.fst.title": "Structure between sub-populations (Fst)",
  "chart.fst.series.0": "Fst",
  "chart.fst.note": "Fst = (Ht - Hs)/Ht; 0 = panmixia, 1 = sub-populations fixed on different alleles.",
  "chart.frequencies.title": "Allele frequencies per locus",
  "chart.frequencies.series": "locus {n}",
  "chart.frequencies.note": "Beyond 8 loci the curves merge, so the chart is not offered.",
  "chart.distribution.title": "Phenotype distribution",
  "chart.distribution.series.0": "individuals",
  "chart.distribution.note": "Two humps means two phenotype groups; that is not yet a species.",
  "chart.scatter.title": "Phenotype space",
  "chart.scatter.series.0": "individuals",
  "chart.scatter.note": "One point per individual: a mean drawn on this same chart would hide a separate group.",
  "chart.population.title": "Population and carrying capacity",
  "chart.population.series.0": "population",
  "chart.population.series.1": "births",
  "chart.population.series.2": "deaths",
  "chart.population.note": "Carrying capacity: {food} food items per day, so about {food} creatures each eating one.",
  "chart.traits.title": "Mean traits",
  "chart.traits.series.0": "speed",
  "chart.traits.series.1": "size",
  "chart.traits.series.2": "perception",
  "chart.traits.note": "Every trait has a cost: a rising mean is not progress, it is a trade-off that changed.",
  "chart.trait-space.title": "Trait space (speed and perception)",
  "chart.trait-space.series.0": "creatures",
  "chart.trait-space.note": "One point per creature: two separate groups are a population splitting, not a species.",
  "chart.compartments.title": "S-I-R compartments",
  "chart.compartments.series.0": "susceptible",
  "chart.compartments.series.1": "infected",
  "chart.compartments.series.2": "recovered",
  "chart.compartments.note": "R0 = {r0}: below 1 the epidemic dies out on its own.",
  "chart.new-infections.title": "New cases per day",
  "chart.new-infections.series.0": "new cases",
  "chart.new-infections.note": "The peak of new cases precedes the peak of infected: these are two different curves.",
  "preset.derive.label": "Drift alone",
  "preset.derive.description": "No selection, no mutation, no migration: allele frequencies walk at random. The control case.",
  "preset.selection.label": "Directional selection",
  "preset.selection.description": "An optimum away from the mean pulls the population towards it: the mean rises, the variance tightens.",
  "preset.clines.label": "Cline and migration",
  "preset.clines.description": "Two sub-populations, two optima, some migration: a cline forms between them.",
  "preset.disruption.label": "Disruptive selection and assortative mating",
  "preset.disruption.description": "A penalised central optimum with assortative mating: the population may split into two groups.",
  "preset.personnalise.label": "Custom settings",
  "preset.personnalise.description": "Hand-written configuration: bounds come from the measured limits registry, and every refusal names its bound.",
  "settings.title": "Settings",
  "settings.hint": "Bounds come from the measured limits registry where one exists, otherwise from the engine validation. A refused value is never applied silently.",
  "settings.apply": "Apply",
  "settings.cancel": "Close",
  "settings.error": "Configuration refused",
  "export.csv": "Export as CSV",
  "export.config": "Export configuration",
  "export.import": "Import a configuration",
  "export.importError": "File refused: {reason}",
  "export.done": "Download prepared: {name}",
};

export const dictionaries: Record<Locale, Record<Key, string>> = { fr, en };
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
    /** Vrai si la cle est traduite : l'appelant garde alors le texte du moteur en repli. */
    const has = (key: string): boolean => key in dictionaries[locale];
    /**
     * Traduction a cle dynamique (`chart.<id>.title`) : le typage strict de `t` attrape les
     * fautes de frappe sur les cles fixes, mais une cle construite a l'execution ne peut pas
     * etre verifiee par le compilateur. Le test de couverture joue ce role-la.
     */
    const td = (key: string, params?: Record<string, string | number>): string => t(key as Key, params);
    return { t, td, locale, number, has };
  }, [locale]);
}
