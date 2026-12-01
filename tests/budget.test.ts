import { describe, expect, it } from "vitest";
import { PAIR_BUDGET, budgetOf, estimateStepMs } from "../src/app/lib/budget";

/**
 * Le budget ne refuse rien : il borne le nombre de pas par image et il le dit. Ces
 * tests fixent les deux proprietes qui comptent, l'unite (le produit, pas
 * l'effectif) et la borne (jamais zero pas, jamais plus que demande).
 */
describe("budget du simulateur", () => {
  it("compte en paires, pas en individus", () => {
    expect(budgetOf({ individualsPerDeme: 300, demes: 1 }).pairs).toBe(300);
    expect(budgetOf({ individualsPerDeme: 600, demes: 12 }).pairs).toBe(7200);
  });

  it("sous le budget, la vitesse demandee est respectee", () => {
    const state = budgetOf({ individualsPerDeme: 200, demes: 2 }, 2);
    expect(state.overBudget).toBe(false);
    expect(state.stepsPerFrame).toBe(2);
    expect(state.throttled).toBe(false);
  });

  it("au-dela du budget, les pas par image sont bornes et le fait est signale", () => {
    const state = budgetOf({ individualsPerDeme: 600, demes: 12 }, 4);
    expect(state.overBudget).toBe(true);
    expect(state.stepsPerFrame).toBe(1);
    expect(state.throttled).toBe(true);
    expect(state.requested).toBe(4);
  });

  it("ne descend jamais a zero pas, meme a tres grande population", () => {
    const state = budgetOf({ individualsPerDeme: 100000, demes: 12 }, 8);
    expect(state.stepsPerFrame).toBe(1);
  });

  it("le modele de cout colle aux mesures publiees", () => {
    expect(estimateStepMs(300)).toBeGreaterThan(0.65 * 0.8);
    expect(estimateStepMs(300)).toBeLessThan(0.65 * 1.2);
    expect(estimateStepMs(7200)).toBeGreaterThan(14.59 * 0.8);
    expect(estimateStepMs(7200)).toBeLessThan(14.59 * 1.2);
    expect(budgetOf({ individualsPerDeme: 600, demes: 12 }).pairs).toBeGreaterThan(PAIR_BUDGET);
  });
});

describe("ramener dans les bornes", () => {
  it("ramene une valeur hors bornes et le nomme", async () => {
    const { clampToBounds } = await import("../src/app/lib/budget");
    const { presetById } = await import("../src/engine/index");
    const base = presetById("selection")!.config;
    const result = clampToBounds({ ...base, individualsPerDeme: 5000, demes: 0 });
    expect(result.config.individualsPerDeme).toBeLessThanOrEqual(600);
    expect(result.config.demes).toBe(1);
    expect(result.adjustments.length).toBeGreaterThanOrEqual(2);
  });

  it("ne change rien a une configuration valide", async () => {
    const { clampToBounds } = await import("../src/app/lib/budget");
    const { presetById, validateConfig } = await import("../src/engine/index");
    const base = presetById("selection")!.config;
    const result = clampToBounds(base);
    expect(result.adjustments).toEqual([]);
    expect(validateConfig(result.config).ok).toBe(true);
  });
});
