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
    ldByDistance: linkageDisequilibrium(individuals, config),
    variancePhenotype: variance,
    expectedHeterozygosity: expectedHeterozygosity(individuals, config.loci),
    observedHeterozygosity: observedHeterozygosity(individuals, config.loci),
    fst: fst(individuals, config),
    fixations: fixationCount(individuals, config.loci),
    perDeme,
    alleleFrequencies: alleleFrequencies(individuals, config.loci),
  };
}

/**
 * Desequilibre de liaison par distance genetique.
 *
 * POURQUOI UNE CORRELATION DE DOSAGE, ET PAS UN r2 HAPLOTYPIQUE
 * Les genotypes sont non phases : on ne sait pas quel allele d'un locus est sur quel
 * chromosome. Un r2 haplotypique exigerait une inference de phase, donc un modele de plus.
 * La correlation des dosages (0, 1 ou 2 copies) est une mesure composite, bornee dans
 * [0, 1], qui repond a la question posee : deux locus proches sont-ils transmis ensemble.
 * Elle n'est pas le r2 des manuels, et le graphique le dit.
 *
 * `result[d]` = correlation moyenne entre locus separes de d+1 positions.
 */
export function linkageDisequilibrium(
  individuals: Individual[],
  config: { loci: number; linkage?: { chromosomes: number[] } }
): number[] {
  const loci = config.loci;
  if (individuals.length < 3 || loci < 2) return [];
  const dosages: number[][] = [];
  for (const individual of individuals) {
    const row: number[] = [];
    for (let locus = 0; locus < loci; locus += 1) {
      row.push((individual.genotype[locus * 2] ?? 0) + (individual.genotype[locus * 2 + 1] ?? 0));
    }
    dosages.push(row);
  }

  const chromosomes = config.linkage?.chromosomes;
  const byDistance: number[][] = Array.from({ length: loci - 1 }, () => []);
  for (let first = 0; first < loci; first += 1) {
    for (let second = first + 1; second < loci; second += 1) {
      // Deux locus de chromosomes differents ne sont jamais transmis ensemble : les inclure
      // melangerait une absence de liaison (chromosomes distincts) avec une distance grande,
      // et le graphique n'aurait plus de sens.
      if (chromosomes && chromosomes[first] !== chromosomes[second]) continue;
      const a = dosages.map((row) => row[first] ?? 0);
      const b = dosages.map((row) => row[second] ?? 0);
      const r = pearson(a, b);
      if (Number.isFinite(r)) byDistance[second - first - 1]?.push(Math.abs(r));
    }
  }
  // On coupe les distances qui n'existent pas (au-dela de la longueur d'un chromosome) :
  // un zero de convention se lirait comme « pas de liaison » alors qu'il n'y a pas de paire.
  let used = -1;
  for (let index = 0; index < byDistance.length; index += 1) {
    if ((byDistance[index]?.length ?? 0) > 0) used = index;
  }
  return byDistance.slice(0, used + 1).map((values) => (values.length === 0 ? 0 : mean(values)));
}

function pearson(a: number[], b: number[]): number {
  const meanA = mean(a);
  const meanB = mean(b);
  let covariance = 0;
  let varianceA = 0;
  let varianceB = 0;
  for (let index = 0; index < a.length; index += 1) {
    const da = (a[index] ?? 0) - meanA;
    const db = (b[index] ?? 0) - meanB;
    covariance += da * db;
    varianceA += da * da;
    varianceB += db * db;
  }
  const denominator = Math.sqrt(varianceA * varianceB);
  return denominator === 0 ? 0 : covariance / denominator;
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
