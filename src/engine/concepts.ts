import { createDefaultFitnessCache, type FitnessCache } from "./fitness-cache";
import { phenotypeOf, recombine } from "./genome";
import { mateWeight, optimumFor } from "./fitness";
import { computeStats } from "./stats";
import { createSimulation, run, stepGeneration, type StepOptions } from "./simulation";
import type { Individual, SimulationState, SoucheConfig } from "./types";
import { createRng, type Rng } from "./rng";

/**
 * Concepts composables : chaque mecanisme biologique est un OPERATEUR qu'on peut
 * lancer seul ou avec d'autres, dans l'ordre choisi.
 *
 * POURQUOI CE DECOUPAGE
 * La demande de depart est « simuler, separement ou ensemble, differents concepts ».
 * Un pas de simulation monolithique ne le permet pas : on ne peut pas montrer la
 * derive sans la selection si les deux sont cables ensemble. Ici chaque concept est
 * une fonction `(etat) -> etat`, et la composition est l'ordre dans lequel on les
 * applique. C'est aussi ce qui rend chaque mecanisme verifiable isolement.
 *
 * Tous les operateurs conservent la taille de chaque sous-population (sauf `selection`
 * qui peut faire disparaitre une sous-population dont personne n'est viable) : une
 * simulation qui change de taille sans le dire rendrait toute comparaison fausse.
 */

export interface ConceptContext {
  config: SoucheConfig;
  rng: Rng;
  cache: FitnessCache;
}

export interface Concept {
  id: string;
  label: string;
  summary: string;
  /** Forme discrete appliquee, en clair : sert aussi de documentation vivante. */
  equation: string;
  apply(state: SimulationState, context: ConceptContext): SimulationState;
}

/** Echantillonne `count` individus d'un groupe, avec remise (tirage pondere). */
function resample(group: Individual[], count: number, weights: number[] | null, rng: Rng): Individual[] {
  const out: Individual[] = [];
  if (group.length === 0) return out;

  if (!weights) {
    for (let index = 0; index < count; index += 1) {
      const picked = group[rng.int(group.length)];
      if (picked) out.push(picked);
    }
    return out;
  }

  const cumulative = new Float64Array(weights.length);
  let total = 0;
  for (let index = 0; index < weights.length; index += 1) {
    total += weights[index] ?? 0;
    cumulative[index] = total;
  }
  if (total <= 0) return out; // personne n'est viable : la sous-population s'eteint

  for (let index = 0; index < count; index += 1) {
    const target = rng.next() * total;
    let low = 0;
    let high = cumulative.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((cumulative[middle] ?? 0) < target) low = middle + 1;
      else high = middle;
    }
    const picked = group[low];
    if (picked) out.push(picked);
  }
  return out;
}

function groupsOf(state: SimulationState): Individual[][] {
  const groups: Individual[][] = Array.from({ length: state.config.demes }, () => []);
  for (const individual of state.individuals) groups[individual.deme]?.push(individual);
  return groups;
}

function replaceIndividuals(state: SimulationState, individuals: Individual[]): SimulationState {
  return { ...state, individuals };
}

/** Selection de viabilite : echantillonnage pondere par w(z) dans chaque deme. */
const selectionConcept: Concept = {
  id: "selection",
  label: "Selection",
  summary:
    "Les individus sont tires proportionnellement a leur viabilite dans le milieu. Un milieu sans individu viable éteint la sous-population.",
  equation: "w(z) = exp(-(z - theta)^2 / (2 omega^2)) ; tirage proportionnel a w",
  apply(state, context) {
    const groups = groupsOf(state);
    const next: Individual[] = [];

    groups.forEach((group, deme) => {
      if (group.length === 0) return;
      const optimum = optimumFor(context.config.optimum, deme);
      const weights = group.map((individual) =>
        context.cache.get(phenotypeOf(individual.genotype, context.config), optimum, context.config.selectionWidth)
      );
      next.push(...resample(group, group.length, weights, context.rng));
    });

    return replaceIndividuals(state, next);
  },
};

