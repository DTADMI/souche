import { describe, expect, it } from "vitest";

import {
  CHART_COLORS,
  CONCEPTS,
  chartsForHistory,
  chartsForRun,
  conceptById,
  createSimulation,
  distributionChart,
  phenotypeOf,
  runConcepts,
  run,
  stateDigest,
} from "../src/engine/index";
import { config } from "./helpers";

/**
 * Deux promesses du produit : lancer des executions (seuls ou combines) et produire
 * des graphiques. Les deux doivent tenir sans interface, sinon elles ne sont que des
 * intentions.
 */
describe("concepts composables", () => {
  it("declare chaque concept avec son equation", () => {
    expect(CONCEPTS.length).toBeGreaterThanOrEqual(5);
    for (const concept of CONCEPTS) {
      expect(concept.equation.length).toBeGreaterThan(3);
      expect(concept.summary.length).toBeGreaterThan(20);
      expect(conceptById(concept.id)).toBe(concept);
    }
  });

  it("la selection seule pousse le phenotype vers l'optimum", () => {
    const result = runConcepts(config({ seed: 3, selectionWidth: 1, optimum: [3], generations: 40 }), {
      concepts: ["selection"],
    });
    const last = result.history[result.history.length - 1];

    expect(last?.meanPhenotype).toBeGreaterThan(2.2);
  });

  it("la derive seule ne pousse rien, et deux graines divergent", () => {
    const first = runConcepts(config({ seed: 1, individualsPerDeme: 8, generations: 30 }), { concepts: ["drift"] });
    const second = runConcepts(config({ seed: 2, individualsPerDeme: 8, generations: 30 }), { concepts: ["drift"] });

    expect(stateDigest(first)).not.toBe(stateDigest(second));
  });

  it("la mutation seule fait monter l'heterozygosite d'une population fixee", () => {
    const fixed = run(config({ seed: 5, selectionWidth: 0.4, optimum: [4], generations: 200, individualsPerDeme: 200 }));
    const start = fixed.history[fixed.history.length - 1]?.expectedHeterozygosity ?? 1;

    const mutated = runConcepts(
      { ...config({ seed: 6, mutationRate: 0.05, generations: 30 }), individualsPerDeme: 200 },
      { concepts: ["mutation"] }
    );
    const end = mutated.history[mutated.history.length - 1]?.expectedHeterozygosity ?? 0;

    expect(start).toBeLessThan(0.05);
    expect(end).toBeGreaterThan(start);
    expect(end).toBeLessThanOrEqual(0.55);
  });

  it("la migration seule efface la structure entre deux demes", () => {
    const base = config({
      seed: 4,
      demes: 2,
      individualsPerDeme: 60,
      selectionWidth: 1,
      optimum: [0, 4],
      generations: 60,
    });
    const isolated = runConcepts({ ...base, migrationRate: 0 }, { concepts: ["selection"] });
    const mixed = runConcepts({ ...base, migrationRate: 0.4 }, { concepts: ["selection", "migration"] });
    const fstIsolated = isolated.history[isolated.history.length - 1]?.fst ?? 0;
    const fstMixed = mixed.history[mixed.history.length - 1]?.fst ?? 0;

    expect(fstMixed).toBeLessThan(fstIsolated);
  });

  it("combiner deux concepts donne un resultat different de chacun pris seul", () => {
    const base = config({ seed: 9, individualsPerDeme: 12, generations: 25, selectionWidth: 1, optimum: [3] });
    const onlySelection = runConcepts(base, { concepts: ["selection"] });
    const selectionPlusDrift = runConcepts(base, { concepts: ["selection", "drift"] });

    expect(stateDigest(selectionPlusDrift)).not.toBe(stateDigest(onlySelection));
  });

  it("sans liste de concepts, on retombe sur le pas complet", () => {
    const explicit = runConcepts(config({ seed: 11, generations: 10 }), {});
    const direct = run(config({ seed: 11, generations: 10 }));

    expect(explicit.history).toEqual(direct.history);
  });

  it("refuse un concept inconnu en nommant ceux qui existent", () => {
    expect(() => runConcepts(config(), { concepts: ["gravite"] })).toThrow(/selection/);
  });

  it("reste deterministe dans la composition", () => {
    const options = { concepts: ["selection", "drift", "mutation"] };
    const first = runConcepts(config({ seed: 21, generations: 15 }), options);
    const second = runConcepts(config({ seed: 21, generations: 15 }), options);

    expect(second.history).toEqual(first.history);
  });
});

