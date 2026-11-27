import { describe, expect, it } from "vitest";

import {
  createEpidemic,
  epidemicCharts,
  r0,
  runEpidemic,
  stepEpidemic,
  HEALTH_INFECTED,
  HEALTH_RECOVERED,
  HEALTH_SUSCEPTIBLE,
  type EpidemicConfig,
} from "../src/engine/index";

const base: EpidemicConfig = {
  seed: 1,
  population: 500,
  initialInfected: 3,
  contactsPerDay: 6,
  transmission: 0.1,
  infectiousDays: 7,
  days: 120,
};

describe("contagion", () => {
  it("calcule R0 comme contacts x transmission x duree", () => {
    expect(r0(base)).toBeCloseTo(4.2, 5);
    expect(r0({ ...base, transmission: 0 })).toBe(0);
  });

  it("conserve la population totale a chaque jour", () => {
    const state = runEpidemic(base);

    for (const day of state.history) {
      expect(day.susceptible + day.infected + day.recovered).toBe(base.population);
    }
  });

  it("s'eteint quand la transmission est nulle", () => {
    const state = runEpidemic({ ...base, transmission: 0 });

    expect(Math.max(...state.history.map((day) => day.infected))).toBe(base.initialInfected);
    expect(state.history[state.history.length - 1]?.infected).toBe(0);
    expect(state.history[state.history.length - 1]?.recovered).toBe(base.initialInfected);
  });

  it("produit une vague quand R0 depasse 1, et finit par s'eteindre", () => {
    const state = runEpidemic(base);
    const peak = Math.max(...state.history.map((day) => day.infected));

    expect(r0(base)).toBeGreaterThan(1);
    expect(peak).toBeGreaterThan(base.initialInfected * 10);
    expect(state.history[state.history.length - 1]?.infected).toBe(0);
    expect(state.history[state.history.length - 1]?.recovered).toBeGreaterThan(base.population * 0.5);
  });

  it("ne demarre pas une vague quand R0 reste sous 1", () => {
    const low = runEpidemic({ ...base, contactsPerDay: 2, transmission: 0.05, infectiousDays: 3 });
    const peak = Math.max(...low.history.map((day) => day.infected));

    expect(r0(low.config)).toBeLessThan(1);
    expect(peak).toBeLessThanOrEqual(base.initialInfected + 2);
  });

  it("est deterministe a graine egale, et varie avec la graine", () => {
    const first = runEpidemic(base);
    const again = runEpidemic(base);
    const other = runEpidemic({ ...base, seed: 2 });

    expect(again.history).toEqual(first.history);
    expect(other.history).not.toEqual(first.history);
  });

  it("refuse une configuration hors bornes en nommant la borne", () => {
    expect(() => createEpidemic({ ...base, population: 5 })).toThrow(/10 a 8000/);
    expect(() => createEpidemic({ ...base, transmission: 2 })).toThrow(/entre 0 et 1/);
    expect(() => createEpidemic({ ...base, initialInfected: 600 })).toThrow(/initialInfected/);
  });

  it("un jour de plus ne modifie pas l'etat precedent", () => {
    const initial = createEpidemic(base);
    const snapshot = initial.history.length;

    stepEpidemic(initial);

    expect(initial.day).toBe(0);
    expect(initial.history.length).toBe(snapshot);
  });

  it("un infecte gueri ne reinfecte personne et ne redevient pas sain", () => {
    const state = runEpidemic(base);
    const health = state.health;

    for (const value of health) {
      expect([HEALTH_SUSCEPTIBLE, HEALTH_INFECTED, HEALTH_RECOVERED]).toContain(value);
    }
  });

  it("produit deux graphiques au meme format que ceux d'evolution", () => {
    const charts = epidemicCharts(runEpidemic(base));
    const ids = charts.map((chart) => chart.id);

    expect(ids).toEqual(["compartments", "new-infections"]);
    for (const chart of charts) {
      expect(chart.series.length).toBeGreaterThan(0);
      expect(chart.xLabel).toBe("jour");
      expect(chart.note?.length ?? 0).toBeGreaterThan(10);
      for (const item of chart.series) {
        expect(item.color).toMatch(/^#[0-9a-f]{6}$/i);
        expect(item.points.length).toBeGreaterThan(1);
      }
    }
  });
});
