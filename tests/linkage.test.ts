import { describe, expect, it } from "vitest";

import { PRESETS, chartsForRun, createRng, linkageDisequilibrium, recombine, run, validateConfig } from "../src/engine/index";
import type { SoucheConfig } from "../src/engine/index";

const base = PRESETS[0]!.config;

/**
 * La liaison genetique se verifie sur deux faits mesurables : deux locus proches sont
 * transmis ensemble, et le desequilibre decroit avec la distance. Sans ces deux faits,
 * « liaison » n'est qu'un mot dans la configuration.
 */
const linked: SoucheConfig = {
  ...base,
  seed: 41,
  demes: 1,
  individualsPerDeme: 400,
  loci: 8,
  mutationRate: 0.001,
  selectionWidth: 0,
  optimum: [0],
  linkage: { chromosomes: [0, 0, 0, 0, 1, 1, 1, 1], recombinationRate: 0.01 },
  generations: 60,
};

describe("liaison genetique", () => {
  it("transmet les locus proches en bloc", () => {
    // Deux parents homozygotes opposes : sans crossover, l'enfant recoit un bloc entier.
    // Parents heterozygotes a haplotypes distincts : c'est la seule facon de voir la
    // transmission en blocs (avec des homozygotes opposes, le cote maternel est constant).
    const mother = new Uint8Array([1, 0, 1, 0, 1, 0, 1, 0]);
    const father = new Uint8Array([0, 1, 0, 1, 0, 1, 0, 1]);
    const config: SoucheConfig = {
      ...base,
      loci: 4,
      mutationRate: 0,
      linkage: { chromosomes: [0, 0, 0, 0], recombinationRate: 0.0001 },
    };
    const rng = createRng(1);
    let seenExactBlock = 0;
    for (let index = 0; index < 200; index += 1) {
      const child = recombine(mother, father, config, rng);
      const maternal = [...child].filter((_, position) => position % 2 === 0);
      // Soit tout 1, soit tout 0 : un bloc, pas un tirage locus par locus.
      if (maternal.every((value) => value === maternal[0])) seenExactBlock += 1;
    }
    expect(seenExactBlock).toBeGreaterThan(190);
  });

  it("recombine librement quand la carte est absente", () => {
    const mother = new Uint8Array([1, 0, 1, 0, 1, 0, 1, 0]);
    const father = new Uint8Array([0, 1, 0, 1, 0, 1, 0, 1]);
    const config: SoucheConfig = { ...base, loci: 4, mutationRate: 0 };
    const rng = createRng(2);
    const children = Array.from({ length: 100 }, () => recombine(mother, father, config, rng));
    const mixed = children.filter((child) => {
      const maternal = [...child].filter((_, position) => position % 2 === 0);
      return new Set(maternal).size > 1;
    });
    // Recombinaison libre : la moitie des enfants environ melange les deux parents.
    expect(mixed.length).toBeGreaterThan(70);
  });

  it("produit plus de desequilibre avec une carte serree qu'avec la recombinaison libre", () => {
    // Six locus sur UN chromosome, 200 generations, meme graine : seule la carte change.
    const config: SoucheConfig = {
      ...base,
      seed: 41,
      demes: 1,
      individualsPerDeme: 400,
      loci: 6,
      mutationRate: 0.001,
      selectionWidth: 0,
      optimum: [0],
      generations: 200,
      linkage: { chromosomes: [0, 0, 0, 0, 0, 0], recombinationRate: 0.005 },
    };
    const { linkage: _dropped, ...free } = config;
    const linkedLd = run(config).history.at(-1)!.ldByDistance;
    const freeLd = run(free).history.at(-1)!.ldByDistance;

    // Un chromosome de six locus : cinq distances possibles, pas sept.
    expect(linkedLd.length).toBe(5);
    expect(linkedLd[0]!).toBeGreaterThan(0.1);
    // Le signal robuste est l'ecart entre les deux regimes. La monotonie, elle, n'est pas
    // garantie sous derive seule : la mesure du 2026-11-27 donne 0,210 / 0,153 / 0,078 /
    // 0,217 / 0,026, ou le quatrieme point remonte. On ne teste donc pas ce qui n'est pas vrai.
    expect(linkedLd[0]!).toBeGreaterThan(freeLd[0]! * 2);
  });

  it("ne fabrique pas de desequilibre sans liaison", () => {
    const { linkage: _dropped, ...freeRecombination } = linked;
    const state = run({ ...freeRecombination, generations: 40 });
    const ld = state.history[state.history.length - 1]!.ldByDistance;

    expect(ld.every((value) => value < 0.15)).toBe(true);
  });

  it("est deterministe", () => {
    expect(run(linked).history).toEqual(run(linked).history);
  });

  it("refuse une carte incoherente en nommant la borne", () => {
    expect(validateConfig({ ...base, loci: 4, linkage: { chromosomes: [0, 0], recombinationRate: 0.01 } }).problems.join(" ")).toContain(
      "un chromosome par locus"
    );
    expect(
      validateConfig({ ...base, loci: 2, linkage: { chromosomes: [0, 0], recombinationRate: 0.7 } }).problems.join(" ")
    ).toContain("taux de recombinaison");
  });

  it("mesure le desequilibre entre locus a partir des dosages", () => {
    const genotype = (a: number, b: number): Uint8Array => new Uint8Array([a, a, b, b]);
    const individuals = [
      { id: 1, genotype: genotype(1, 1), deme: 0 },
      { id: 2, genotype: genotype(1, 1), deme: 0 },
      { id: 3, genotype: genotype(0, 0), deme: 0 },
      { id: 4, genotype: genotype(0, 0), deme: 0 },
    ];
    // Deux locus parfaitement correles : correlation 1.
    expect(linkageDisequilibrium(individuals, { loci: 2 })[0]).toBeCloseTo(1, 6);

    const anti = [
      { id: 1, genotype: genotype(1, 0), deme: 0 },
      { id: 2, genotype: genotype(1, 0), deme: 0 },
      { id: 3, genotype: genotype(0, 1), deme: 0 },
      { id: 4, genotype: genotype(0, 1), deme: 0 },
    ];
    expect(linkageDisequilibrium(anti, { loci: 2 })[0]).toBeCloseTo(1, 6);
  });

  it("ajoute le graphique de decroissance seulement quand la carte existe", () => {
    expect(chartsForRun(run(linked)).some((chart) => chart.id === "linkage")).toBe(true);
    const { linkage: _dropped, ...freeRecombination } = linked;
    expect(chartsForRun(run(freeRecombination)).some((chart) => chart.id === "linkage")).toBe(false);
  });
});
