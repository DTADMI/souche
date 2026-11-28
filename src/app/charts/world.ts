/**
 * Vue « monde » : les sous-populations sur leur grille, avec leur phenotype local.
 *
 * POURQUOI CETTE VUE MANQUAIT
 * Les courbes montrent une moyenne et un Fst. Elles ne montrent jamais OU la divergence se
 * trouve : un cline, une barriere, deux coins qui derivent. Une carte des demes le montre en
 * un coup d'oeil, et elle est calculable sans canvas (donc testable).
 */

export interface WorldInput {
  /** Phenotype moyen par sous-population. */
  perDeme: number[];
  /** Optimum du milieu par sous-population (longueur 1 = partout). */
  optimum: number[];
  /** Colonnes de la grille ; 0 ou absent = une seule ligne. */
  columns?: number | undefined;
}

export interface WorldCell {
  deme: number;
  x: number;
  y: number;
  /** Ecart au phenotype moyen de la metapopulation, en unites de phenotype. */
  deviation: number;
  /** Ecart a l'optimum local : negatif = en dessous, positif = au-dessus. */
  misfit: number;
  /** 0 = proche de l'optimum, 1 = tres loin. Code le MOTIF, pas seulement la couleur. */
  band: 0 | 1 | 2;
}

export interface WorldLayout {
  cells: WorldCell[];
  columns: number;
  rows: number;
  meanPhenotype: number;
  /** Ecart absolu maximal a l'optimum : l'echelle du motif. */
  maxMisfit: number;
  /** Ecart absolu maximal a la moyenne : l'echelle des barres de divergence. */
  maxDeviation: number;
}

export function worldLayout(input: WorldInput): WorldLayout {
  const demes = input.perDeme.length;
  if (demes === 0) {
    return { cells: [], columns: 0, rows: 0, meanPhenotype: 0, maxMisfit: 0, maxDeviation: 0 };
  }
  const columns = Math.max(1, Math.min(input.columns && input.columns > 0 ? input.columns : demes, demes));
  const rows = Math.ceil(demes / columns);
  const meanPhenotype = input.perDeme.reduce((sum, value) => sum + value, 0) / demes;
  const optimumOf = (deme: number): number => input.optimum[deme] ?? input.optimum[0] ?? 0;

  const misfits = input.perDeme.map((value, deme) => Math.abs(value - optimumOf(deme)));
  const maxMisfit = Math.max(...misfits, 1e-9);

  const cells: WorldCell[] = input.perDeme.map((value, deme) => {
    const misfit = value - optimumOf(deme);
    const relative = Math.abs(misfit) / maxMisfit;
    return {
      deme,
      x: deme % columns,
      y: Math.floor(deme / columns),
      deviation: value - meanPhenotype,
      misfit,
      // Trois bandes : proche, intermediaire, loin. Le motif porte l'information autant que
      // la teinte, pour que la carte se lise sans couleur.
      band: (relative < 0.34 ? 0 : relative < 0.67 ? 1 : 2) as 0 | 1 | 2,
    };
  });

  // POURQUOI UNE ECHELLE DE DIVERGENCE EN PLUS DU MOTIF
  // Le motif dit « loin de son optimum ». Quand toutes les sous-populations sont loin de la
  // meme facon (milieu brassé, optimum unique), la carte ne distinguerait plus rien. La barre,
  // elle, mesure l'ecart a la MOYENNE : c'est elle qui montre le cline.
  const maxDeviation = Math.max(...cells.map((cell) => Math.abs(cell.deviation)), 1e-9);
  return { cells, columns, rows, meanPhenotype, maxMisfit, maxDeviation };
}
