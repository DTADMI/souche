import { phenotypeOf } from "./genome";
import { optimumFor, viabilityWeight } from "./fitness";
import type { GenerationStats, Individual, SoucheConfig, SimulationState } from "./types";

/**
 * Statistiques : elles se CALCULENT, elles ne se declarent pas.
 *
 * Chaque valeur porte sa definition dans son nom, parce que trois heterozygotes
 * differentes cohabitent dans la litterature : attendue (2pq), observee (fraction
 * d'heterozygotes), et celle d'un locus unique. Confondre les trois est l'erreur la
 * plus frequente des visualisations de genetique des populations.
 */

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}

export function expectedHeterozygosity(individuals: Individual[], loci: number): number {
  if (individuals.length === 0 || loci === 0) return 0;
  let total = 0;
  for (let locus = 0; locus < loci; locus += 1) {
    let copies = 0;
    for (const individual of individuals) {
      copies += (individual.genotype[locus * 2] ?? 0) + (individual.genotype[locus * 2 + 1] ?? 0);
    }
    const frequency = copies / (individuals.length * 2);
    total += 2 * frequency * (1 - frequency);
  }
  return total / loci;
}

export function observedHeterozygosity(individuals: Individual[], loci: number): number {
  if (individuals.length === 0 || loci === 0) return 0;
  let total = 0;
  for (let locus = 0; locus < loci; locus += 1) {
    let heterozygous = 0;
    for (const individual of individuals) {
      if ((individual.genotype[locus * 2] ?? 0) !== (individual.genotype[locus * 2 + 1] ?? 0)) {
        heterozygous += 1;
      }
    }
    total += heterozygous / individuals.length;
  }
  return total / loci;
}

/** Frequence de l'allele 1, locus par locus. */
export function alleleFrequencies(individuals: Individual[], loci: number): number[] {
  const frequencies: number[] = [];
  if (individuals.length === 0) return frequencies;
  for (let locus = 0; locus < loci; locus += 1) {
    let copies = 0;
    for (const individual of individuals) {
      copies += (individual.genotype[locus * 2] ?? 0) + (individual.genotype[locus * 2 + 1] ?? 0);
    }
    frequencies.push(copies / (individuals.length * 2));
  }
  return frequencies;
}

export function fixationCount(individuals: Individual[], loci: number): number {
  if (individuals.length === 0) return 0;
  let fixed = 0;
  for (let locus = 0; locus < loci; locus += 1) {
    let copies = 0;
    for (const individual of individuals) {
      copies += (individual.genotype[locus * 2] ?? 0) + (individual.genotype[locus * 2 + 1] ?? 0);
    }
    if (copies === 0 || copies === individuals.length * 2) fixed += 1;
  }
  return fixed;
}

/**
 * Fst de Wright : (Ht - Hs) / Ht, ou Hs est l'heterozygosite attendue moyennee
 * dans les sous-populations et Ht celle de la metapopulation. 0 = panmixie,
 * 1 = chaque sous-population fixee sur des alleles differents.
 */
export function fst(individuals: Individual[], config: SoucheConfig): number {
  if (individuals.length === 0 || config.loci === 0) return 0;

  const byDeme: Individual[][] = Array.from({ length: config.demes }, () => []);
  for (const individual of individuals) byDeme[individual.deme]?.push(individual);

  const hs = mean(byDeme.filter((group) => group.length > 0).map((group) => expectedHeterozygosity(group, config.loci)));
  const ht = expectedHeterozygosity(individuals, config.loci);
  if (ht <= 0) return 0;
  return Math.max(0, (ht - hs) / ht);
}

export function computeStats(state: SimulationState): GenerationStats {
  const { individuals, config, generation } = state;
  const phenotypes = individuals.map((individual) => phenotypeOf(individual.genotype, config));
  const average = mean(phenotypes);
  const variance = mean(phenotypes.map((value) => (value - average) ** 2));

  const perDeme = Array.from({ length: config.demes }, (_, deme) => {
    const group = phenotypes.filter((_, index) => individuals[index]?.deme === deme);
    return mean(group);
  });

  return {
    generation,
    meanPhenotype: average,
    variancePhenotype: variance,
    expectedHeterozygosity: expectedHeterozygosity(individuals, config.loci),
    observedHeterozygosity: observedHeterozygosity(individuals, config.loci),
    fst: fst(individuals, config),
    fixations: fixationCount(individuals, config.loci),
    perDeme,
    alleleFrequencies: alleleFrequencies(individuals, config.loci),
  };
}

/** Charge adaptative moyenne : sert au tableau de bord, pas a la dynamique. */
export function meanFitness(state: SimulationState): number {
  const { individuals, config } = state;
  if (individuals.length === 0) return 0;
  const weights = individuals.map((individual) =>
    viabilityWeight(phenotypeOf(individual.genotype, config), optimumFor(config.optimum, individual.deme), config.selectionWidth)
  );
  return mean(weights);
}
