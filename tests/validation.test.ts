import { describe, expect, it } from "vitest";

import { LIMITS, validateConfig } from "../src/engine/index";
import { config } from "./helpers";

/**
 * Une configuration arrive aussi par fichier JSON et par URL : le refus doit nommer
 * la valeur ET sa borne, sinon la personne ne sait pas quoi corriger.
 */
describe("validation de la configuration", () => {
  it("accepte la configuration de base", () => {
    expect(validateConfig(config()).ok).toBe(true);
  });

  it("refuse un taux de mutation hors borne en nommant la borne", () => {
    const result = validateConfig(config({ mutationRate: 0.5 }));

    expect(result.ok).toBe(false);
    expect(result.problems.join(" ")).toContain("0.1");
  });

  it("refuse une sous-population trop petite, en expliquant la consequence", () => {
    const result = validateConfig(config({ individualsPerDeme: 2 }));

    expect(result.ok).toBe(false);
    expect(result.problems.join(" ")).toContain("derive");
  });

  it("refuse un optimum dont la longueur ne correspond a aucune dimension", () => {
    const result = validateConfig(config({ demes: 4, optimum: [0, 1] }));

    expect(result.ok).toBe(false);
    expect(result.problems.join(" ")).toContain("optimum");
  });

  it("accepte un optimum unique repete, et un optimum par sous-population", () => {
    expect(validateConfig(config({ demes: 3, optimum: [5] })).ok).toBe(true);
    expect(validateConfig(config({ demes: 3, optimum: [1, 2, 3] })).ok).toBe(true);
  });

  it("refuse une graine non entiere", () => {
    expect(validateConfig(config({ seed: 1.5 })).ok).toBe(false);
  });

  it("refuse une metapopulation qui depasserait le budget d'une image", () => {
    const result = validateConfig(config({ demes: 32, individualsPerDeme: 2000 }));

    expect(result.ok).toBe(false);
    expect(result.problems.join(" ")).toContain("8000");
  });

  it("les bornes du registre sont celles appliquees", () => {
    expect(validateConfig(config({ demes: LIMITS["demes.max"].value + 1 })).ok).toBe(false);
    expect(validateConfig(config({ demes: LIMITS["demes.max"].value })).ok).toBe(true);
  });
});
