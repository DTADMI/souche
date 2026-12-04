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
  /**
   * Optimum mobile : deplacement lineaire de l'optimum par generation.
   * Absent ou 0 = optimum fixe, donc comportement identique aux versions precedentes.
   */
  optimumDrift?: number;
  /** Optimum qui oscille : amplitude et periode (en generations). */
  optimumAmplitude?: number;
  optimumPeriod?: number;
  /**
   * Espace explicite : les sous-populations sont posees sur une grille, et la migration
   * decroit avec la distance. `barrierColumn` bloque tout echange entre les colonnes de
   * part et d'autre. Absent = modele en ilot uniforme (comportement precedent).
   */
  space?: SpaceConfig;
  /** Gradient de ressource dans l'espace (brique `biomes`, ADR-001). Absent = uniforme. */
  biomes?: BiomeConfig;
  /**
   * Incompatibilites genetiques (Dobzhansky-Muller) : deux locus dont la porte simultanee
   * d'alleles derives coute. Absent = aucune epistasis.
   */
  epistasis?: EpistasisRule[];
  /**
   * Deviation de dominance par locus heterozygote : un nombre (meme valeur partout) ou un
   * tableau. Absent ou 0 = additif pur, comportement identique aux versions precedentes.
   */
  dominance?: number | number[];
  /**
   * Carte de liaison : chromosome de chaque locus, et taux de recombinaison entre locus
   * voisins d'un meme chromosome. Absent = recombinaison libre (comportement precedent).
   */
  linkage?: LinkageMap;
  /** Ecart-type tolere entre les phenotypes des deux parents ; 0 = panmixie. */
  assortativeMating: number;
  generations: number;
}

export interface LinkageMap {
  /** Un chromosome par locus, dans l'ordre des locus le long du chromosome. */
  chromosomes: number[];
  /** Probabilite de crossover entre deux locus voisins (0,5 = libre). */
  recombinationRate: number;
}

export interface EpistasisRule {
  /** Indices de locus (0 a loci - 1). */
  a: number;
  b: number;
  /** Cout par copie derivee portee aux deux locus, dans [0, 1). */
  penalty: number;
}

/**
 * Biomes : gradient de ressource dans l'espace. Le centre est riche, les bords pauvres, et
 * `gradient` dit a quelle vitesse la ressource tombe du centre au bord (0 = partout pareil).
 *
 * Optionnel et absent par defaut : sans lui, la capacite de charge est identique partout, donc
 * le comportement ne change pas. C'est la condition pour que la brique `biomes` soit reversible.
 */
export interface BiomeConfig {
  /** Chute de ressource du centre au bord, de 0 (uniforme) a 1 (bord sterile). */
  gradient: number;
  /** Ressource minimale au bord : un bord n'est jamais totalement sterile. */
  floor?: number;
}

export interface SpaceConfig {
  /** Colonnes de la grille : les sous-populations sont posees ligne par ligne. */
  columns: number;
  /** Distance a laquelle la migration tombe a 1/e. Plus petit = plus isole. */
  falloff: number;
  /** Colonne infranchissable : aucun echange ne traverse cette frontiere. */
  barrierColumn?: number;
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
  /**
   * Desequilibre de liaison moyen par distance (correlation de dosage) :
   * `ldByDistance[d]` = locus separes de d+1 positions.
   */
  ldByDistance: number[];
}

export interface SimulationState {
  config: SoucheConfig;
  rng: Rng;
  generation: number;
  individuals: Individual[];
  nextId: number;
  history: GenerationStats[];
}
