import type { Rng } from "./rng";

/** Configuration complete d'une simulation. Serializable en JSON, sans code. */
export interface SoucheConfig {
  seed: number;
  demes: number;
  individualsPerDeme: number;
  loci: number;
  /** Probabilite de mutation par allele et par generation. */
  mutationRate: number;
  /** Effet additif d'une copie de l'allele 1 sur le phenotype, en unites de phenotype. */
  effectSize: number;
  /** Largeur de la cloche de fitness ; 0 = pas de selection (neutre). */
  selectionWidth: number;
  /** Optimum du phenotype par sous-population (longueur 1 = meme optimum partout). */
  optimum: number[];
  /** Probabilite qu'un parent vienne d'une autre sous-population (modele en ilot). */
  migrationRate: number;
  /** Ecart-type tolere entre les phenotypes des deux parents ; 0 = panmixie. */
  assortativeMating: number;
  generations: number;
}

/** Un individu diploide : deux alleles par locus, 0 ou 1, effet additif. */
export interface Individual {
  id: number;
  genotype: Uint8Array;
  deme: number;
}

/** Statistiques d'une generation, toutes calculees, aucune deduite. */
export interface GenerationStats {
  generation: number;
  /** Phenotype moyen de toute la metapopulation. */
  meanPhenotype: number;
  /** Variance phenotypique (totale, toutes sous-populations). */
  variancePhenotype: number;
  /** Heterozygosite attendue sous Hardy-Weinberg, moyennee sur les locus. */
  expectedHeterozygosity: number;
  /** Heterozygosite observee, moyennee sur les locus. */
  observedHeterozygosity: number;
  /** Fst de Wright entre sous-populations (0 = panmixie, 1 = fixation locale). */
  fst: number;
  /** Nombre de locus fixes (frequence globale de l'allele 1 a 0 ou 1). */
  fixations: number;
  /** Phenotype moyen par sous-population. */
  perDeme: number[];
  /** Frequence de l'allele 1, locus par locus : matiere premiere des graphiques. */
  alleleFrequencies: number[];
}

export interface SimulationState {
  config: SoucheConfig;
  rng: Rng;
  generation: number;
  individuals: Individual[];
  nextId: number;
  history: GenerationStats[];
}
