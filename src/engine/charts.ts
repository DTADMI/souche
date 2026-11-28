import { LIMITS } from "./limits";
import { phenotypeOf } from "./genome";
import type { GenerationStats, SimulationState } from "./types";

/**
 * Graphes : des DONNEES de graphique, pas du dessin.
 *
 * POURQUOI CE DECOUPAGE
 * Le meme graphique doit pouvoir etre dessine en canvas (interface), imprime en SVG
 * (rapport) ou lu par un tableur (CSV). Si le moteur produisait des pixels, il faudrait
 * le reecrire trois fois. Ici il produit des series nommees, avec leurs axes et leur
 * motif, et chaque sortie decide du rendu.
 */

export type ChartKind = "line" | "area" | "bars" | "scatter";

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ChartSeries {
  label: string;
  /** Couleur de la serie : palette lisible sur fond clair et sombre. */
  color: string;
  points: ChartPoint[];
}

export interface ChartSpec {
  id: string;
  kind: ChartKind;
  title: string;
  xLabel: string;
  yLabel: string;
  series: ChartSeries[];
  /** Ce que le graphique ne dit pas, affiche sous le dessin. */
  note?: string;
}

/**
 * Palette des series. Elle est fixe et documentee : le meme mecanisme garde la meme
 * couleur d'un graphique a l'autre, sinon deux courbes changent d'identite en changeant
 * d'onglet.
 */
export const CHART_COLORS = {
  phenotype: "#2563eb",
  variance: "#c2410c",
  expected: "#047857",
  observed: "#7c3aed",
  // Contraste verifie (WCAG 3:1) sur les deux fonds du produit, sombre et clair :
  // #be123c tombait a 2,77:1 sur le panneau sombre, donc une courbe Fst devenait
  // illisible en theme sombre. #c52a50 passe a 3,17 et 5,21.
  fst: "#c52a50",
  frequencies: ["#2563eb", "#0e7490", "#7c3aed", "#c2410c", "#a16207", "#666f7a", "#047857", "#c52a50"],
} as const;

function decimate(points: ChartPoint[], maxPoints: number): ChartPoint[] {
  if (points.length <= maxPoints) return points;
  // Decimation deterministe : on garde le premier, le dernier, et un pas regulier.
  // Une moyenne glissante changerait la courbe ; un tirage aleatoire la rendrait
  // irreproductible. Le pas regulier est le seul choix qui ne mente pas.
  const step = Math.ceil(points.length / maxPoints);
  const kept = points.filter((_, index) => index % step === 0);
  const last = points[points.length - 1];
  if (last && kept[kept.length - 1] !== last) kept.push(last);
  return kept;
}

function series(label: string, color: string, points: ChartPoint[], maxPoints: number): ChartSeries {
  return { label, color, points: decimate(points, maxPoints) };
}

/**
 * Graphes derives d'une histoire : phenotype moyen, variance, heterozygosite attendue
 * et observee, Fst, frequences alleliques.
 */
export function chartsForHistory(
  history: GenerationStats[],
  maxPoints: number = LIMITS["chart.points.max"].value,
  options: { linked?: boolean } = {}
): ChartSpec[] {
  if (history.length === 0) return [];
  const generations = history.map((stats) => stats.generation);
  const specs: ChartSpec[] = [];

  specs.push({
    id: "phenotype",
    kind: "line",
    title: "Phenotype moyen",
    xLabel: "generation",
    yLabel: "unites de phenotype",
    series: [series("phenotype moyen", CHART_COLORS.phenotype, history.map((stats, index) => ({ x: generations[index] ?? 0, y: stats.meanPhenotype })), maxPoints)],
    note: "La moyenne bouge sous l'effet de la selection, de la migration et de la derive ; seule une execution isolee dit laquelle.",
  });

  specs.push({
    id: "variance",
    kind: "line",
    title: "Variance phenotypique",
    xLabel: "generation",
    yLabel: "variance",
    series: [series("variance", CHART_COLORS.variance, history.map((stats, index) => ({ x: generations[index] ?? 0, y: stats.variancePhenotype })), maxPoints)],
    note: "Une variance qui tombe a zero signifie une population fixee, pas un optimum atteint.",
  });

  specs.push({
    id: "heterozygosity",
    kind: "line",
    title: "Heterozygosite attendue et observee",
    xLabel: "generation",
    yLabel: "proportion",
    series: [
      series("attendue (2pq)", CHART_COLORS.expected, history.map((stats, index) => ({ x: generations[index] ?? 0, y: stats.expectedHeterozygosity })), maxPoints),
      series("observee", CHART_COLORS.observed, history.map((stats, index) => ({ x: generations[index] ?? 0, y: stats.observedHeterozygosity })), maxPoints),
    ],
    note: "L'ecart entre les deux est la signature d'un appariement non aleatoire ou d'une structure.",
  });

  if (history.some((stats) => stats.perDeme.length > 1)) {
    // Cline : une courbe par sous-population. C'est le graphique qui montre l'espace
    // explicite ; sans lui, un effet de distance resterait invisible.
    const demes = history[0]?.perDeme.length ?? 0;
    specs.push({
      id: "clines",
      kind: "line",
      title: "Phenotype moyen par sous-population",
      xLabel: "generation",
      yLabel: "unites de phenotype",
      series: Array.from({ length: demes }, (_, deme) =>
        series(
          `sous-population ${deme + 1}`,
          CHART_COLORS.frequencies[deme % CHART_COLORS.frequencies.length] ?? "#4b5563",
          history.map((stats, index) => ({ x: generations[index] ?? 0, y: stats.perDeme[deme] ?? 0 })),
          maxPoints
        )
      ),
      note: "Des courbes qui divergent = un cline ; des courbes confondues = la migration melange tout.",
    });

    specs.push({
      id: "fst",
      kind: "line",
      title: "Structure entre sous-populations (Fst)",
      xLabel: "generation",
      yLabel: "Fst",
      series: [series("Fst", CHART_COLORS.fst, history.map((stats, index) => ({ x: generations[index] ?? 0, y: stats.fst })), maxPoints)],
      note: "Fst = (Ht - Hs)/Ht ; 0 = panmixie, 1 = sous-populations fixees sur des alleles differents.",
    });
  }

  // Liaison : la decroissance du desequilibre avec la distance est LA signature d'un
  // genome cartographie. Sans ce graphique, une liaison ne se verrait nulle part.
  // Le desequilibre se calcule toujours (il coute peu) mais ne se trace que si une carte
  // de liaison est declaree : sinon le graphique montrerait du bruit presente comme un fait.
  const ld = options.linked ? (history[history.length - 1]?.ldByDistance ?? []) : [];
  if (ld.length > 0) {
    specs.push(
      scatterOf(
        "linkage",
        "Decroissance du desequilibre de liaison",
        "distance (locus)",
        "correlation de dosage",
        ld.map((value, index) => ({ x: index + 1, y: value })),
        CHART_COLORS.observed,
        "Sous derive seule, cette courbe est bruitee : le signal robuste est l'ecart entre une carte serree et la recombinaison libre, pas la monotonie d'une execution. Mesure de dosage, pas r2 haplotypique : les genotypes ne sont pas phases."
      )
    );
  }

  const loci = history[0]?.alleleFrequencies.length ?? 0;
  if (loci > 0 && loci <= 8) {
    specs.push({
      id: "frequencies",
      kind: "line",
      title: "Frequences alleliques par locus",
      xLabel: "generation",
      yLabel: "frequence de l'allele 1",
      series: Array.from({ length: loci }, (_, locus) =>
        series(
          `locus ${locus + 1}`,
          CHART_COLORS.frequencies[locus % CHART_COLORS.frequencies.length] ?? "#4b5563",
          history.map((stats, index) => ({ x: generations[index] ?? 0, y: stats.alleleFrequencies[locus] ?? 0 })),
          maxPoints
        )
      ),
      note: "Au-dela de 8 locus, les courbes se confondent : le graphique n'est pas propose.",
    });
  }

  return specs;
}

