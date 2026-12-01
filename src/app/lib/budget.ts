import type { SoucheConfig } from "../../engine/index";

/**
 * Budget de calcul du simulateur, et ce qu'il change quand on le depasse.
 *
 * Pourquoi ce module existe. Le panneau de reglages REFUSAIT une configuration hors
 * bornes (mesure P2-06 : 5 000 individus refuses) et, en dessous des bornes, une
 * grosse population ralentissait la boucle sans que rien ne le dise. Les deux
 * contredisent la doctrine retenue : au-dela d'une limite, on continue avec un mode
 * approprié, on ne ferme pas la porte.
 *
 * Le cout d'un pas est en `individus x sous-populations` (chaque pas parcourt chaque
 * individu de chaque sous-population) : 0,65 ms a 300 paires, 14,59 ms a 7 200,
 * mesures du 2026-11-30. Le budget s'exprime donc dans cette unite, et non dans
 * celle qui se voit.
 */
export const PAIR_BUDGET = 4000;

/** Budget d'une image, en millisecondes : deux tiers d'une trame a 60 Hz. */
export const FRAME_BUDGET_MS = 12;

/**
 * Cout estime d'un pas, en millisecondes. Modele lineaire calibre sur les mesures ;
 * une erreur du modele ne change pas la simulation, elle change seulement le nombre
 * de pas par image.
 */
export function estimateStepMs(pairs: number): number {
  return 0.002 * Math.max(0, pairs) + 0.05;
}

export interface BudgetState {
  pairs: number;
  overBudget: boolean;
  /** Pas de simulation par image, borne par le budget. */
  stepsPerFrame: number;
  /** Pas demandes par la personne (le curseur de vitesse). */
  requested: number;
  /** Le nombre de pas a ete reduit par le budget, et non par la personne. */
  throttled: boolean;
}

export function budgetOf(
  config: Pick<SoucheConfig, "individualsPerDeme" | "demes">,
  requested = 1,
): BudgetState {
  const pairs = Math.max(0, Math.round(config.individualsPerDeme)) * Math.max(1, Math.round(config.demes));
  const affordable = Math.max(1, Math.floor(FRAME_BUDGET_MS / estimateStepMs(pairs)));
  const wanted = Math.max(1, Math.round(requested));
  return {
    pairs,
    overBudget: pairs > PAIR_BUDGET,
    stepsPerFrame: Math.min(wanted, affordable),
    requested: wanted,
    throttled: wanted > affordable,
  };
}

/**
 * Ramener une configuration dans les bornes du registre, en nommant chaque
 * ajustement.
 *
 * Pourquoi ici et pas dans le moteur : le moteur doit REFUSER une configuration
 * invalide (c'est son contrat, et la suite de conformite s'y appuie). C'est
 * l'interface qui decide de ne pas la presenter comme un mur : elle essaie la valeur
 * voisine et dit ce qu'elle a change.
 */
export interface ClampResult {
  config: SoucheConfig;
  adjustments: string[];
}

const BOUNDS: Array<{ key: keyof SoucheConfig; min: number; max: number; integer: boolean; label: string }> = [
  { key: "demes", min: 1, max: 12, integer: true, label: "sous-populations" },
  { key: "individualsPerDeme", min: 20, max: 600, integer: true, label: "individus" },
  { key: "loci", min: 1, max: 16, integer: true, label: "loci" },
  { key: "generations", min: 0, max: 2000, integer: true, label: "generations" },
  { key: "mutationRate", min: 0, max: 0.1, integer: false, label: "mutation" },
  { key: "migrationRate", min: 0, max: 0.2, integer: false, label: "migration" },
  { key: "effectSize", min: 0.01, max: 1, integer: false, label: "taille d'effet" },
];

export function clampToBounds(config: SoucheConfig): ClampResult {
  const next: SoucheConfig = { ...config };
  const adjustments: string[] = [];

  for (const bounds of BOUNDS) {
    const current = next[bounds.key] as number;
    const value = Number.isFinite(current) ? current : bounds.min;
    const bounded = Math.min(bounds.max, Math.max(bounds.min, bounds.integer ? Math.round(value) : value));
    if (bounded !== current) {
      (next[bounds.key] as number) = bounded;
      adjustments.push(`${bounds.label} : ${Number.isFinite(current) ? current : "?"} vers ${bounded}`);
    }
  }

  // Le plafond de population est un produit : on reduit les individus, parce que
  // reduire les sous-populations changerait la structure du modele.
  const populationMax = 2000;
  while (next.demes * next.individualsPerDeme > populationMax && next.individualsPerDeme > 20) {
    next.individualsPerDeme -= 10;
  }
  if (next.demes * next.individualsPerDeme > populationMax) {
    adjustments.push(`population totale ramenee sous ${populationMax}`);
  }

  return { config: next, adjustments };
}
