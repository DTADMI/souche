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
    Number.isInteger(config.generations) && config.generations >= 1 && config.generations <= LIMITS["generations.max"].value,
    `generations : entier de 1 a ${LIMITS["generations.max"].value}`
  );
  check(
    config.demes * config.individualsPerDeme <= LIMITS["population.max"].value,
    `population totale : ${config.demes * config.individualsPerDeme} individus, ${LIMITS["population.max"].value} au maximum (au-dela, une generation depasse le temps d'une image)`
  );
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
