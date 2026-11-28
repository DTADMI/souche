import { createDefaultFitnessCache, type FitnessCache } from "./fitness-cache";
import { viabilityWeight, optimumAt } from "./fitness";
import { phenotypeOf } from "./genome";
import { mutateInPlace } from "./genome";
import { type Rng } from "./rng";
import { createSimulation } from "./simulation";
import { computeStats } from "./stats";
import type { Individual, SimulationState, SoucheConfig } from "./types";

/**
 * Processus de Moran : une naissance et une mort par evenement, N evenements par generation.
 *
 * POURQUOI CE MODELE EXISTE
 * Le moteur principal est un Wright-Fisher (toute la generation est remplacee d'un coup). Le
 * processus de Moran est l'autre processus classique de la genetique des populations : a chaque
 * pas, UN individu meurt et UN individu se reproduit. Les deux donnent la meme direction sous
 * selection, mais pas la meme force de derive, et c'est justement ce que V-03 doit mesurer.
 *
 *   Wright-Fisher : Var(dp) = p(1-p) / N        par generation
 *   Moran         : Var(dp) = 2 p(1-p) / N      par generation (N evenements)
 *   donc Ne(Moran) = N/2 : la derive est deux fois plus forte par generation.
 *
 * CE QUE CE MODULE NE FAIT PAS
 * Pas de recombinaison : un evenement Moran copie UN parent (reproduction asexuee locale). Un
 * Moran diploide avec recombinaison demanderait deux parents par naissance, ce qui n'est plus
 * le meme processus.
 */
export interface MoranOptions {
  cache?: FitnessCache;
}

function weightsOf(state: SimulationState, cache: FitnessCache): number[] {
  const { config } = state;
  return state.individuals.map((individual) =>
    cache.get(
      phenotypeOf(individual.genotype, config),
      optimumAt(config, individual.deme, state.generation),
      config.selectionWidth
    )
  );
}

/** Une generation Moran : `individuals.length` evenements naissance-mort. */
export function stepGenerationMoran(state: SimulationState, options: MoranOptions = {}): SimulationState {
  const { config } = state;
  const cache = options.cache ?? createDefaultFitnessCache();
  // Le generateur de l'etat est mutable et avance : recreer un generateur a partir d'un tirage
  // flottant donnait une graine invalide, donc une population qui ne derivait pas du tout
  // (mesure : variance nulle). Un seul generateur par etat, comme dans le moteur principal.
  const rng = state.rng;
  const individuals = state.individuals.map((individual) => ({ ...individual, genotype: individual.genotype.slice() }));
  if (individuals.length < 2) {
    // L'extinction s'ecrit dans l'histoire : un etat qui avance sans statistique donnerait un
    // graphique fige et une variance nulle (defaut mesure au premier jet).
    const next = { ...state, generation: state.generation + 1, individuals };
    return { ...next, history: [...state.history, computeStats(next)] };
  }

  let nextId = state.nextId;
  for (let event = 0; event < individuals.length; event += 1) {
    const weights = weightsOf({ ...state, individuals }, cache);
    const total = weights.reduce((sum, value) => sum + value, 0);
    // Mort : uniforme, independante de la valeur selective.
    const dead = rng.int(individuals.length);
    // Naissance : proportionnelle a la valeur selective.
    let ticket = rng.next() * (total > 0 ? total : individuals.length);
    let parent = individuals.length - 1;
    for (let index = 0; index < individuals.length; index += 1) {
      ticket -= total > 0 ? (weights[index] ?? 0) : 1;
      if (ticket <= 0) {
        parent = index;
        break;
      }
    }
    if (parent === dead) continue;
    const genotype = individuals[parent]!.genotype.slice();
    mutateInPlace(genotype, config.mutationRate, rng);
    individuals[dead] = { id: nextId, genotype, deme: individuals[dead]!.deme };
    nextId += 1;
  }

  const next = { ...state, generation: state.generation + 1, individuals, nextId };
  return { ...next, history: [...state.history, computeStats(next)] };
}

export function runMoran(config: SoucheConfig, generations: number, options: MoranOptions = {}): SimulationState {
  // Le tirage de l'etat passe par le meme point d'entree que le moteur principal : une
  // configuration invalide est refusee ici aussi, pas seulement dans run().
  const cache = options.cache ?? createDefaultFitnessCache();
  let state = createSimulation(config);
  for (let generation = 0; generation < generations; generation += 1) {
    if (state.individuals.length < 2) break;
    state = stepGenerationMoran(state, { cache });
  }
  return state;
}

export type { Individual, SoucheConfig, Rng };