/**
 * Distribution des phenotypes a un instant donne : le graphique qui montre une
 * selection disruptive ou stabilisante sans passer par une moyenne.
 */
export function distributionChart(state: SimulationState, bins = 12): ChartSpec {
  const phenotypes = state.individuals.map((individual) => phenotypeOf(individual.genotype, state.config));
  const min = phenotypes.length > 0 ? Math.min(...phenotypes) : 0;
  const max = phenotypes.length > 0 ? Math.max(...phenotypes) : 0;
  const width = max > min ? (max - min) / bins : 1;

  const counts = new Array<number>(bins).fill(0);
  for (const phenotype of phenotypes) {
    const index = Math.min(bins - 1, Math.floor((phenotype - min) / width));
    counts[index] = (counts[index] ?? 0) + 1;
  }

  return {
    id: "distribution",
    kind: "bars",
    title: "Distribution des phenotypes",
    xLabel: `phenotype (classes de ${width.toFixed(2)})`,
    yLabel: "individus",
    series: [
      {
        label: "individus",
        color: CHART_COLORS.phenotype,
        points: counts.map((count, index) => ({ x: min + index * width, y: count })),
      },
    ],
    note: "Deux bosses = deux groupes de phenotypes ; ce n'est pas encore une espece.",
  };
}

/**
 * Nuage de points : chaque individu est un point dans l'espace des traits observes.
 *
 * POURQUOI CE GRAPHIQUE EXISTE
 * Une moyenne cache une population qui se scinde. Le nuage montre les groupes, les
 * extremes et les trous que deux courbes moyennes effacent. C'est la forme que le
 * corpus d'inspiration utilise pour suivre plusieurs traits a la fois.
 */
export function scatterChart(
  state: SimulationState,
  options: { xLabel?: string; yLabel?: string; title?: string; fitnessOf?: (individual: SimulationState["individuals"][number]) => number } = {}
): ChartSpec {
  const points = state.individuals.map((individual) => ({
    x: phenotypeOf(individual.genotype, state.config),
    y: options.fitnessOf ? options.fitnessOf(individual) : individual.deme,
  }));

  return {
    id: "scatter",
    kind: "scatter",
    title: options.title ?? "Espace des phenotypes",
    xLabel: options.xLabel ?? "phenotype",
    yLabel: options.yLabel ?? "sous-population",
    series: [{ label: "individus", color: CHART_COLORS.phenotype, points }],
    note: "Un point par individu : une moyenne tracee sur ce meme graphique masquerait un groupe separe.",
  };
}

/** Nuage generique, pour les modules qui n'ont pas de genotype (ex. module de nourriture). */
export function scatterOf(
  id: string,
  title: string,
  xLabel: string,
  yLabel: string,
  points: Array<{ x: number; y: number }>,
  color: string = CHART_COLORS.phenotype,
  note?: string,
  seriesLabel = "individus"
): ChartSpec {
  return {
    id,
    kind: "scatter",
    title,
    xLabel,
    yLabel,
    series: [{ label: seriesLabel, color, points }],
    note: note ?? "Un point par individu.",
  };
}

/** Toutes les sorties graphiques d'une execution, pretes a dessiner. */
export function chartsForRun(state: SimulationState): ChartSpec[] {
  return [
    ...chartsForHistory(state.history, LIMITS["chart.points.max"].value, { linked: state.config.linkage !== undefined }),
    distributionChart(state),
    scatterChart(state),
  ];
}
