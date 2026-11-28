import { describe, expect, it } from "vitest";

import { PRESETS, phenotypeOf, run, validateConfig } from "../src/engine/index";
import type { SoucheConfig } from "../src/engine/index";

const base = PRESETS[0]!.config;

/** Un genotype de genotypeLength(loci) a partir de couples (copies par locus). */
const genotype = (copies: Array<0 | 1 | 2>): Uint8Array => {
  const bytes = new Uint8Array(copies.length * 2);
  copies.forEach((count, locus) => {
    bytes[locus * 2] = count >= 1 ? 1 : 0;
    bytes[locus * 2 + 1] = count >= 2 ? 1 : 0;
  });
  return bytes;
};

describe("dominance", () => {
  it("est strictement additive quand aucune dominance n'est declaree", () => {
    const config: SoucheConfig = { ...base, loci: 3, effectSize: 0.5 };
    expect(phenotypeOf(genotype([0, 1, 2]), config)).toBeCloseTo(1.5, 9);

    const { dominance: _dropped, ...rest } = config;
    expect(phenotypeOf(genotype([0, 1, 2]), { ...rest, dominance: 0 })).toBeCloseTo(1.5, 9);
  });

  it("donne une dominance complete a d = a : l'heterozygote vaut l'homozygote", () => {
    const config: SoucheConfig = { ...base, loci: 2, effectSize: 1, dominance: 1 };
    // Un locus heterozygote (1 copie) : 1 + 1 = 2, comme deux copies.
    expect(phenotypeOf(genotype([1, 0]), config)).toBeCloseTo(2, 9);
    expect(phenotypeOf(genotype([2, 0]), config)).toBeCloseTo(2, 9);
    // Homozygote 0 reste a 0 : l'allele 1 est dominant, pas magique.
    expect(phenotypeOf(genotype([0, 0]), config)).toBeCloseTo(0, 9);
  });

  it("rend l'allele 1 recessif avec d negatif", () => {
    const config: SoucheConfig = { ...base, loci: 1, effectSize: 1, dominance: -0.8 };
    expect(phenotypeOf(genotype([1]), config)).toBeCloseTo(0.2, 9);
    expect(phenotypeOf(genotype([2]), config)).toBeCloseTo(2, 9);
  });

  it("accepte une dominance par locus", () => {
    const config: SoucheConfig = { ...base, loci: 2, effectSize: 1, dominance: [0.5, -0.5] };
    expect(phenotypeOf(genotype([1, 1]), config)).toBeCloseTo(1 + 0.5 + 1 - 0.5, 9);
  });

  it("refuse une dominance de longueur ou de valeur absurde", () => {
    expect(validateConfig({ ...base, loci: 4, dominance: [0, 1] }).problems.join(" ")).toContain("une par locus");
    expect(validateConfig({ ...base, dominance: 50 }).problems.join(" ")).toContain("entre -10 et 10");
  });

  it("ralentit la fixation de l'allele favorise : c'est l'effet mesurable de la dominance", () => {
    // Selection vers un phenotype eleve, meme graine, meme duree : la dominance complete
    // cache l'allele 1 chez les heterozygotes... et le phenotype d'un heterozygote etant
    // deja au maximum, la selection ne distingue plus les porteurs. L'allele monte donc
    // MOINS vite en frequence, tout en donnant le meme phenotype.
    const additive: SoucheConfig = {
      ...base,
      seed: 5,
      individualsPerDeme: 300,
      loci: 4,
      mutationRate: 0.002,
      effectSize: 0.5,
      selectionWidth: 0.8,
      optimum: [4],
      generations: 120,
    };
    const dominant: SoucheConfig = { ...additive, dominance: 0.5 };

    const additiveState = run(additive);
    const dominantState = run(dominant);
    const lastAdditive = additiveState.history[additiveState.history.length - 1]!;
    const lastDominant = dominantState.history[dominantState.history.length - 1]!;

    const additiveFrequency = lastAdditive.alleleFrequencies.reduce((sum, value) => sum + value, 0) / 4;
    const dominantFrequency = lastDominant.alleleFrequencies.reduce((sum, value) => sum + value, 0) / 4;

    // Les deux populations atteignent un phenotype eleve...
    expect(lastDominant.meanPhenotype).toBeGreaterThan(2);
    // ...mais la dominance fait monter la frequence de l'allele plus lentement.
    expect(dominantFrequency).toBeLessThan(additiveFrequency);
  });
});
