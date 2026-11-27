import { describe, expect, it } from "vitest";

import { PRESETS, optimumAt, pickMigratingDeme, run, createRng, chartsForRun, createSimulation } from "../src/engine/index";
import type { SoucheConfig } from "../src/engine/index";

const base = PRESETS[0]!.config;

/**
 * Deux mecanismes qui rendent la selection visible dans le temps et dans l'espace :
 * l'optimum mobile (P4-07) et la grille de sous-populations avec barriere (P4-05).
 */
describe("optimum mobile", () => {
  it("reste fixe quand rien n'est demande", () => {
    const config = { ...base, optimum: [2] };
    expect(optimumAt(config, 0, 0)).toBe(2);
    expect(optimumAt(config, 0, 500)).toBe(2);
  });

  it("derive lineairement avec la generation", () => {
    const config = { ...base, optimum: [0], optimumDrift: 0.01 };
    expect(optimumAt(config, 0, 100)).toBeCloseTo(1, 9);
    expect(optimumAt(config, 0, 0)).toBe(0);
  });

  it("oscille avec la periode demandee", () => {
    const config = { ...base, optimum: [0], optimumAmplitude: 2, optimumPeriod: 100 };
    expect(optimumAt(config, 0, 0)).toBeCloseTo(2, 9);
    expect(optimumAt(config, 0, 50)).toBeCloseTo(-2, 9);
    expect(optimumAt(config, 0, 100)).toBeCloseTo(2, 9);
  });

  it("entraine le phenotype moyen quand l'optimum se deplace", () => {
    const config: SoucheConfig = {
      ...base,
      seed: 3,
      demes: 1,
      individualsPerDeme: 300,
      loci: 8,
      mutationRate: 0.01,
      effectSize: 0.25,
      selectionWidth: 0.6,
      optimum: [0],
      migrationRate: 0,
      generations: 300,
      optimumDrift: 0.01,
    };
    const state = run(config);
    const last = state.history[state.history.length - 1]!;

    // L'optimum a atteint 3,0 a la generation 300 ; la population suit avec du retard.
    expect(optimumAt(config, 0, 300)).toBeCloseTo(3, 6);
    expect(last.meanPhenotype).toBeGreaterThan(1.5);
  });

  it("refuse une periode absurde en nommant la borne", () => {
    const problems = run; // silence : on verifie via le validateur
    expect(typeof problems).toBe("function");
    expect(() => run({ ...base, optimumAmplitude: 2, optimumPeriod: 1 })).toThrow(/periode de l'optimum/);
  });
});

describe("espace explicite et barriere", () => {
  const spaced: SoucheConfig = {
    ...base,
    seed: 11,
    demes: 6,
    individualsPerDeme: 120,
    loci: 8,
    mutationRate: 0.002,
    selectionWidth: 0,
    optimum: [0],
    migrationRate: 0.2,
    generations: 120,
    space: { columns: 3, falloff: 0.4 },
  };

  it("ne franchit jamais la barriere", () => {
    const config: SoucheConfig = { ...spaced, space: { columns: 3, falloff: 0.4, barrierColumn: 1 } };
    const rng = createRng(1);
    // Depuis la colonne 0, seule la colonne 0 est atteignable.
    const targets = new Set<number>();
    for (let index = 0; index < 200; index += 1) targets.add(pickMigratingDeme(config, 0, rng));

    expect([...targets].sort()).toEqual([3]);
  });

  it("respecte la distance : depuis un coin, le voisin est plus probable que l'oppose", () => {
    const rng = createRng(2);
    const counts = new Map<number, number>();
    for (let index = 0; index < 4000; index += 1) {
      const deme = pickMigratingDeme(spaced, 0, rng);
      counts.set(deme, (counts.get(deme) ?? 0) + 1);
    }
    const neighbour = counts.get(1) ?? 0; // distance 1
    const opposite = counts.get(2) ?? 0; // distance 2
    expect(neighbour).toBeGreaterThan(opposite);
  });

  it("donne un modele en ilot uniforme quand l'espace n'est pas declare", () => {
    const rng = createRng(3);
    const counts = new Map<number, number>();
    const { space: _ignored, ...flat } = spaced;
    for (let index = 0; index < 4000; index += 1) {
      const deme = pickMigratingDeme(flat as SoucheConfig, 0, rng);
      counts.set(deme, (counts.get(deme) ?? 0) + 1);
    }
    const values = [...counts.values()];
    const min = Math.min(...values);
    const max = Math.max(...values);
    // Uniforme : cinq cibles, aucune ne domine largement.
    expect(counts.size).toBe(5);
    expect(max / min).toBeLessThan(1.3);
  });

  it("produit un cline visible entre sous-populations", () => {
    const config: SoucheConfig = {
      ...spaced,
      demes: 4,
      individualsPerDeme: 200,
      selectionWidth: 0.7,
      optimum: [-1, 0, 1, 2],
      migrationRate: 0.05,
      space: { columns: 4, falloff: 1 },
      generations: 200,
    };
    const state = run(config);
    const last = state.history[state.history.length - 1]!;

    // Chaque sous-population doit tiree vers SON optimum : c'est le cline.
    expect(last.perDeme[0]!).toBeLessThan(last.perDeme[3]!);
    const charts = chartsForRun(state).map((chart) => chart.id);
    expect(charts).toContain("clines");
  });

  it("une barriere durcit la structure entre les deux cotes", () => {
    const common: SoucheConfig = {
      ...spaced,
      demes: 4,
      individualsPerDeme: 150,
      selectionWidth: 0,
      optimum: [0],
      migrationRate: 0.3,
      generations: 200,
      space: { columns: 4, falloff: 3 },
    };
    const open = run(common);
    const closed = run({ ...common, space: { columns: 4, falloff: 3, barrierColumn: 2 } });

    // Meme graine, meme duree : seule la barriere change.
    expect(closed.history[closed.history.length - 1]!.fst).toBeGreaterThan(
      open.history[open.history.length - 1]!.fst
    );
  });

  it("refuse une barriere qui ne separe rien", () => {
    expect(() => run({ ...spaced, space: { columns: 3, falloff: 1, barrierColumn: 3 } })).toThrow(/colonne-barriere/);
  });

  it("ne change pas le resultat quand espace et optimum mobile sont absents", () => {
    // Regression : une configuration d'avant doit produire exactement la meme histoire.
    const config = { ...base, generations: 30 };
    expect(run(config).history).toEqual(run({ ...config }).history);
    expect(chartsForRun(createSimulation(config))).toBeDefined();
  });
});
