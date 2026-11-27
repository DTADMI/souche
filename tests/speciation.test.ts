import { describe, expect, it } from "vitest";

import { PRESETS, epistasisWeight, isolationIndex, run, validateConfig } from "../src/engine/index";
import type { SoucheConfig } from "../src/engine/index";

const base = PRESETS[0]!.config;

/**
 * La speciation est mesuree par ce que paient les hybrides, pas par un seuil de Fst.
 * Ces tests bornent le mecanisme (l'epistasie coute ce qu'elle annonce) et sa consequence
 * (l'isolement augmente avec la divergence).
 */
const divergent: SoucheConfig = {
  ...base,
  seed: 31,
  demes: 2,
  individualsPerDeme: 200,
  loci: 4,
  mutationRate: 0.01,
  effectSize: 0.5,
  selectionWidth: 0.5,
  optimum: [0, 4],
  migrationRate: 0.002,
  generations: 200,
  epistasis: [{ a: 0, b: 2, penalty: 0.6 }],
};

function genotype(copies: Array<0 | 1 | 2>): Uint8Array {
  const bytes = new Uint8Array(copies.length * 2);
  copies.forEach((count, locus) => {
    bytes[locus * 2] = count >= 1 ? 1 : 0;
    bytes[locus * 2 + 1] = count >= 2 ? 1 : 0;
  });
  return bytes;
}

describe("epistasis (Dobzhansky-Muller)", () => {
  it("ne coute rien sans les deux alleles derives", () => {
    const rules = [{ a: 0, b: 1, penalty: 0.5 }];
    expect(epistasisWeight(genotype([1, 0, 0, 0]), rules)).toBe(1);
    expect(epistasisWeight(genotype([0, 1, 0, 0]), rules)).toBe(1);
    expect(epistasisWeight(genotype([0, 0, 0, 0]), rules)).toBe(1);
  });

  it("coute une demi-penalite par copie, la penalite entiere pour un homozygote", () => {
    const rules = [{ a: 0, b: 1, penalty: 0.5 }];
    // Un porteur simple a chaque locus : 0,5 une fois.
    expect(epistasisWeight(genotype([1, 1, 0, 0]), rules)).toBeCloseTo(0.5, 9);
    // Homozygote aux deux : 0,5 au carre.
    expect(epistasisWeight(genotype([2, 2, 0, 0]), rules)).toBeCloseTo(0.25, 9);
  });

  it("combine plusieurs regles", () => {
    const rules = [
      { a: 0, b: 1, penalty: 0.5 },
      { a: 0, b: 2, penalty: 0.5 },
    ];
    expect(epistasisWeight(genotype([2, 2, 2, 0]), rules)).toBeCloseTo(0.25 * 0.25, 9);
  });

  it("refuse une regle absurde en nommant la borne", () => {
    const problems = validateConfig({ ...base, loci: 4, epistasis: [{ a: 0, b: 9, penalty: 0.5 }] });
    expect(problems.ok).toBe(false);
    expect(problems.problems.join(" ")).toContain("locus hors bornes");

    expect(validateConfig({ ...base, epistasis: [{ a: 1, b: 1, penalty: 0.5 }] }).problems.join(" ")).toContain(
      "deux locus differents"
    );
    expect(validateConfig({ ...base, epistasis: [{ a: 0, b: 1, penalty: 1 }] }).problems.join(" ")).toContain(
      "penalite strictement entre 0 et 1"
    );
  });
});

describe("isolement reproducteur", () => {
  it("reste nul sans epistasie (isolement intrinseque)", () => {
    const { epistasis: _dropped, ...withoutEpistasis } = divergent;
    const state = run({ ...withoutEpistasis, generations: 120 });
    const report = isolationIndex(state);

    expect(report.pairs).toBeGreaterThan(0);
    // Sans incompatibilite, un hybride ne paie rien DE GENETIQUE...
    expect(report.intrinsicIndex).toBeLessThan(0.02);
    // ...mais l'ecart ecologique entre les deux milieux suffit a rendre l'indice total
    // eleve. C'est pourquoi les deux indices existent : sans separation, on attribuerait
    // a la genetique ce qui revient a l'ecologie.
    expect(report.totalIndex).toBeGreaterThan(0.5);
  });

  it("augmente avec la divergence quand l'epistasie existe", () => {
    const early = run({ ...divergent, generations: 40 });
    const late = run({ ...divergent, generations: 200 });
    const earlyIndex = isolationIndex(early).intrinsicIndex;
    const lateIndex = isolationIndex(late).intrinsicIndex;

    expect(lateIndex).toBeGreaterThan(0.1);
    expect(lateIndex).toBeGreaterThan(earlyIndex);
  });

  it("donne des hybrides moins viables que les couples locaux", () => {
    const report = isolationIndex(run(divergent));
    expect(report.between).toBeLessThan(report.within);
    expect(report.totalIndex).toBeGreaterThan(0);
    expect(report.totalIndex).toBeLessThanOrEqual(1);
    expect(report.intrinsicIndex).toBeLessThanOrEqual(1);
  });

  it("est reproductible (graine fixe)", () => {
    const state = run(divergent);
    expect(isolationIndex(state)).toEqual(isolationIndex(state));
  });

  it("ne mesure rien quand il n'y a qu'une sous-population", () => {
    const state = run({ ...divergent, demes: 1, optimum: [0] });
    expect(isolationIndex(state)).toEqual({ within: 0, between: 0, totalIndex: 0, intrinsicIndex: 0, pairs: 0 });
  });
});