/** Derive : echantillonnage uniforme (goulet d'etranglement), aucune preference. */
const driftConcept: Concept = {
  id: "drift",
  label: "Derive",
  summary:
    "Les individus sont tires au hasard, sans preference : les frequences changent par hasard, d'autant plus vite que la sous-population est petite.",
  equation: "Var(p') = p (1 - p) / (2N)",
  apply(state, context) {
    const groups = groupsOf(state);
    const next: Individual[] = [];
    groups.forEach((group) => {
      if (group.length === 0) return;
      next.push(...resample(group, group.length, null, context.rng));
    });
    return replaceIndividuals(state, next);
  },
};

/** Mutation : bascule allele par allele, sans autre mecanisme. */
const mutationConcept: Concept = {
  id: "mutation",
  label: "Mutation",
  summary:
    "Chaque allele bascule avec une probabilite fixee. Seule, la mutation pousse l'heterozygosite vers son maximum.",
  equation: "p' = p (1 - mu) + (1 - p) mu",
  apply(state, context) {
    const individuals = state.individuals.map((individual) => {
      const genotype = individual.genotype.slice();
      for (let index = 0; index < genotype.length; index += 1) {
        if (context.rng.next() < context.config.mutationRate) genotype[index] = 1 - (genotype[index] ?? 0);
      }
      return { ...individual, genotype };
    });
    return replaceIndividuals(state, individuals);
  },
};

/** Migration : remplacement d'une fraction de chaque deme par des copies venues d'ailleurs. */
const migrationConcept: Concept = {
  id: "migration",
  label: "Migration",
  summary:
    "Une fraction de chaque sous-population est remplacee par des individus venus d'une autre : le flux genique efface la structure locale.",
  equation: "p' = (1 - m) p + m p_barre",
  apply(state, context) {
    const { config, rng } = context;
    if (config.migrationRate <= 0 || config.demes < 2) return state;

    const groups = groupsOf(state);
    const next: Individual[] = [];

    groups.forEach((group, deme) => {
      const migrants = Math.round(group.length * config.migrationRate);
      for (let index = 0; index < group.length; index += 1) {
        if (index < migrants) {
          const source = rng.int(config.demes);
          const donorGroup = groups[source === deme ? (deme + 1) % config.demes : source] ?? [];
          const donor = donorGroup[rng.int(Math.max(1, donorGroup.length))];
          if (donor) {
            next.push({ ...donor, genotype: donor.genotype.slice(), deme });
            continue;
          }
        }
        const local = group[index];
        if (local) next.push(local);
      }
    });

    return replaceIndividuals(state, next);
  },
};

/** Reproduction : une generation Wright-Fisher, panmictique, sans selection. */
const reproductionConcept: Concept = {
  id: "reproduction",
  label: "Reproduction",
  summary:
    "Une generation complete : deux parents tires au hasard, un allele de chacun par locus, recombinaison libre puis mutation.",
  equation: "2N alleles tires par generation ; recombinaison libre",
  apply(state, context) {
    const { config, rng } = context;
    const groups = groupsOf(state);
    const next: Individual[] = [];
    let nextId = state.nextId;

    groups.forEach((group, deme) => {
      if (group.length === 0) return;
      for (let slot = 0; slot < config.individualsPerDeme; slot += 1) {
        let parentDeme = deme;
        if (config.migrationRate > 0 && config.demes > 1 && rng.next() < config.migrationRate) {
          parentDeme = rng.int(config.demes);
        }
        const pool = groups[parentDeme] ?? [];
        if (pool.length === 0) continue;
        const mother = pool[rng.int(pool.length)];
        if (!mother) continue;
        let father = pool[rng.int(pool.length)];
        if (config.assortativeMating > 0) {
          for (let attempt = 0; attempt < 20; attempt += 1) {
            const candidate = pool[rng.int(pool.length)];
            if (
              candidate &&
              rng.next() <
                mateWeight(
                  phenotypeOf(mother.genotype, config),
                  phenotypeOf(candidate.genotype, config),
                  config.assortativeMating
                )
            ) {
              father = candidate;
              break;
            }
          }
        }
        if (!father) continue;
        next.push({ id: nextId, genotype: recombine(mother.genotype, father.genotype, config, rng), deme });
        nextId += 1;
      }
    });

    return { ...state, individuals: next, nextId };
  },
};

