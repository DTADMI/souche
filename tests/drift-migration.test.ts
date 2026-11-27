import { describe, expect, it } from "vitest";

import { run } from "../src/engine/index";
import { config } from "./helpers";

/**
 * Derive et structure : deux phenomenes qu'on confond souvent. La derive est un
 * changement de frequence du a l'echantillonnage, visible seulement sur de petites
 * populations ; la structure est un ecart ENTRE sous-populations, que la migration
 * efface.
 */
describe("derive genetique", () => {
  it("une petite population derive : deux graines divergent nettement", () => {
    const small = config({ individualsPerDeme: 8, generations: 40, selectionWidth: 0 });
    const first = run({ ...small, seed: 1 });
    const second = run({ ...small, seed: 2 });
    const lastFirst = first.history[first.history.length - 1]?.meanPhenotype ?? 0;
    const lastSecond = second.history[second.history.length - 1]?.meanPhenotype ?? 0;

    expect(Math.abs(lastFirst - lastSecond)).toBeGreaterThan(0.3);
  });

  it("une grande population derive beaucoup moins sur la meme duree", () => {
    const spread = (seed: number, size: number): number => {
      const result = run(config({ seed, individualsPerDeme: size, generations: 40, selectionWidth: 0 }));
      return Math.abs((result.history[result.history.length - 1]?.meanPhenotype ?? 0) - 2);
    };

    expect(spread(1, 800)).toBeLessThan(spread(1, 8));
  });
});

describe("structure et migration", () => {
  const scenario = (migrationRate: number, seed: number) =>
    run(
      config({
        seed,
        demes: 2,
        individualsPerDeme: 100,
        selectionWidth: 1,
        optimum: [0, 4],
        migrationRate,
        generations: 120,
      })
    );

  it("sans migration, les sous-populations divergent (Fst eleve)", () => {
    const result = scenario(0, 5);
    const last = result.history[result.history.length - 1];

    expect(last?.fst).toBeGreaterThan(0.25);
    expect(Math.abs((last?.perDeme[0] ?? 0) - (last?.perDeme[1] ?? 0))).toBeGreaterThan(1.5);
  });

  it("la migration reduit la structure (Fst plus faible)", () => {
    const isolated = scenario(0, 5).history.at(-1)?.fst ?? 0;
    const connected = scenario(0.2, 5).history.at(-1)?.fst ?? 0;

    expect(connected).toBeLessThan(isolated);
  });

  it("le Fst reste dans [0, 1]", () => {
    for (const generation of scenario(0.05, 9).history) {
      expect(generation.fst).toBeGreaterThanOrEqual(0);
      expect(generation.fst).toBeLessThanOrEqual(1);
    }
  });
});

describe("extinction", () => {
  it("la simulation s'arrete net quand plus personne ne reste", () => {
    // Optimum tres eloigne et largeur etroite : la fitness est quasi nulle partout,
    // donc la reproduction ne tire plus rien de viable.
    const result = run(
      config({ seed: 1, selectionWidth: 0.05, optimum: [40], generations: 200, individualsPerDeme: 20 })
    );

    expect(result.generation).toBeLessThanOrEqual(200);
    expect(result.history.length).toBe(result.generation + 1);
  });
});
