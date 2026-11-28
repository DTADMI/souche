import { describe, expect, it } from "vitest";

import { createEpidemic, epidemicCharts, runEpidemic, transmissionOf } from "../src/engine/index";
import type { EpidemicConfig } from "../src/engine/index";

/**
 * Le pathogene qui evolue se verifie sur le compromis (transmission saturante) et sur la
 * direction de la virulence moyenne. Le modele ne promet pas un optimum atteint : il promet
 * une pression, et la mesure dit ou elle s'arrete.
 */
const base: EpidemicConfig = {
  seed: 17,
  population: 4000,
  initialInfected: 20,
  contactsPerDay: 8,
  transmission: 0.08,
  infectiousDays: 8,
  days: 200,
};

const evolving: EpidemicConfig = {
  ...base,
  evolution: { initialVirulence: 0.05, betaMax: 0.25, halfSaturation: 0.15, mutationSigma: 0.02 },
};

describe("compromis transmission / virulence", () => {
  it("sature : doubler la virulence ne double pas la transmission", () => {
    const evolution = evolving.evolution!;
    const low = transmissionOf(0.1, evolution);
    const high = transmissionOf(0.2, evolution);
    expect(high).toBeGreaterThan(low);
    // Le benefice sature : le rapport est nettement inferieur a 2.
    expect(high / low).toBeLessThan(1.6);
  });

  it("tend vers betaMax quand la virulence devient enorme", () => {
    const evolution = evolving.evolution!;
    expect(transmissionOf(1000, evolution)).toBeCloseTo(evolution.betaMax, 3);
  });

  it("refuse une souche absurde en nommant la borne", () => {
    expect(() => createEpidemic({ ...evolving, evolution: { ...evolving.evolution!, initialVirulence: 0 } })).toThrow(
      /virulence initiale/
    );
    expect(() =>
      createEpidemic({ ...evolving, evolution: { ...evolving.evolution!, mutationSigma: 1 } })
    ).toThrow(/mutation de virulence/);
  });
});

describe("pathogene qui evolue", () => {
  it("garde la virulence initiale sans mutation ni selection sur la souche", () => {
    // Sans mutation, la souche ne peut que disparaitre avec ses hotes : la moyenne reste
    // celle du depart tant qu'il y a des infectes.
    const state = createEpidemic({ ...evolving, evolution: { ...evolving.evolution!, mutationSigma: 0 } });
    expect(state.history[0]?.meanVirulence).toBeCloseTo(0.05, 6);
  });

  it("fait monter la virulence moyenne au-dessus du depart", () => {
    const state = runEpidemic(evolving);
    const peaks = state.history.filter((day) => day.infected > 50).map((day) => day.meanVirulence);

    expect(peaks.length).toBeGreaterThan(10);
    expect(Math.max(...peaks)).toBeGreaterThan(0.05);
    // Et elle ne part pas a l'infini : la transmission sature.
    expect(Math.max(...peaks)).toBeLessThan(evolving.evolution!.betaMax);
  });

  it("produit des morts dues au pathogene, et seulement avec evolution", () => {
    const withEvolution = runEpidemic(evolving);
    const deaths = withEvolution.history.reduce((sum, day) => sum + day.deaths, 0);
    expect(deaths).toBeGreaterThan(0);

    const { evolution: _dropped, ...fixed } = evolving;
    expect(runEpidemic(fixed).history.reduce((sum, day) => sum + day.deaths, 0)).toBe(0);
  });

  it("reste deterministe", () => {
    expect(runEpidemic(evolving).history).toEqual(runEpidemic(evolving).history);
  });

  it("ajoute le graphique de virulence seulement quand la souche evolue", () => {
    expect(epidemicCharts(runEpidemic(evolving)).map((chart) => chart.id)).toContain("virulence");

    const { evolution: _dropped, ...fixed } = evolving;
    expect(epidemicCharts(runEpidemic(fixed)).map((chart) => chart.id)).not.toContain("virulence");
  });
});
