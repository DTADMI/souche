import { LIMITS } from "./limits";
import type { SoucheConfig } from "./types";

/**
 * Validation de la configuration.
 *
 * POURQUOI ICI ET PAS DANS L'INTERFACE
 * Une configuration arrive aussi par fichier JSON et par URL : l'interface n'est
 * qu'une des portes. Chaque refus nomme la valeur fautive ET la borne, sinon
 * l'utilisateur ne sait pas quoi changer.
 */
export interface ValidationResult {
  ok: boolean;
  problems: string[];
}

export function validateConfig(config: SoucheConfig): ValidationResult {
  const problems: string[] = [];
  const check = (ok: boolean, message: string): void => {
    if (!ok) problems.push(message);
  };

  check(Number.isInteger(config.seed) && config.seed >= 0, "seed : entier positif attendu");
  check(
    Number.isInteger(config.demes) && config.demes >= 1 && config.demes <= LIMITS["demes.max"].value,
    `demes : entier de 1 a ${LIMITS["demes.max"].value}`
  );
  check(
    Number.isInteger(config.individualsPerDeme) &&
      config.individualsPerDeme >= LIMITS["deme.size.min"].value &&
      config.individualsPerDeme <= LIMITS["deme.size.max"].value,
    `individus par sous-population : entier de ${LIMITS["deme.size.min"].value} a ${LIMITS["deme.size.max"].value} (sous ${LIMITS["deme.size.min"].value}, la derive domine tout)`
  );
  check(
    Number.isInteger(config.loci) && config.loci >= 1 && config.loci <= LIMITS["loci.max"].value,
    `locus : entier de 1 a ${LIMITS["loci.max"].value}`
  );
  check(
    config.mutationRate >= 0 && config.mutationRate <= LIMITS["mutation.rate.max"].value,
    `taux de mutation : de 0 a ${LIMITS["mutation.rate.max"].value} par allele et par generation`
  );
  check(
    config.selectionWidth === 0 ||
      (config.selectionWidth >= LIMITS["selection.width.min"].value && Number.isFinite(config.selectionWidth)),
    `largeur de selection : 0 (neutre) ou au moins ${LIMITS["selection.width.min"].value}`
  );
  check(
    config.migrationRate >= 0 && config.migrationRate <= LIMITS["migration.rate.max"].value,
    `taux de migration : de 0 a ${LIMITS["migration.rate.max"].value} (au-dela, les sous-populations sont panmictiques)`
  );
  check(
    config.effectSize > 0 && config.effectSize <= LIMITS["effect.size.max"].value,
    `effet par allele : superieur a 0 et au plus ${LIMITS["effect.size.max"].value}`
  );
  check(
    config.assortativeMating >= 0 && Number.isFinite(config.assortativeMating),
    "homogamie : 0 (panmixie) ou un ecart-type positif"
  );
  check(
    // 0 est une duree valide : c'est l'etat initial, sans pas. L'interface interactive
    // (creer puis avancer a la main) en depend.
    Number.isInteger(config.generations) && config.generations >= 0 && config.generations <= LIMITS["generations.max"].value,
    `generations : entier de 0 a ${LIMITS["generations.max"].value} (0 = etat initial seulement)`
  );
  check(
    config.demes * config.individualsPerDeme <= LIMITS["population.max"].value,
    `population totale : ${config.demes * config.individualsPerDeme} individus, ${LIMITS["population.max"].value} au maximum (au-dela, une generation depasse le temps d'une image)`
  );
  const drift = config.optimumDrift ?? 0;
  const amplitude = config.optimumAmplitude ?? 0;
  const period = config.optimumPeriod ?? 0;
  check(Number.isFinite(drift) && Math.abs(drift) <= 1, "derive de l'optimum : entre -1 et 1 par generation");
  check(amplitude >= 0 && amplitude <= 100, "amplitude de l'optimum : de 0 a 100");
  check(amplitude === 0 || (Number.isInteger(period) && period >= 2), "periode de l'optimum : entier d'au moins 2 generations");
  if (config.space) {
    const { columns, falloff, barrierColumn } = config.space;
    check(
      Number.isInteger(columns) && columns >= 1 && columns <= config.demes,
      `colonnes de la grille : entier de 1 a ${config.demes} (le nombre de sous-populations)`
    );
    check(Number.isFinite(falloff) && falloff > 0 && falloff <= 100, "portee de la migration : de 0 (exclu) a 100");
    check(
      barrierColumn === undefined || (Number.isInteger(barrierColumn) && barrierColumn >= 1 && barrierColumn < columns),
      "colonne-barriere : entier de 1 a colonnes - 1 (sinon elle ne separe rien)"
    );
  }
  if (config.dominance !== undefined) {
    const values = typeof config.dominance === "number" ? [config.dominance] : config.dominance;
    check(
      values.length === 1 || values.length === config.loci,
      `dominance : une valeur (meme effet partout) ou une par locus (${config.loci} attendus)`
    );
    check(
      values.every((value) => Number.isFinite(value) && Math.abs(value) <= 10),
      "dominance : chaque deviation entre -10 et 10 (en unites de phenotype)"
    );
  }
  if (config.linkage) {
    const { chromosomes, recombinationRate } = config.linkage;
    check(
      Array.isArray(chromosomes) && chromosomes.length === config.loci,
      `liaison : un chromosome par locus (${config.loci} attendus)`
    );
    check(
      chromosomes.every((value) => Number.isInteger(value) && value >= 0),
      "liaison : chaque chromosome est un entier positif ou nul"
    );
    check(
      recombinationRate > 0 && recombinationRate <= 0.5,
      "liaison : taux de recombinaison entre 0 (exclu) et 0,5 (0,5 = libre)"
    );
  }
  if (config.epistasis) {
    check(
      config.epistasis.length <= Math.max(1, Math.floor((config.loci * (config.loci - 1)) / 2)),
      "epistasis : au plus une regle par paire de locus"
    );
    for (const rule of config.epistasis) {
      check(
        Number.isInteger(rule.a) && rule.a >= 0 && rule.a < config.loci && Number.isInteger(rule.b) && rule.b >= 0 && rule.b < config.loci,
        `epistasis : locus hors bornes (0 a ${config.loci - 1})`
      );
      check(rule.a !== rule.b, "epistasis : une regle relie deux locus differents");
      check(rule.penalty > 0 && rule.penalty < 1, "epistasis : penalite strictement entre 0 et 1 par copie");
    }
  }
  check(
    config.optimum.length === 1 || config.optimum.length === config.demes,
    "optimum : une valeur (meme milieu partout) ou une par sous-population"
  );
  check(
    config.optimum.every((value) => Number.isFinite(value)),
    "optimum : chaque valeur doit etre un nombre fini"
  );

  return { ok: problems.length === 0, problems };
}