export const CONCEPTS: Concept[] = [
  selectionConcept,
  driftConcept,
  mutationConcept,
  migrationConcept,
  reproductionConcept,
];

export function conceptById(id: string): Concept | undefined {
  return CONCEPTS.find((concept) => concept.id === id);
}

export interface ConceptRunOptions extends StepOptions {
  /** Identifiants des concepts, dans l'ordre d'application. Vide = generation complete. */
  concepts?: string[];
}

/**
 * Applique un pas de composition a un etat existant.
 *
 * POURQUOI CETTE FONCTION EXISTE
 * `runConcepts` part de zero et enchaine `generations` pas ; l'interface, elle, avance
 * un etat deja affiche. Sans ce pas unitaire, activer un concept dans l'editeur
 * obligerait a relancer toute l'execution, et le bouton « pas a pas » deviendrait un
 * mensonge. Le RNG est celui de l'etat : la suite reste reproductible.
 */
export function stepConcepts(state: SimulationState, options: ConceptRunOptions = {}): SimulationState {
  const ids = options.concepts ?? [];
  if (ids.length === 0) return stepGeneration(state, options);

  const unknown = ids.filter((id) => !conceptById(id));
  if (unknown.length > 0) {
    throw new Error(`Concept inconnu : ${unknown.join(", ")}. Disponibles : ${CONCEPTS.map((c) => c.id).join(", ")}`);
  }

  const context: ConceptContext = {
    config: state.config,
    rng: state.rng,
    cache: options.cache ?? createDefaultFitnessCache(),
  };
  const pipeline = ids.map((id) => conceptById(id)).filter((concept): concept is Concept => Boolean(concept));
  const started = typeof performance !== "undefined" ? performance.now() : 0;

  let next = state;
  for (const concept of pipeline) {
    next = concept.apply(next, context);
    if (next.individuals.length === 0) break;
  }
  next = { ...next, generation: next.generation + 1 };
  next = { ...next, history: [...next.history, computeStats(next)] };
  if (options.observer) {
    const ended = typeof performance !== "undefined" ? performance.now() : 0;
    options.observer.record(ended - started, next);
  }
  return next;
}

/**
 * Lance une execution composee de concepts.
 *
 * `concepts` vide revient au pas complet (`stepGeneration`) : c'est le mode par
 * defaut, et c'est celui que verifient les tests de biologie existants.
 */
export function runConcepts(config: SoucheConfig, options: ConceptRunOptions = {}): SimulationState {
  const ids = options.concepts ?? [];
  // Sans liste explicite, on delegue au pas complet : une seule implementation du
  // Wright-Fisher complet, donc un seul endroit a corriger.
  if (ids.length === 0) return run(config, options);

  const unknown = ids.filter((id) => !conceptById(id));
  if (unknown.length > 0) {
    throw new Error(`Concept inconnu : ${unknown.join(", ")}. Disponibles : ${CONCEPTS.map((c) => c.id).join(", ")}`);
  }

  const rng = createRng(config.seed);
  const context: ConceptContext = { config, rng, cache: options.cache ?? createDefaultFitnessCache() };
  const pipeline = ids.map((id) => conceptById(id)).filter((concept): concept is Concept => Boolean(concept));

  let state = createSimulation(config);
  for (let generation = 0; generation < config.generations; generation += 1) {
    if (state.individuals.length === 0) break;
    const started = typeof performance !== "undefined" ? performance.now() : 0;
    for (const concept of pipeline) {
      state = concept.apply(state, context);
      if (state.individuals.length === 0) break;
    }
    state = { ...state, generation: state.generation + 1 };
    state = { ...state, history: [...state.history, computeStats(state)] };
    if (options.observer) {
      const ended = typeof performance !== "undefined" ? performance.now() : 0;
      options.observer.record(ended - started, state);
    }
  }
  return state;
}
