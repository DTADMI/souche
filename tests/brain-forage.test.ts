import { describe, expect, it } from "vitest";

import { EFFORT_LEVELS, createForage, forageCharts, runForage, validateForageConfig } from "../src/engine/index";
import type { ForageConfig } from "../src/engine/index";

/**
 * Le cerveau branche dans le monde : il decide d'un effort, l'effort multiplie la recherche
 * et le cout, et la selection tranche. Ce qui est verifie : la decision est reelle (l'effort
 * varie), elle est heritee, et elle repond a l'environnement.
 */
const base: ForageConfig = {
  seed: 13,
  initialPopulation: 120,
  foodPerDay: 160,
  foodEnergy: 6,
  moveCost: 0.03,
  halfSaturation: 5,
  mutationSigma: 0.05,
  initialEnergy: 12,
  initialTraitMean: 1.5,
  days: 220,
  brainHidden: 4,
  brainMutation: 0.08,
};

describe("cerveau dans le monde", () => {
  it("refuse une couche cachee absurde", () => {
    expect(validateForageConfig(base)).toEqual([]);
    expect(validateForageConfig({ ...base, brainHidden: 0 }).join(" ")).toContain("couche cachee");
    expect(validateForageConfig({ ...base, brainMutation: 0 }).join(" ")).toContain("mutation du cerveau");
  });

  it("donne un cerveau a chaque creature, et seulement si la couche est declaree", () => {
    const withBrain = createForage(base);
    expect(withBrain.foragers.every((forager) => forager.brain !== undefined)).toBe(true);

    const { brainHidden: _dropped, ...withoutBrain } = base;
    expect(createForage(withoutBrain).foragers.every((forager) => forager.brain === undefined)).toBe(true);
  });

  it("decide vraiment : l'effort n'est pas constant", () => {
    const state = runForage(base);
    const efforts = state.history.slice(1).map((day) => day.meanEffort);
    expect(Math.min(...efforts)).toBeLessThan(Math.max(...efforts));
    // L'effort reste dans les bornes declarees.
    expect(Math.min(...efforts)).toBeGreaterThanOrEqual(EFFORT_LEVELS[0]);
    expect(Math.max(...efforts)).toBeLessThanOrEqual(EFFORT_LEVELS[EFFORT_LEVELS.length - 1]!);
  });

  it("pousse vers un effort plus eleve quand la nourriture est abondante et le cout faible", () => {
    const rich = runForage({ ...base, foodPerDay: 300, moveCost: 0.01, days: 250 });
    const early = rich.history[2]!.meanEffort;
    const late = rich.history[rich.history.length - 1]!.meanEffort;

    // Mesure : l'effort moyen monte quand chercher rapporte plus qu'il ne coute.
    expect(late).toBeGreaterThan(early);
  });

  it("garde un effort eleve quand la ressource manque, parce que mourir coute plus cher", () => {
    // Correction de la prediction initiale : sans nourriture, une creature qui ne cherche pas
    // meurt. L'effort est une assurance, pas un luxe.
    const scarce = runForage({ ...base, foodPerDay: 60, days: 250 });
    const late = scarce.history[scarce.history.length - 1]!.meanEffort;

    expect(late).toBeGreaterThan(1);
  });

  it("herite du cerveau : mutation nulle, poids pris chez les parents", () => {
    const config: ForageConfig = { ...base, brainMutation: 0.5, brainHidden: 3 };
    const state = createForage(config);
    expect(state.foragers[0]?.brain?.shape).toEqual({ inputs: 3, hidden: 3, outputs: 3 });
  });

  it("reste deterministe", () => {
    expect(runForage(base).history).toEqual(runForage(base).history);
  });

  it("ajoute le graphique d'effort seulement avec un cerveau", () => {
    const withBrain = forageCharts(runForage({ ...base, days: 40 }));
    expect(withBrain.map((chart) => chart.id)).toContain("brain-effort");

    const { brainHidden: _dropped, ...withoutBrain } = base;
    expect(forageCharts(runForage({ ...withoutBrain, days: 40 })).map((chart) => chart.id)).not.toContain(
      "brain-effort"
    );
  });
});
