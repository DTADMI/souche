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

/**
 * Poids d'incompatibilite genetique.
 *
 * POURQUOI PAR COPIE, ET PAS PAR PORTEUR
 * Un hybride F1 est heterozygote aux deux locus. Appliquer la penalite entiere des le
 * premier allele ferait de tout hybride un mort : ce n'est plus un modele, c'est une
 * conclusion deja ecrite. Ici, un porteur simple paie la moitie (au carre), un homozygote
 * paie tout.
 */
export function epistasisWeight(
  genotype: Uint8Array,
  rules: ReadonlyArray<{ a: number; b: number; penalty: number }> | undefined
): number {
  if (!rules || rules.length === 0) return 1;
  let weight = 1;
  for (const rule of rules) {
    const copiesA = (genotype[rule.a * 2] ?? 0) + (genotype[rule.a * 2 + 1] ?? 0);
    const copiesB = (genotype[rule.b * 2] ?? 0) + (genotype[rule.b * 2 + 1] ?? 0);
    const copies = Math.min(copiesA, copiesB);
    if (copies > 0) weight *= (1 - rule.penalty) ** copies;
  }
  return weight;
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

/**
 * Optimum a une generation donnee : fixe, en derive, ou oscillant.
 *
 * POURQUOI UNE FONCTION PURE ET PAS UN CHAMP MUTABLE
 * L'optimum doit pouvoir etre recalcule pour n'importe quelle generation (rejouer une
 * execution, tracer la cible sur un graphique) sans dependre de l'ordre des appels. Un
 * champ modifie a chaque pas rendrait le resultat dependant du nombre de lectures.
 */
export function optimumAt(
  config: { optimum: number[]; optimumDrift?: number; optimumAmplitude?: number; optimumPeriod?: number },
  deme: number,
  generation: number
): number {
  const base = optimumFor(config.optimum, deme);
  const drift = (config.optimumDrift ?? 0) * generation;
  const amplitude = config.optimumAmplitude ?? 0;
  const period = config.optimumPeriod ?? 0;
  const oscillation = amplitude !== 0 && period > 0 ? amplitude * Math.cos((2 * Math.PI * generation) / period) : 0;
  return base + drift + oscillation;
}
