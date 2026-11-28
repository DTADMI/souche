import { describe, expect, it } from "vitest";

import { PRESETS, createDefaultFitnessCache, createSimulation, stepGeneration } from "../src/engine/index";

/**
 * Pourquoi il n'y a pas de « taux de substitution » dans ce modele (R-04).
 *
 * Le resultat classique k = mu suppose des mutations IRREVERSIBLES (ou des sites infinis) :
 * une fixation y est absorbante. Ici, la mutation est reversible, donc un locus fixe redevient
 * polymorphe. Ce test protege cette conclusion : si les sites infinis arrivaient un jour, il
 * echouerait, et c'est ce qu'on veut.
 */
const base = {
  ...PRESETS[0]!.config,
  seed: 11,
  demes: 1,
  individualsPerDeme: 40,
  loci: 1,
  mutationRate: 0.05,
  effectSize: 0.1,
  selectionWidth: 0,
  optimum: [0],
  migrationRate: 0,
  generations: 0,
};

describe("substitutions neutres", () => {
  it("n'a pas de fixation absorbante : un locus fixe redevient polymorphe", () => {
    // Phase A : sans mutation, la derive fixe le locus (c'est le seul moyen d'obtenir une
    // fixation nette dans ce modele).
    const cache = createDefaultFitnessCache();
    let state = createSimulation({ ...base, mutationRate: 0, individualsPerDeme: 20 });
    let fixedAt = -1;
    for (let generation = 0; generation < 500 && fixedAt < 0; generation += 1) {
      state = stepGeneration(state, { cache });
      const frequency = state.history[state.history.length - 1]!.alleleFrequencies[0] ?? 0.5;
      if (frequency === 0 || frequency === 1) fixedAt = generation;
    }
    expect(fixedAt).toBeGreaterThanOrEqual(0);

    // Phase B : la mutation revient, et la « fixation » se defait.
    state = { ...state, config: { ...state.config, mutationRate: 0.05 } };
    for (let generation = 0; generation < 30; generation += 1) state = stepGeneration(state, { cache });
    const finalFrequency = state.history[state.history.length - 1]!.alleleFrequencies[0] ?? 0;

    // La fixation n'est pas definitive : c'est pourquoi k = mu ne s'applique pas ici.
    expect(finalFrequency).toBeGreaterThan(0);
    expect(finalFrequency).toBeLessThan(1);
  });

  it("garde un polymorphisme eleve quand 2 N mu depasse 1", () => {
    // 2 x 40 x 0,05 = 4 : le regime reversible domine, le locus ne reste pas fixe.
    const state = (() => {
      let current = createSimulation({ ...base, mutationRate: 0.05 });
      const cache = createDefaultFitnessCache();
      for (let generation = 0; generation < 300; generation += 1) current = stepGeneration(current, { cache });
      return current;
    })();
    const frequency = state.history[state.history.length - 1]!.alleleFrequencies[0] ?? 0;

    expect(frequency).toBeGreaterThan(0);
    expect(frequency).toBeLessThan(1);
  });
});