describe("graphiques", () => {
  const state = run(config({ seed: 2, demes: 2, individualsPerDeme: 80, selectionWidth: 1, optimum: [0, 4], generations: 50, migrationRate: 0.02 }));

  it("produit les graphiques attendus pour une execution a deux demes", () => {
    const ids = chartsForHistory(state.history).map((spec) => spec.id);

    expect(ids).toContain("phenotype");
    expect(ids).toContain("variance");
    expect(ids).toContain("heterozygosity");
    expect(ids).toContain("fst");
    expect(ids).toContain("frequencies");
  });

  it("ne propose pas de Fst quand il n'y a qu'une sous-population", () => {
    const single = run(config({ seed: 2, generations: 10 }));
    const ids = chartsForHistory(single.history).map((spec) => spec.id);

    expect(ids).not.toContain("fst");
  });

  it("chaque graphique porte un titre, des axes, une couleur et une note", () => {
    for (const spec of chartsForRun(state)) {
      expect(spec.title.length).toBeGreaterThan(3);
      expect(spec.xLabel.length).toBeGreaterThan(2);
      expect(spec.yLabel.length).toBeGreaterThan(2);
      expect(spec.series.length).toBeGreaterThan(0);
      expect(spec.note?.length ?? 0).toBeGreaterThan(10);
      for (const item of spec.series) {
        expect(item.color).toMatch(/^#[0-9a-f]{6}$/i);
        expect(item.points.length).toBeGreaterThan(0);
      }
    }
  });

  it("borne le nombre de points par serie en decimant, sans perdre le dernier point", () => {
    const long = run(config({ seed: 3, generations: 4000, individualsPerDeme: 20 }));
    const specs = chartsForHistory(long.history, 100);
    const points = specs[0]?.series[0]?.points ?? [];

    expect(points.length).toBeLessThanOrEqual(102);
    expect(points[points.length - 1]?.x).toBe(long.history[long.history.length - 1]?.generation);
  });

  it("la distribution compte tous les individus, dans les classes", () => {
    const spec = distributionChart(state, 8);
    const total = spec.series[0]?.points.reduce((sum, point) => sum + point.y, 0) ?? 0;

    expect(spec.kind).toBe("bars");
    expect(spec.series).toHaveLength(1);
    expect(total).toBe(state.individuals.length);
  });

  it("la distribution reste lisible sur une population fixee (une seule classe)", () => {
    const initial = createSimulation(config({ seed: 1, generations: 0, mutationRate: 0, loci: 1 }));
    const spec = distributionChart(initial, 8);
    const points = spec.series[0]?.points.filter((point) => point.y > 0) ?? [];

    expect(points.length).toBeGreaterThanOrEqual(1);
  });

  it("les couleurs restent dans la palette declaree", () => {
    const palette = new Set<string>([
      CHART_COLORS.phenotype,
      CHART_COLORS.variance,
      CHART_COLORS.expected,
      CHART_COLORS.observed,
      CHART_COLORS.fst,
      ...CHART_COLORS.frequencies,
    ]);

    for (const spec of chartsForRun(state)) {
      for (const item of spec.series) expect(palette.has(item.color)).toBe(true);
    }
  });

  it("est deterministe", () => {
    expect(chartsForRun(state)).toEqual(chartsForRun(state));
  });

  it("le phenotype dessine correspond aux individus", () => {
    const spec = distributionChart(state, 4);
    const first = state.individuals[0];
    expect(first).toBeDefined();

    expect(phenotypeOf(first!.genotype, state.config)).toBeGreaterThanOrEqual(spec.series[0]!.points[0]!.x - 1);
  });
});
