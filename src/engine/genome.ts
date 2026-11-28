import type { Rng } from "./rng";
import type { SoucheConfig } from "./types";

/**
 * Genome diploide additif : deux alleles par locus, chacun valant 0 ou 1, et
 * l'effet d'une copie de l'allele 1 s'ajoute au phenotype.
 *
 * POURQUOI CE MODELE ET PAS UN MODELE PLUS RICHE
 * L'effet additif est le seul cas ou les equations classiques s'ecrivent
 * exactement (reponse a la selection, decomposition de la variance). Un modele
 * avec dominance ou epistasis est plus realiste, mais il rend chaque resultat
 * dependant d'interactions qu'on ne peut plus attribuer a un mecanisme. Les
 * interactions sont un module prevu, pas un point de depart.
 */

export function genotypeLength(loci: number): number {
  return loci * 2;
}

/** Genotype aleatoire : chaque allele vaut 1 avec la probabilite `alleleFrequency1`. */
export function randomGenotype(loci: number, alleleFrequency1: number, rng: Rng): Uint8Array {
  const genotype = new Uint8Array(genotypeLength(loci));
  for (let index = 0; index < genotype.length; index += 1) {
    genotype[index] = rng.next() < alleleFrequency1 ? 1 : 0;
  }
  return genotype;
}

/**
 * Phenotype : effet additif, plus une deviation de dominance par locus heterozygote.
 *
 * POURQUOI UNE DEVIATION ET PAS UN « EFFET PAR ALLELE »
 * Un modele a deux alleles et effets propres (a1, a2) se ramene exactement a
 *      valeur = copies x a + d x (heterozygote ? 1 : 0)
 * avec a l'effet additif et d la deviation de dominance. C'est la parametrisation classique
 * de la genetique quantitative, elle garde le genome en 0/1 (donc les fichiers de
 * configuration et les tests anterieurs), et elle rend `d = 0` strictement identique au
 * modele additif precedent.
 *
 *   d = 0          additif pur (comportement d'avant)
 *   d = a          dominance complete de l'allele 1 (heterozygote = homozygote 1)
 *   d < 0          l'allele 1 est recessif (heterozygote plus bas que la moyenne)
 *   d > a          surdominance (heterozygote au-dessus des deux homozygotes)
 */
export function phenotypeOf(genotype: Uint8Array, config: SoucheConfig): number {
  const dominance = config.dominance;
  let value = 0;
  for (let locus = 0; locus < config.loci; locus += 1) {
    const first = genotype[locus * 2] ?? 0;
    const second = genotype[locus * 2 + 1] ?? 0;
    const copies = first + second;
    value += copies * config.effectSize;
    if (copies === 1 && dominance !== undefined) {
      value += typeof dominance === "number" ? dominance : (dominance[locus] ?? dominance[0] ?? 0);
    }
  }
  return value;
}

/** Copie un allele du parent pour le locus donne (0 ou 1). */
export function alleleOf(genotype: Uint8Array, locus: number, copy: 0 | 1): number {
  return genotype[locus * 2 + copy] ?? 0;
}

/** Mutation ponctuelle : chaque allele bascule 0 <-> 1 avec la probabilite `rate`. */
export function mutateInPlace(genotype: Uint8Array, rate: number, rng: Rng): void {
  if (rate <= 0) return;
  for (let index = 0; index < genotype.length; index += 1) {
    if (rng.next() < rate) genotype[index] = 1 - (genotype[index] ?? 0);
  }
}

/**
 * Recombinaison.
 *
 * DEUX MODES, ET LE MODE EST DECLARE PAR LA CONFIGURATION
 * - Sans `linkage` : recombinaison libre, un allele tire au hasard chez chaque parent,
 *   locus par locus. C'est le comportement precedent, conserve a l'identique pour que les
 *   configurations et les resultats publies ne changent pas de sens.
 * - Avec `linkage` : les locus d'un meme chromosome sont transmis en BLOC. On tire un
 *   haplotype de depart chez chaque parent, puis on change d'haplotype avec la probabilite
 *   `recombinationRate` a chaque frontiere entre locus voisins. Deux locus proches sont donc
 *   presque toujours transmis ensemble, et le desequilibre de liaison persiste.
 *
 * POURQUOI UN CROSSOVER ENTRE LOCUS VOISINS, ET PAS UN NOMBRE DE CROSSOVERS TIRE AU HASARD
 * Le modele ne dit rien de la longueur physique d'un chromosome : seule la distance
 * genetique entre locus voisins a un sens mesurable ici. Un taux par intervalle est donc
 * exactement ce que le modele peut porter.
 */
export function recombine(
  mother: Uint8Array,
  father: Uint8Array,
  config: SoucheConfig,
  rng: Rng
): Uint8Array {
  const genotype = new Uint8Array(genotypeLength(config.loci));
  const linkage = config.linkage;

  if (!linkage) {
    for (let locus = 0; locus < config.loci; locus += 1) {
      genotype[locus * 2] = alleleOf(mother, locus, rng.next() < 0.5 ? 0 : 1);
      genotype[locus * 2 + 1] = alleleOf(father, locus, rng.next() < 0.5 ? 0 : 1);
    }
    mutateInPlace(genotype, config.mutationRate, rng);
    return genotype;
  }

  // Un haplotype de depart par parent, puis changement a chaque frontiere avec la
  // probabilite demandee : la transmission est en blocs, pas locus par locus.
  let motherCopy: 0 | 1 = rng.next() < 0.5 ? 0 : 1;
  let fatherCopy: 0 | 1 = rng.next() < 0.5 ? 0 : 1;

  for (let locus = 0; locus < config.loci; locus += 1) {
    const previous = locus > 0 ? linkage.chromosomes[locus - 1] : undefined;
    const current = linkage.chromosomes[locus];
    if (locus > 0 && current === previous && rng.next() < linkage.recombinationRate) {
      motherCopy = motherCopy === 0 ? 1 : 0;
      fatherCopy = fatherCopy === 0 ? 1 : 0;
    }
    genotype[locus * 2] = alleleOf(mother, locus, motherCopy);
    genotype[locus * 2 + 1] = alleleOf(father, locus, fatherCopy);
  }

  mutateInPlace(genotype, config.mutationRate, rng);
  return genotype;
}
