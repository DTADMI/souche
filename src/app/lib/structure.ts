import { phenotypeOf, type Individual, type SimulationState } from "../../engine/index";

/**
 * Structure de la population : les reponses qu'une courbe ne donne pas.
 *
 * Pourquoi ce module existe. Les courbes disent ce qui arrive a une moyenne ; elles ne
 * disent jamais OU la variation se trouve. Les questions reelles devant une simulation
 * a plusieurs sous-populations sont : combien de la variation phenotypique est entre les
 * demes, quel deme derive, lequel est le plus variable, et y a-t-il des demes vides.
 *
 * Ce que ce module NE fait pas : il ne presente pas Fst comme la part de variance entre
 * demes. Fst mesure la differentiation des frequences alleliques ; la decomposition de
 * variance d'un trait est une autre quantite (ANOVA). Les deux sont affichees separement,
 * chacune sous son nom, parce qu'un Fst etiquete « part de variance » serait faux.
 */
export interface DemeStructure {
  deme: number;
  people: number;
  /** Phenotype moyen du deme. */
  mean: number;
  /** Ecart-type du phenotype dans le deme. */
  sd: number;
  /** Ecart du deme a la moyenne generale, en unites d'ecart-type general. */
  shift: number;
  /** Vrai quand le deme n'a plus personne. */
  empty: boolean;
}

export interface Structure {
  people: number;
  /** Moyenne generale du phenotype. */
  mean: number;
  /** Ecart-type general. */
  sd: number;
  /** Part de la variance TOTALE portee par les differences ENTRE demes (ANOVA a un facteur). */
  betweenShare: number;
  /** Part de la variance portee DANS les demes. */
  withinShare: number;
  /** Differentiation des frequences alleliques, telle que le moteur la calcule. */
  fst: number;
  demes: DemeStructure[];
  /** Deme le plus eloigne de la moyenne generale. */
  mostDivergent: DemeStructure | null;
  /** Nombre de demes vides. */
  emptyDemes: number;
}

function sd(values: number[], mean: number): number {
  if (values.length === 0) return 0;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

export function buildStructure(state: SimulationState): Structure {
  const { individuals, config } = state;
  const people = individuals.length;
  const phenotypes: number[] = [];
  const byDeme: number[][] = Array.from({ length: Math.max(1, config.demes) }, () => []);

  for (const individual of individuals as Individual[]) {
    const value = phenotypeOf(individual.genotype, config);
    phenotypes.push(value);
    byDeme[individual.deme]?.push(value);
  }

  const mean = people === 0 ? 0 : phenotypes.reduce((sum, value) => sum + value, 0) / people;
  const generalSd = sd(phenotypes, mean);

  // ANOVA a un facteur : la variance totale se separe en (entre les demes) + (dans les
  // demes). C'est la seule facon d'affirmer « X % de la variation est geographique ».
  let betweenSum = 0;
  let withinSum = 0;
  const demes: DemeStructure[] = byDeme.map((values, deme) => {
    const demeMean = values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
    const demeSd = sd(values, demeMean);
    if (values.length > 0) {
      betweenSum += values.length * (demeMean - mean) ** 2;
      withinSum += values.reduce((sum, value) => sum + (value - demeMean) ** 2, 0);
    }
    return {
      deme,
      people: values.length,
      mean: demeMean,
      sd: demeSd,
      shift: generalSd > 0 ? (demeMean - mean) / generalSd : 0,
      empty: values.length === 0,
    };
  });

  const totalSum = betweenSum + withinSum;
  const betweenShare = totalSum > 0 ? betweenSum / totalSum : 0;

  const mostDivergent = demes
    .filter((deme) => deme.people > 0)
    .reduce<DemeStructure | null>(
      (top, deme) => (top === null || Math.abs(deme.shift) > Math.abs(top.shift) ? deme : top),
      null,
    );

  return {
    people,
    mean,
    sd: generalSd,
    betweenShare,
    withinShare: 1 - betweenShare,
    fst: state.history[state.history.length - 1]?.fst ?? 0,
    demes,
    mostDivergent,
    emptyDemes: demes.filter((deme) => deme.empty).length,
  };
}
