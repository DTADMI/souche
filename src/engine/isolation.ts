import { epistasisWeight, optimumAt, viabilityWeight } from "./fitness";
import { phenotypeOf, recombine } from "./genome";
import { createRng } from "./rng";
import type { Individual, SimulationState } from "./types";

/**
 * Isolement reproducteur, mesure et non declare.
 *
 * POURQUOI UN INDICE PLUTOT QU'UN SEUIL
 * Dire « c'est une espece quand Fst depasse 0,3 » est une convention d'affichage : un seuil
 * ne cree pas un isolement. Ce qui compte est ce que paient les hybrides. On forme donc de
 * vrais hybrides par recombinaison, on calcule leur valeur selective, et on la compare a
 * celle des couples de la meme sous-population :
 *
 *     I = 1 - w(entre) / w(dans)
 *
 * I = 0 : les hybrides ne paient rien. I proche de 1 : ils sont presque inviables.
 *
 * La graine est fixe : deux executions comparables donnent le meme indice, sinon on ne
 * pourrait pas dire « l'isolement a augmente ».
 */
export interface IsolationReport {
  /** Valeur selective moyenne d'un couple de la meme sous-population. */
  within: number;
  /** Valeur selective moyenne d'un couple entre deux sous-populations. */
  between: number;
  /** 1 - between/within sur la valeur selective TOTALE (intrinseque x ecologique). */
  totalIndex: number;
  /**
   * Isolement INTRINSEQUE : ce que l'hybride paie a cause de son genotype seul, dans le
   * meme milieu que ses voisins. C'est la part que l'epistasie explique.
   */
  intrinsicIndex: number;
  /** Nombre d'hybrides evalues (0 = pas de comparaison possible). */
  pairs: number;
}

const SEED = 20261127;

/**
 * POURQUOI DEUX INDICES ET PAS UN
 * Un hybride entre deux sous-populations adaptees a des milieux differents paie DEUX choses :
 * son genotype (incompatibilite) et son adaptation locale (il ressemble a l'autre milieu).
 * Mesure sur ce moteur : sans aucune epistasis, l'indice total atteint deja 0,99, parce que
 * l'ecart ecologique domine tout. Un indice unique aurait donc attribue a la genetique ce
 * qui revient a l'ecologie. On separe les deux, et on declare laquelle on regarde.
 */
function fitnessParts(
  genotype: Uint8Array,
  state: SimulationState,
  deme: number,
  generation: number
): { intrinsic: number; ecological: number; total: number } {
  const config = state.config;
  const phenotype = phenotypeOf(genotype, config);
  const ecological = viabilityWeight(phenotype, optimumAt(config, deme, generation), config.selectionWidth);
  const intrinsic = epistasisWeight(genotype, config.epistasis);
  return { intrinsic, ecological, total: intrinsic * ecological };
}

export function isolationIndex(state: SimulationState, samples = 200): IsolationReport {
  const byDeme = new Map<number, Individual[]>();
  for (const individual of state.individuals) {
    const list = byDeme.get(individual.deme) ?? [];
    list.push(individual);
    byDeme.set(individual.deme, list);
  }
  const demes = [...byDeme.keys()].sort((a, b) => a - b);
  if (demes.length < 2) return { within: 0, between: 0, totalIndex: 0, intrinsicIndex: 0, pairs: 0 };

  const rng = createRng(SEED);
  const pick = (list: Individual[]): Individual => list[rng.int(list.length)]!;

  const sums = { within: 0, between: 0, withinIntrinsic: 0, betweenIntrinsic: 0 };
  let pairs = 0;

  for (let index = 0; index < samples; index += 1) {
    const deme = demes[rng.int(demes.length)]!;
    const own = byDeme.get(deme) ?? [];
    const first = pick(own);
    const second = pick(own);
    if (own.length < 2) continue;
    const withinParts = fitnessParts(recombine(first.genotype, second.genotype, state.config, rng), state, deme, state.generation);
    sums.within += withinParts.total;
    sums.withinIntrinsic += withinParts.intrinsic;

    const otherDeme = demes[(demes.indexOf(deme) + 1 + rng.int(demes.length - 1)) % demes.length]!;
    const foreign = byDeme.get(otherDeme) ?? [];
    if (foreign.length === 0) continue;
    const foreignParent = pick(foreign);
    // L'hybride est evalue dans le milieu de SA sous-population (la premiere) : on mesure
    // ce qu'il coute a cote de ses voisins, pas dans un troisieme milieu.
    const betweenParts = fitnessParts(
      recombine(first.genotype, foreignParent.genotype, state.config, rng),
      state,
      deme,
      state.generation
    );
    sums.between += betweenParts.total;
    sums.betweenIntrinsic += betweenParts.intrinsic;
    pairs += 1;
  }

  if (pairs === 0) return { within: 0, between: 0, totalIndex: 0, intrinsicIndex: 0, pairs: 0 };
  const within = sums.within / pairs;
  const between = sums.between / pairs;
  const withinIntrinsic = sums.withinIntrinsic / pairs;
  const betweenIntrinsic = sums.betweenIntrinsic / pairs;
  const clamp = (value: number): number => Math.max(0, Math.min(1, value));
  return {
    within,
    between,
    totalIndex: within <= 0 ? 0 : clamp(1 - between / within),
    intrinsicIndex: withinIntrinsic <= 0 ? 0 : clamp(1 - betweenIntrinsic / withinIntrinsic),
    pairs,
  };
}
