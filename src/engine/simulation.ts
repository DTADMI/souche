import { createDefaultFitnessCache, type FitnessCache } from "./fitness-cache";
import { digest, type Observer } from "./observer";
import { phenotypeOf, randomGenotype, recombine } from "./genome";
import { mateWeight, optimumFor } from "./fitness";
import { createRng, type Rng } from "./rng";
import { computeStats } from "./stats";
import type { Individual, SimulationState, SoucheConfig } from "./types";

/**
 * Le pas de simulation : selection, migration, appariement, recombinaison, mutation.
 *
 * MODELE DE REPRODUCTION (Wright-Fisher diploide)
 * Une generation remplace entierement la precedente : chaque place de la
 * sous-population tire deux parents, et un enfant herite d'un allele de chacun par
 * locus. La selection est une selection de VIABILITE exprimee comme un poids
 * d'echantillonnage, ce qui est mathematiquement equivalent a une elimination
 * differentielle et beaucoup plus simple a verifier.
 *
 * Ce que ce pas ne fait pas, et qui est declare : pas de structure d'age, pas de
 * dominance, pas d'epistasis, pas de liaison entre locus (recombinaison libre).
 */

function cumulative(weights: number[]): Float64Array {
  const result = new Float64Array(weights.length);
  let total = 0;
  for (let index = 0; index < weights.length; index += 1) {
    total += weights[index] ?? 0;
    result[index] = total;
  }
  return result;
}

/**
 * Tirage pondere en O(log n).
 *
 * POIDS TOTAL NUL = AUCUN PARENT VIABLE
 * Une premiere version retombait alors sur un tirage uniforme : les individus
 * "impossibles" se reproduisaient quand meme, et une population condamnee ne
 * s'eteignait jamais. C'est faux, et cela masquait le message le plus utile d'une
 * simulation de selection. On renvoie donc -1, et l'appelant n'a pas d'enfant.
 */
function sampleIndex(cumulativeWeights: Float64Array, rng: Rng): number {
  const length = cumulativeWeights.length;
  if (length === 0) return -1;
  const total = cumulativeWeights[length - 1] ?? 0;
  if (total <= 0) return -1;

  const target = rng.next() * total;
  let low = 0;
  let high = length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((cumulativeWeights[middle] ?? 0) < target) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function createSimulation(config: SoucheConfig): SimulationState {
  const rng = createRng(config.seed);
  const individuals: Individual[] = [];
  let nextId = 1;

  for (let deme = 0; deme < config.demes; deme += 1) {
    for (let slot = 0; slot < config.individualsPerDeme; slot += 1) {
      individuals.push({
        id: nextId,
        genotype: randomGenotype(config.loci, 0.5, rng),
        deme,
      });
      nextId += 1;
    }
  }

  const state: SimulationState = { config, rng, generation: 0, individuals, nextId, history: [] };
  return { ...state, history: [computeStats(state)] };
}

export interface StepOptions {
  /** Cache de fitness partage entre generations (efficacite mesuree, pas supposee). */
  cache?: FitnessCache;
  /** Observateur appele a la fin du pas (durees, extinction, empreinte). */
  observer?: Observer;
}

/** Une generation. Les sous-populations eteintes ne sont pas repeuplees. */
export function stepGeneration(state: SimulationState, options: StepOptions = {}): SimulationState {
  const started = typeof performance !== "undefined" ? performance.now() : 0;
  const cache = options.cache ?? createDefaultFitnessCache();
  const { config, rng } = state;

  const groups: Individual[][] = Array.from({ length: config.demes }, () => []);
  for (const individual of state.individuals) {
    groups[individual.deme]?.push(individual);
  }

  const phenotypes = groups.map((group) => group.map((individual) => phenotypeOf(individual.genotype, config)));
  const weights = groups.map((group, deme) =>
    group.map((_, slot) =>
      cache.get(
        phenotypes[deme]?.[slot] ?? 0,
        optimumFor(config.optimum, deme),
        config.selectionWidth
      )
    )
  );
  const cumulativeWeights = weights.map((list) => cumulative(list));

  const next: Individual[] = [];
  let nextId = state.nextId;

  for (let deme = 0; deme < config.demes; deme += 1) {
    const group = groups[deme] ?? [];
    if (group.length === 0) continue; // extinction locale declaree dans l'etat

    for (let slot = 0; slot < config.individualsPerDeme; slot += 1) {
      // Migration en ilot : parfoism, le parent vient d'une AUTRE sous-population.
      let parentDeme = deme;
      if (config.migrationRate > 0 && config.demes > 1 && rng.next() < config.migrationRate) {
        parentDeme = rng.int(config.demes);
        if (parentDeme === deme) parentDeme = (deme + 1 + rng.int(config.demes - 1)) % config.demes;
      }

      const pool = groups[parentDeme] ?? [];
      const cum = cumulativeWeights[parentDeme];
      if (!cum || pool.length === 0) continue;

      const motherIndex = sampleIndex(cum, rng);
      if (motherIndex < 0) continue; // aucun parent viable : pas de descendant
      const mother = pool[motherIndex];
      if (!mother) continue;
      const motherPhenotype = phenotypes[parentDeme]?.[motherIndex] ?? 0;

      // Homogamie : on tire le second parent, et on rejette un partenaire trop
      // eloigne. Rejet borne a 20 essais, sinon on garde le dernier tirage : une
      // boucle sans borne sur une population qui refuse tout ne rendrait pas la main.
      let fatherIndex = sampleIndex(cum, rng);
      if (fatherIndex < 0) continue;
      if (config.assortativeMating > 0) {
        for (let attempt = 0; attempt < 20; attempt += 1) {
          const candidate = sampleIndex(cum, rng);
          if (candidate < 0) continue;
          const candidatePhenotype = phenotypes[parentDeme]?.[candidate] ?? 0;
          if (rng.next() < mateWeight(motherPhenotype, candidatePhenotype, config.assortativeMating)) {
            fatherIndex = candidate;
            break;
          }
        }
      }
      const father = pool[fatherIndex];
      if (!father) continue;

      next.push({
        id: nextId,
        genotype: recombine(mother.genotype, father.genotype, config, rng),
        // L'enfant occupe la place de la sous-population qui l'a produit : les
        // genes du migrant circulent, mais la structure spatiale tient.
        deme,
      });
      nextId += 1;
    }
  }

  const nextState: SimulationState = {
    config,
    rng,
    generation: state.generation + 1,
    individuals: next,
    nextId,
    history: state.history,
  };
  const stats = computeStats(nextState);
  const withHistory: SimulationState = { ...nextState, history: [...state.history, stats] };
  if (options.observer) {
    const ended = typeof performance !== "undefined" ? performance.now() : 0;
    options.observer.record(ended - started, withHistory);
  }
  return withHistory;
}

/** Execute la duree demandee et s'arrete net a l'extinction. */
export function run(config: SoucheConfig, options: StepOptions = {}): SimulationState {
  // Un seul cache pour toute la duree : recree a chaque generation, il ne servirait
  // a rien tout en donnant l'illusion d'une optimisation.
  const stepOptions: StepOptions = { cache: options.cache ?? createDefaultFitnessCache() };
  if (options.observer) stepOptions.observer = options.observer;

  let state = createSimulation(config);
  for (let generation = 0; generation < config.generations; generation += 1) {
    if (state.individuals.length === 0) break;
    state = stepGeneration(state, stepOptions);
  }
  return state;
}

/** Empreinte de l'etat : sert a prouver la reproductibilite entre deux executions. */
export function stateDigest(state: SimulationState): string {
  return digest(state);
}
