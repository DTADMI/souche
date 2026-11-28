import type { ChartSpec } from "../../engine/charts";

/**
 * Traduction des libelles d'un graphique, sans toucher au moteur.
 *
 * POURQUOI PAS DE CLES DANS LE MOTEUR
 * Le moteur doit tourner sans interface (CLI, tests, export) : il porte donc deja des
 * libelles francais et des identifiants **stables** (`phenotype`, `sir`, `frequencies`).
 * L'interface traduit a partir de ces identifiants, avec le libelle du moteur en repli.
 * Une cle absente ne casse rien ; elle affiche le francais, et le test de couverture
 * (tests/localize.test.ts) la signale.
 */
export interface Translator {
  /** Traduction a cle dynamique : les cles de graphique sont construites a l'execution. */
  td: (key: string, params?: Record<string, string | number>) => string;
  has: (key: string) => boolean;
}

export interface LocalizeContext {
  /** Nourriture par jour du module de nourriture, pour la note de capacite de charge. */
  foodPerDay?: number;
  /** R0 de l'epidemie, pour la note S-I-R. */
  r0?: number;
}

function pick(translator: Translator, key: string, fallback: string, params?: Record<string, string | number>): string {
  return translator.has(key) ? translator.td(key, params) : fallback;
}

export function localizeChart(spec: ChartSpec, translator: Translator, context: LocalizeContext = {}): ChartSpec {
  const params: Record<string, string | number> = {
    r0: (context.r0 ?? 0).toFixed(2),
    food: context.foodPerDay ?? 0,
  };
  const width = /de ([\d.,]+)\)/.exec(spec.xLabel)?.[1] ?? "";
  if (width) params.width = width;

  const localized: ChartSpec = {
    ...spec,
    title: pick(translator, `chart.${spec.id}.title`, spec.title),
    xLabel: pick(translator, `axis.${axisKeyOf(spec.xLabel)}`, spec.xLabel, params),
    yLabel: pick(translator, `axis.${axisKeyOf(spec.yLabel)}`, spec.yLabel, params),
    series: spec.series.map((item, index) => {
      const key = `chart.${spec.id}.series.${index}`;
      if (translator.has(key)) return { ...item, label: translator.td(key, params) };
      // Les series engendrees (un locus par courbe) ont un gabarit, pas un libelle fixe.
      // Series engendrees (un locus, une sous-population par courbe) : un gabarit suffit.
      const generated = /^(?:locus|sous-population) (\d+)$/.exec(item.label);
      if (generated && translator.has(`chart.${spec.id}.series`)) {
        return { ...item, label: translator.td(`chart.${spec.id}.series`, { n: generated[1] ?? "" }) };
      }
      return item;
    }),
  };
  if (!spec.note) delete localized.note;
  else localized.note = pick(translator, `chart.${spec.id}.note`, spec.note, params);
  return localized;
}

export function localizeCharts(specs: ChartSpec[], translator: Translator, context: LocalizeContext = {}): ChartSpec[] {
  return specs.map((spec) => localizeChart(spec, translator, context));
}

/**
 * Les libelles d'axe du moteur sont courts et francais ; ce tableau les relie a une cle
 * d'axe. Un libelle inconnu garde son texte (repli), et le test de couverture le voit.
 */
const AXIS_KEYS: Record<string, string> = {
  generation: "generation",
  jour: "day",
  "unites de phenotype": "phenotypeUnits",
  variance: "variance",
  proportion: "proportion",
  "frequence de l'allele 1": "allele1",
  individus: "individuals",
  "nouveaux cas": "newCases",
  vitesse: "speed",
  perception: "perception",
  "valeur du trait": "traitValue",
  "sous-population": "deme",
  creatures: "creatures",
  frequence: "frequency",
  gain: "payoff",
  age: "age",
  strategie: "strategy",
  marqueur: "tag",
  effectif: "effectif",
  proies: "prey",
  predateurs: "predators",
  "distance (locus)": "distance",
  "correlation de dosage": "dosage",
  effort: "effort",
  virulence: "virulence",
};

function axisKeyOf(label: string): string {
  if (label.startsWith("phenotype (classes de")) return "phenotypeClasses";
  return AXIS_KEYS[label] ?? label;
}
