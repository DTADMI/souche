import type { Semi } from "./colony";

/**
 * Modes de rendu du Semis, et l'unite d'affichage de chacun.
 *
 * Le Semis est une colonie de graines sans demes : la question « un blob par groupe »
 * ne s'y transpose pas telle quelle. Ce module repond a la question posee : puisqu'on a
 * la donnee, l'unite devient un PARAMETRE du mode, pas une decision cachee.
 *
 * Trois unites, trois questions :
 * - `zones`   : ou est la colonie, ou s'eteint-elle (grille spatiale) ;
 * - `traits`  : qui est la, quelle gamme de taille occupe l'espace (classes de taille) ;
 * - `density` : ou est la masse, un point par graine, aucune identite.
 *
 * Le mode individuel reste le meilleur sous son seuil, et il est RETIRE au-dela, parce
 * qu'un corps de 17 px sur 720 x 420 cesse d'etre un individu quand ils se superposent :
 * il devient une texture.
 */
export type SemisMode = "individual" | "zones" | "traits" | "density";

/** Surface logique du canvas du Semis (voir ColonyView). */
export const SEMIS_AREA = 720 * 420;

/**
 * Couverture au-dela de laquelle deux corps ne se distinguent plus. Ce n'est pas une
 * mesure machine : c'est un seuil de LISIBILITE, declare comme tel, et il se calcule
 * depuis la taille moyenne des corps au lieu d'etre un nombre magique.
 */
export const READABLE_COVERAGE = 0.2;

/** Surface d'un corps, d'apres le dessin : 17 x 12 px multiplie par la taille. */
export function bodyArea(meanSize: number): number {
  const size = Math.max(0.2, meanSize);
  return Math.PI * (8.5 * size) * (6 * size);
}

/** Nombre de corps au-dela duquel le mode individuel mentirait sur ce qu'il dessine. */
export function individualLimit(meanSize: number): number {
  return Math.max(20, Math.floor((READABLE_COVERAGE * SEMIS_AREA) / bodyArea(meanSize)));
}

export interface SemisAvailability {
  modes: SemisMode[];
  individualLimit: number;
  /** Raison du retrait du mode individuel, quand il est retire. */
  removedReason: "population" | null;
}

export function availableSemisModes(population: number, meanSize: number): SemisAvailability {
  const limit = individualLimit(meanSize);
  const individual = population <= limit;
  return {
    modes: individual
      ? ["individual", "zones", "traits", "density"]
      : ["zones", "traits", "density"],
    individualLimit: limit,
    removedReason: individual ? null : "population",
  };
}

export interface ZoneCell {
  index: number;
  count: number;
  /** Taille moyenne des graines de la cellule. */
  meanSize: number;
  /** Energie moyenne, pour distinguer une zone pleine d'une zone affamee. */
  meanEnergy: number;
}

export function byZones(semis: Semi[], columns = 6, rows = 4): ZoneCell[] {
  const cells: Array<{ count: number; size: number; energy: number }> = Array.from(
    { length: columns * rows },
    () => ({ count: 0, size: 0, energy: 0 }),
  );
  for (const semi of semis) {
    const column = Math.min(columns - 1, Math.max(0, Math.floor((semi.x / 720) * columns)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor((semi.y / 420) * rows)));
    const cell = cells[row * columns + column];
    if (!cell) continue;
    cell.count += 1;
    cell.size += semi.size;
    cell.energy += semi.energy;
  }
  return cells.map((cell, index) => ({
    index,
    count: cell.count,
    meanSize: cell.count === 0 ? 0 : cell.size / cell.count,
    meanEnergy: cell.count === 0 ? 0 : cell.energy / cell.count,
  }));
}

export interface TraitClass {
  index: number;
  /** Bornes de la classe, en unites de taille. */
  from: number;
  to: number;
  count: number;
  meanEnergy: number;
}

/**
 * Classes de taille a largeur egale, entre le plus petit et le plus grand corps present.
 * Des bornes fixes seraient arbitraires ; des bornes derivees de la population disent
 * « la gamme occupee » et changent avec elle, ce qui est le fait a observer.
 */
export function byTraitClasses(semis: Semi[], classes = 5): TraitClass[] {
  if (semis.length === 0) return [];
  const sizes = semis.map((semi) => semi.size);
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);
  const width = (max - min) / classes || 1;
  const buckets: TraitClass[] = Array.from({ length: classes }, (_, index) => ({
    index,
    from: min + index * width,
    to: min + (index + 1) * width,
    count: 0,
    meanEnergy: 0,
  }));
  const energySum = new Array(classes).fill(0);
  for (const semi of semis) {
    const raw = Math.floor((semi.size - min) / width);
    const index = Math.min(classes - 1, Math.max(0, raw));
    buckets[index]!.count += 1;
    energySum[index] += semi.energy;
  }
  for (const bucket of buckets) {
    bucket.meanEnergy = bucket.count === 0 ? 0 : energySum[bucket.index] / bucket.count;
  }
  return buckets;
}
