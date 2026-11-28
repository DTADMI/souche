import { describe, expect, it } from "vitest";

import { LV_PRESETS, createLv, equilibrium, lvCharts, runLv, stepLv, validateLvConfig } from "../src/engine/index";

const preset = (id: string) => {
  const found = LV_PRESETS.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`scenario absent : ${id}`);
  return found;
};

/**
 * Un modele ecologique se verifie contre ses points fixes, pas contre son allure.
 * C'est pour cela que `equilibrium` est exporte : sans lui, on ne pourrait que regarder.
 */
describe("proies et predateurs", () => {
  it("valide la configuration en nommant les bornes", () => {
    const config = preset("cycles").config;
    expect(validateLvConfig(config)).toEqual([]);
    expect(validateLvConfig({ ...config, predationRate: 0 }).join(" ")).toContain("taux de predation");
    expect(validateLvConfig({ ...config, conversion: 2 }).join(" ")).toContain("conversion");
    expect(validateLvConfig({ ...config, dt: 0 }).join(" ")).toContain("pas de temps");
    expect(validateLvConfig({ ...config, steps: 0 })).toEqual([]);
  });

  it("revient a la capacite de charge quand il n'y a pas de predateur", () => {
    const config = { ...preset("cycles").config, predators: 0, steps: 400 };
    const state = runLv(config);

    expect(state.prey).toBeGreaterThan(config.carryingCapacity * 0.95);
    expect(state.prey).toBeLessThan(config.carryingCapacity * 1.01);
  });

  it("s'eteint quand la capacite de charge ne peut pas porter l'equilibre", () => {
    const state = runLv(preset("extinction").config);

    expect(state.predators).toBe(0);
    expect(state.prey).toBeGreaterThan(preset("extinction").config.carryingCapacity * 0.9);
  });

  it("amortit les oscillations dans un milieu pauvre, et les soutient dans un milieu riche", () => {
    // Le paradoxe de l'enrichissement, mesure : meme taux, seule la capacite de charge change.
    const base = preset("cycles").config;
    const amplitude = (K: number): number => {
      const state = runLv({ ...base, carryingCapacity: K, steps: 2000 });
      const tail = state.history.slice(-800).map((point) => point.prey);
      return Math.max(...tail) / Math.max(0.01, Math.min(...tail));
    };
    const poor = amplitude(900);
    const rich = amplitude(3000);

    expect(poor).toBeLessThan(1.2);
    expect(rich).toBeGreaterThan(2);
    expect(rich).toBeGreaterThan(poor * 2);
  });

  it("maintient les deux especes et oscille", () => {
    const state = runLv(preset("cycles").config);
    const tail = state.history.slice(-1000);
    const prey = tail.map((point) => point.prey);
    const predators = tail.map((point) => point.predators);

    expect(Math.min(...prey)).toBeGreaterThan(0);
    expect(Math.min(...predators)).toBeGreaterThan(0);
    // Une oscillation se mesure : l'amplitude depasse largement le bruit numerique.
    expect(Math.max(...prey) / Math.min(...prey)).toBeGreaterThan(3);
    expect(Math.max(...predators) / Math.min(...predators)).toBeGreaterThan(1.5);
    // Aucune explosion numerique : un effectif tres au-dela de K signale un pas trop grand.
    expect(Math.max(...prey)).toBeLessThan(preset("cycles").config.carryingCapacity * 1.5);
  });

  it("reste a l'equilibre si on l'y place", () => {
    const base = preset("cycles").config;
    const fixed = equilibrium(base);
    // L'equilibre n'est stable que si le pas est assez petit : on verifie l'un et l'autre.
    const state = runLv({ ...base, prey: fixed.prey, predators: fixed.predators, noise: 0, steps: 200 });

    expect(state.prey).toBeCloseTo(fixed.prey, 0);
    expect(state.predators).toBeCloseTo(fixed.predators, 0);
  });

  it("calcule l'equilibre a partir des parametres", () => {
    const config = preset("cycles").config;
    const fixed = equilibrium(config);

    // x* = m / (e a) ; y* = (r / a)(1 - x*/K)
    expect(fixed.prey).toBeCloseTo(config.predatorDeath / (config.conversion * config.predationRate), 9);
    expect(fixed.predators).toBeCloseTo(
      (config.preyGrowth / config.predationRate) * (1 - fixed.prey / config.carryingCapacity),
      9
    );
  });

  it("est deterministe, avec et sans bruit", () => {
    const config = preset("cycles").config;
    expect(runLv({ ...config, steps: 100 }).history).toEqual(runLv({ ...config, steps: 100 }).history);
    expect(runLv({ ...config, noise: 0.1, steps: 100 }).history).toEqual(
      runLv({ ...config, noise: 0.1, steps: 100 }).history
    );
    expect(runLv({ ...config, noise: 0.1, steps: 100 }).history).not.toEqual(runLv({ ...config, steps: 100 }).history);
  });

  it("ne produit jamais d'effectif negatif", () => {
    for (const point of runLv({ ...preset("extinction").config, noise: 0.5 }).history) {
      expect(point.prey).toBeGreaterThanOrEqual(0);
      expect(point.predators).toBeGreaterThanOrEqual(0);
    }
  });

  it("n'ecrit pas l'etat precedent (pas mutable)", () => {
    const state = createLv(preset("cycles").config);
    const before = state.history.length;
    stepLv(state);
    expect(state.step).toBe(0);
    expect(state.history.length).toBe(before);
  });

  it("produit le temps et le portrait de phase", () => {
    const charts = lvCharts(runLv({ ...preset("cycles").config, steps: 120 }));

    expect(charts.map((chart) => chart.id)).toEqual(["lv-time", "lv-phase"]);
    expect(charts[1]?.kind).toBe("scatter");
    for (const chart of charts) {
      expect(chart.note?.length ?? 0).toBeGreaterThan(20);
      expect(chart.series.every((series) => series.points.length > 0)).toBe(true);
    }
  });
});
