import { describe, expect, it } from "vitest";

import { computeStats, expectedHeterozygosity, run } from "../src/engine/index";
import { config } from "./helpers";

/**
 * Ces tests verifient des consequences ANALYTIQUES connues, pas des chiffres
 * observes une fois : selection directionnelle qui pousse le phenotype, selection
 * stabilisante qui reduit la variance, et neutralite qui laisse la frequence errer.
 */
describe("selection", () => {
  it("la selection directionnelle pousse le phenotype vers un optimum hors d'atteinte", () => {
    // 8 locus x 2 copies x 0,25 = phenotype maximal 4 : l'optimum 6 est inatteignable,
    // donc la population doit monter jusqu'au plafond genetique.
    const result = run(
      config({ seed: 3, selectionWidth: 1, optimum: [6], generations: 120, individualsPerDeme: 300 })
    );
    const first = result.history[0];
    const last = result.history[result.history.length - 1];

    expect(first?.meanPhenotype).toBeCloseTo(2, 0);
    expect(last?.meanPhenotype).toBeGreaterThan(3.5);
    expect(last?.meanPhenotype).toBeLessThanOrEqual(4.0001);
    expect(last?.fixations).toBeGreaterThan(0);
  });

  it("la selection stabilisante reduit la variance sans deplacer la moyenne", () => {
    const result = run(
      config({ seed: 5, selectionWidth: 0.6, optimum: [2], generations: 120, individualsPerDeme: 400 })
    );
    const first = result.history[0];
    const last = result.history[result.history.length - 1];

    expect(last?.variancePhenotype).toBeLessThan((first?.variancePhenotype ?? 0) * 0.75);
    expect(Math.abs((last?.meanPhenotype ?? 0) - 2)).toBeLessThan(0.35);
  });

  it("sans selection, la moyenne ne derive pas systematiquement (grande population)", () => {
    const result = run(
      config({ seed: 13, selectionWidth: 0, generations: 60, individualsPerDeme: 600 })
    );
    const last = result.history[result.history.length - 1];

    expect(Math.abs((last?.meanPhenotype ?? 0) - 2)).toBeLessThan(0.5);
  });

  it("une mutation deletere entretenue garde du polymorphisme", () => {
    // Optimum au maximum genetique : les alleles 0 sont deleteres, mais la mutation
    // en recreer. Le resultat attendu est un equilibre mutation-selection, donc un
    // phenotype moyen SOUS le maximum.
    const result = run(
      config({
        seed: 17,
        selectionWidth: 0.5,
        optimum: [4],
        mutationRate: 0.01,
        generations: 150,
        individualsPerDeme: 300,
      })
    );
    const last = result.history[result.history.length - 1];

    expect(last?.meanPhenotype).toBeGreaterThan(3.2);
    expect(last?.meanPhenotype).toBeLessThan(3.999);
  });
});

describe("hardy-weinberg", () => {
  it("calcule 2pq a partir des frequences observees", () => {
    const state = run(config({ seed: 21, generations: 0, individualsPerDeme: 500 }));

    // p = 0,5 au depart : heterozygosite attendue 2 x 0,5 x 0,5 = 0,5.
    expect(state.history[0]?.expectedHeterozygosity).toBeCloseTo(0.5, 1);
  });

  it("l'heterozygosite attendue d'une population fixee est nulle", () => {
    const state = run(config({ seed: 2, selectionWidth: 0.4, optimum: [4], generations: 200, individualsPerDeme: 200 }));
    const final = computeStats(state);

    expect(final.expectedHeterozygosity).toBeLessThan(0.05);
  });

  it("une population fixee a une heterozygosite attendue nulle", () => {
    const state = run(config({ seed: 2, selectionWidth: 0.4, optimum: [4], generations: 200, individualsPerDeme: 200 }));

    expect(expectedHeterozygosity(state.individuals, state.config.loci)).toBeLessThan(0.05);
  });
});
