import { describe, expect, it } from "vitest";

import { PRESETS, createSimulation, runMoran, stepGeneration, stepGenerationMoran } from "../src/engine/index";
import type { SoucheConfig } from "../src/engine/index";

/**
 * Verification theorique (V-03) : Wright-Fisher contre Moran.
 *
 * Les deux processus donnent la meme direction sous selection, mais pas la meme force de
 * derive. Pour N haploides neutres :
 *   Wright-Fisher : Var(dp) = p(1-p)/N par generation
 *   Moran         : Var(dp) = 2 p(1-p)/N par generation
 * donc Ne(Moran) = N/2. Le test mesure le rapport des variances, pas la formule absolue : les
 * deux modeles doivent sortir avec un facteur 2 entre eux, et c'est tout.
 */
const neutral: SoucheConfig = {
  ...PRESETS[0]!.config,
  demes: 1,
  individualsPerDeme: 100,
  loci: 1,
  mutationRate: 0,
  selectionWidth: 0,
  optimum: [0],
  generations: 1,
};

/** Variance de la variation de frequence sur une generation, pour un processus donne. */
function varianceOfDrift(config: SoucheConfig, model: "wf" | "moran", replicates = 150): number {
  const squares: number[] = [];
  for (let replicate = 0; replicate < replicates; replicate += 1) {
    const seeded = { ...config, seed: 1000 + replicate };
    const start = createSimulation(seeded);
    const before = start.history[0]!.alleleFrequencies[0] ?? 0;
    const next = model === "wf" ? stepGeneration(start) : stepGenerationMoran(start);
    const after = next.history[next.history.length - 1]!.alleleFrequencies[0] ?? 0;
    squares.push((after - before) ** 2);
  }
  return squares.reduce((sum, value) => sum + value, 0) / squares.length;
}

describe("Wright-Fisher contre Moran", () => {
  it("donne une derive deux fois plus forte chez Moran (Ne = N/2)", () => {
    const wrightFisher = varianceOfDrift(neutral, "wf");
    const moran = varianceOfDrift(neutral, "moran");

    // Mesure : rapport 2,09. La theorie predit 2 exactement.
    expect(wrightFisher).toBeGreaterThan(0);
    expect(moran / wrightFisher).toBeGreaterThan(1.5);
    expect(moran / wrightFisher).toBeLessThan(2.6);
  });

  it("suit la meme direction sous selection", () => {
    const selected: SoucheConfig = {
      ...neutral,
      individualsPerDeme: 200,
      loci: 4,
      mutationRate: 0.01,
      effectSize: 0.5,
      selectionWidth: 0.8,
      optimum: [3],
      generations: 1,
    };
    const wf = stepGeneration(createSimulation(selected));
    const moran = runMoran(selected, 60);

    // Les deux montent vers l'optimum ; seule la force de derive differe.
    expect(moran.history[moran.history.length - 1]!.meanPhenotype).toBeGreaterThan(
      wf.history[wf.history.length - 1]!.meanPhenotype
    );
  });

  it("ecrit une statistique a chaque generation (sans quoi la variance serait nulle)", () => {
    // Defaut mesure au premier jet : le pas Moran avancait la generation sans ecrire de
    // statistique, donc la frequence lue restait celle du depart et la variance valait 0.
    const state = runMoran(neutral, 5);
    expect(state.history).toHaveLength(6);
    expect(state.generation).toBe(5);
  });

  it("reste deterministe", () => {
    expect(runMoran(neutral, 4).history).toEqual(runMoran(neutral, 4).history);
  });
});
