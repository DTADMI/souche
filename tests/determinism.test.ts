import { describe, expect, it } from "vitest";

import { createRng, run, stepGeneration, createSimulation } from "../src/engine/index";
import { config } from "./helpers";

/**
 * Le determinisme n'est pas un confort : sans lui, un resultat de simulation ne se
 * reproduit pas, donc il ne prouve rien et ne peut pas etre discute.
 */
describe("determinisme", () => {
  it("deux executions de la meme configuration donnent la meme histoire", () => {
    const first = run(config({ seed: 99, generations: 20, selectionWidth: 1 }));
    const second = run(config({ seed: 99, generations: 20, selectionWidth: 1 }));

    expect(second.history).toEqual(first.history);
  });

  it("deux graines differentes donnent des histoires differentes", () => {
    const first = run(config({ seed: 1, generations: 10 }));
    const second = run(config({ seed: 2, generations: 10 }));

    expect(second.history).not.toEqual(first.history);
  });

  it("le generateur est reproductible et reste dans [0, 1)", () => {
    const a = createRng(5);
    const b = createRng(5);
    const values = Array.from({ length: 50 }, () => a.next());

    expect(values).toEqual(Array.from({ length: 50 }, () => b.next()));
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("les tirages entiers restent dans l'intervalle demande", () => {
    const rng = createRng(3);
    for (let index = 0; index < 500; index += 1) {
      const value = rng.int(7);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
    }
  });

  it("une generation ne modifie pas l'etat precedent", () => {
    const initial = createSimulation(config({ seed: 4 }));
    const snapshot = initial.history.slice();

    stepGeneration(initial);

    expect(initial.history).toEqual(snapshot);
    expect(initial.generation).toBe(0);
  });
});
