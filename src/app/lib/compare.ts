import { run } from "../../engine/index";
import { CHART_COLORS, type ChartSpec } from "../../engine/charts";
import type { SoucheConfig } from "../../engine/types";

/**
 * Comparer deux executions : meme graine, un mecanisme de moins.
 *
 * POURQUOI UN TEMOIN ET PAS UNE AUTRE EXECUTION
 * Une courbe seule ne dit pas ce que le mecanisme a fait : elle dit ce qui est arrive. Un
 * temoin neutre (meme graine, selection coupee) separe les deux : la difference entre les deux
 * courbes est exactement l'effet du mecanisme, sans changer de graine ni de duree.
 */
export interface ComparisonInput {
  config: SoucheConfig;
  /** Mecanisme a retirer pour le temoin : « selection », « mutation » ou « migration ». */
  strip: "selection" | "mutation" | "migration";
}

export const STRIPPABLE = ["selection", "mutation", "migration"] as const;

/** Construit la configuration temoin : meme graine, meme duree, un mecanisme en moins. */
export function baselineConfig(config: SoucheConfig, strip: ComparisonInput["strip"]): SoucheConfig {
  if (strip === "selection") return { ...config, selectionWidth: 0 };
  if (strip === "mutation") return { ...config, mutationRate: 0 };
  return { ...config, migrationRate: 0 };
}

export interface Comparison {
  chart: ChartSpec;
  /** Phenotype moyen final de chaque execution, et l'ecart. */
  finalMain: number;
  finalBaseline: number;
  difference: number;
}

export function compareRuns({ config, strip }: ComparisonInput): Comparison {
  const main = run(config);
  const baseline = run(baselineConfig(config, strip));
  const seriesOf = (state: ReturnType<typeof run>): Array<{ x: number; y: number }> =>
    state.history.map((stats) => ({ x: stats.generation, y: stats.meanPhenotype }));

  const finalMain = main.history[main.history.length - 1]?.meanPhenotype ?? 0;
  const finalBaseline = baseline.history[baseline.history.length - 1]?.meanPhenotype ?? 0;

  return {
    finalMain,
    finalBaseline,
    difference: finalMain - finalBaseline,
    chart: {
      id: "comparison",
      kind: "line",
      title: "Execution comparée à un témoin",
      xLabel: "generation",
      yLabel: "unites de phenotype",
      series: [
        { label: "avec le mecanisme", color: CHART_COLORS.phenotype, points: seriesOf(main) },
        {
          label: `sans ${strip}`,
          color: CHART_COLORS.observed,
          points: seriesOf(baseline),
        },
      ],
      note: "Meme graine, meme duree : l'ecart entre les deux courbes est l'effet du mecanisme, pas un effet du hasard.",
    },
  };
}
