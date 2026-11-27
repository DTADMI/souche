/**
 * Fitness : deux pressions seulement, et chacune dit ce qu'elle modelise.
 *
 * 1. Viabilite. Le phenotype z est compare a l'optimum du milieu, avec une cloche
 *    gaussienne de largeur omega :
 *        w(z) = exp( -(z - theta)^2 / (2 * omega^2) )
 *    C'est la selection stabilisante (un optimum) ; en deplacant theta par
 *    sous-population, la meme formule produit un cline, et en prenant omega grand
 *    elle tend vers la neutralite.
 *
 * 2. Homogamie. Deux parents de phenotypes eloignes s'apparient moins :
 *        p(appariement) = exp( -(z1 - z2)^2 / (2 * sigma^2) )
 *    sigma infini redonne la panmixie. C'est le mecanisme qui, combine a une
 *    selection disruptive, peut faire apparaitre deux groupes reproductivement
 *    separes - l'amorce d'une speciation.
 */

export function viabilityWeight(phenotype: number, optimum: number, width: number): number {
  if (width <= 0) return 1;
  const distance = phenotype - optimum;
  return Math.exp(-(distance * distance) / (2 * width * width));
}

export function mateWeight(phenotypeA: number, phenotypeB: number, sigma: number): number {
  if (sigma <= 0) return 1;
  const distance = phenotypeA - phenotypeB;
  return Math.exp(-(distance * distance) / (2 * sigma * sigma));
}

/** Optimum de la sous-population `deme` (la liste peut n'avoir qu'une entree). */
export function optimumFor(optimum: number[], deme: number): number {
  if (optimum.length === 0) return 0;
  return optimum[deme] ?? optimum[0] ?? 0;
}
