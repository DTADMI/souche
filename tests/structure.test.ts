import { describe, expect, it } from "vitest";
import { buildStructure } from "../src/app/lib/structure";
import { PRESETS, createSimulation, stepGeneration, createDefaultFitnessCache } from "../src/engine/index";

/**
 * La structure repond a « ou est la variation ». Le piege a eviter est de presenter Fst
 * comme une part de variance : deux quantites differentes, deux noms differents.
 */
function makeState(demes: number, individuals: number) {
  const base = PRESETS[2]!.config; // clines : plusieurs demes
  return createSimulation({
    ...base,
    demes,
    individualsPerDeme: individuals,
    optimum: Array.from({ length: demes }, (_, index) => index),
    generations: 5,
  });
}

describe("structure de la population", () => {
  it("decompose la variance entre et dans les demes, et les deux parts somment a 1", () => {
    const state = makeState(4, 60);
    const structure = buildStructure(state);
    expect(structure.betweenShare + structure.withinShare).toBeCloseTo(1);
    expect(structure.betweenShare).toBeGreaterThanOrEqual(0);
    expect(structure.betweenShare).toBeLessThanOrEqual(1);
    expect(structure.demes).toHaveLength(4);
  });

  it("un cline differencie les demes avec le temps", () => {
    // A la generation 0 la population est encore homogene (mesure : 0,008 de part entre
    // demes). C'est APRES quelques pas que la selection locale separe les demes : le test
    // mesure donc la ou le phenomene existe, au lieu de forcer un seuil arbitraire.
    const cache = createDefaultFitnessCache();
    let state = makeState(6, 80);
    const initial = buildStructure(state).betweenShare;
    for (let index = 0; index < 25; index += 1) state = stepGeneration(state, { cache });
    const after = buildStructure(state).betweenShare;
    expect(after).toBeGreaterThan(initial);
    expect(after).toBeGreaterThan(0.01);
  });

  it("une seule sous-population ne peut pas avoir de variance entre demes", () => {
    const state = makeState(1, 100);
    const structure = buildStructure(state);
    expect(structure.betweenShare).toBeCloseTo(0, 6);
  });

  it("nomme le deme le plus divergent et compte les demes vides", () => {
    const state = makeState(3, 40);
    const structure = buildStructure(state);
    expect(structure.emptyDemes).toBe(0);
    expect(structure.mostDivergent).not.toBeNull();
    expect(Math.abs(structure.mostDivergent!.shift)).toBeGreaterThanOrEqual(0);
  });

  it("apres quelques generations, chaque deme porte un effectif et un ecart-type", () => {
    const cache = createDefaultFitnessCache();
    let state = makeState(3, 50);
    for (let index = 0; index < 10; index += 1) state = stepGeneration(state, { cache });
    const structure = buildStructure(state);
    for (const deme of structure.demes) {
      expect(deme.people).toBeGreaterThan(0);
      expect(deme.sd).toBeGreaterThanOrEqual(0);
    }
  });
});
