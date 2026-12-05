import { createDefaultFitnessCache, type FitnessCache } from "./fitness-cache";
import { digest, type Observer } from "./observer";
import { phenotypeOf, randomGenotype, recombine } from "./genome";
import { epistasisWeight, mateWeight, optimumAt } from "./fitness";
import { createRng, type Rng } from "./rng";
import { computeStats } from "./stats";
import { validateConfig } from "./validate";
import type { Individual, SimulationState, SoucheConfig } from "./types";
import { assertFeaturesWired, resolveEngineFeatures, type EngineFeatures } from "./feature-gate";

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

/**
 * Point d'entree de toute execution.
 *
 * POURQUOI IL VALIDE ICI
 * La validation n'existait qu'a la lecture d'un fichier : une configuration construite dans
 * le code (editeur, test, script) partait donc sans controle, et une borne depassee
 * produisait une simulation absurde au lieu d'un refus. Un seul chemin d'entree, un seul
 * controle, et le refus nomme la borne fautive.
 */
export function createSimulation(config: SoucheConfig): SimulationState {
  const problems = validateConfig(config);
  if (problems.problems.length > 0) {
    throw new Error(`Configuration refusee : ${problems.problems.join(" ; ")}`);
  }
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
  /** Briques experimentales, tous drapeaux fermes par defaut (ADR-001). */
  features?: Partial<EngineFeatures>;
  /** Observateur appele a la fin du pas (durees, extinction, empreinte). */
  observer?: Observer;
}

/** Une generation. Les sous-populations eteintes ne sont pas repeuplees. */
/**
 * Sous-population d'ou vient un parent migrant.
 *
 * Deux modeles, et le choix est declare par la configuration :
 *   - sans `space`, tirage uniforme parmi les autres (modele en ilot) ;
 *   - avec `space`, tirage pondere par exp(-distance / falloff), la distance etant celle de
 *     la grille, et aucune traversee de la colonne-barriere.
 *
 * POURQUOI UNE GRILLE ET PAS DES COORDONNEES PAR INDIVIDU
 * Les sous-populations sont deja l'unite de reproduction et de statistiques. Leur donner
 * une position sur une grille suffit a produire l'isolement par la distance et une
 * barriere, sans ajouter deux nombres par individu ni changer le format des fichiers de
 * configuration.
 */
export function pickMigratingDeme(config: SoucheConfig, from: number, rng: Rng): number {
  const space = config.space;
  if (!space || config.demes <= 1) {
    const other = rng.int(Math.max(1, config.demes - 1));
    return (from + 1 + (other % Math.max(1, config.demes - 1))) % config.demes;
  }

  const columns = Math.max(1, Math.min(space.columns, config.demes));
  const position = (deme: number): { x: number; y: number } => ({ x: deme % columns, y: Math.floor(deme / columns) });
  const origin = position(from);

  const weights: number[] = [];
  for (let deme = 0; deme < config.demes; deme += 1) {
    if (deme === from) {
      weights.push(0);
      continue;
    }
    const target = position(deme);
    // La barriere separe les colonnes : franchir la frontiere n'est pas possible, donc le
    // poids est nul, pas seulement faible.
    if (space.barrierColumn !== undefined) {
      const low = Math.min(origin.x, target.x);
      const high = Math.max(origin.x, target.x);
      if (low < space.barrierColumn && high >= space.barrierColumn) {
        weights.push(0);
        continue;
      }
    }
    const distance = Math.hypot(target.x - origin.x, target.y - origin.y);
    weights.push(Math.exp(-distance / Math.max(0.01, space.falloff)));
  }

  const total = weights.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return (from + 1) % config.demes;
  let ticket = rng.next() * total;
  for (let deme = 0; deme < weights.length; deme += 1) {
    ticket -= weights[deme] ?? 0;
    if (ticket <= 0) return deme;
  }
  return from;
}

/** Part de loci differents entre deux genotypes : une distance de Hamming normalisee. */
function genotypeDistance(a: Uint8Array, b: Uint8Array): number {
  const length = Math.min(a.length, b.length);
  if (length === 0) return 0;
  let different = 0;
  for (let index = 0; index < length; index += 1) if (a[index] !== b[index]) different += 1;
  return different / length;
}

export function stepGeneration(state: SimulationState, options: StepOptions = {}): SimulationState {
  const started = typeof performance !== "undefined" ? performance.now() : 0;
  // Porte des briques : un drapeau ouvert sans branchement echoue ici, avant tout calcul.
  const features = resolveEngineFeatures(options.features);
  assertFeaturesWired(features);
  const cache = options.cache ?? createDefaultFitnessCache();
  const { config, rng } = state;

  const groups: Individual[][] = Array.from({ length: config.demes }, () => []);
  for (const individual of state.individuals) {
    groups[individual.deme]?.push(individual);
  }

  const phenotypes = groups.map((group) => group.map((individual) => phenotypeOf(individual.genotype, config)));
  const optimumNow = Array.from({ length: config.demes }, (_, deme) => optimumAt(config, deme, state.generation));
  // L'epistasie depend du GENOTYPE, pas du phenotype : elle ne peut pas passer par le cache
  // (qui est cle par phenotype, optimum, largeur) et s'applique donc apres la lecture.
  const weights = groups.map((group, deme) =>
    group.map((individual, slot) =>
      cache.get(phenotypes[deme]?.[slot] ?? 0, optimumNow[deme] ?? 0, config.selectionWidth) *
      epistasisWeight(individual.genotype, config.epistasis)
    )
  );
  const cumulativeWeights = weights.map((list) => cumulative(list));

  /**
   * BRIQUE ENERGIE (ADR-001) : capacite de charge RELATIVE d'un deme.
   *
   * Pourquoi relative et pas absolue : une capacite absolue a produit deux echecs mesures.
   * Avec `selectionWidth * 2` comme tolerance, l'extinction tombait en un pas (200 -> 0) ;
   * avec un plancher fixe, tous les demes tombaient au plancher (200 -> 50), ce qui n'est pas
   * une contrainte energetique mais une reduction de population constante. Ici, le deme le
   * plus proche de son optimum remplit sa niche et le plus eloigne en garde le quart : un
   * gradient, pas un couperet, et jamais zero.
   */
  const demeDistances = groups.map((_, deme) => {
    const phenotypesNow = phenotypes[deme] ?? [];
    if (phenotypesNow.length === 0) return 0;
    const optimum = optimumNow[deme] ?? 0;
    return phenotypesNow.reduce((sum, value) => sum + Math.abs(value - optimum), 0) / phenotypesNow.length;
  });
  // Reference : le deme le MIEUX adapte. Un deme deux fois plus loin de son optimum dispose de
  // la moitie de la niche ; un deme aussi bien adapte que le meilleur ne perd rien. Avec des
  // demes equivalents, la brique est neutre, ce qui est le comportement correct.
  /**
   * BRIQUE BIOMES (ADR-001, etape 3). La ressource n'est pas repartie uniformement : le centre
   * de l'espace est riche, les bords pauvres, et `gradient` dit la pente. Sans configuration,
   * la qualite vaut 1 partout et rien ne change.
   *
   * La qualite s'obtient depuis la POSITION, pas depuis l'adequation : un deme bien adapte sur
   * un bord pauvre reste pauvre. Confondre les deux reviendrait a donner double recompense au
   * mieux adapte, ce qui est deja le role de la selection.
   */
  const biomeQuality = groups.map((_, deme) => {
    const biomes = config.biomes;
    if (!biomes || biomes.gradient <= 0) return 1;
    const columns = config.space?.columns && config.space.columns > 0 ? config.space.columns : config.demes;
    const column = columns > 0 ? deme % columns : 0;
    const center = (columns - 1) / 2;
    const maxDistance = Math.max(center, 1e-9);
    const distance = Math.abs(column - center) / maxDistance;
    const floor = biomes.floor ?? 0.25;
    return Math.min(1, Math.max(floor, 1 - biomes.gradient * distance));
  });

  const bestDistance = Math.min(...demeDistances, Number.POSITIVE_INFINITY);
  const referenceDistance = Number.isFinite(bestDistance) ? bestDistance : 0;

  const next: Individual[] = [];
  let nextId = state.nextId;

  for (let deme = 0; deme < config.demes; deme += 1) {
    const group = groups[deme] ?? [];
    if (group.length === 0) continue; // extinction locale declaree dans l'etat

    /**
     * BRIQUE ENERGIE (ADR-001, etape 2). Un deme mal adapte a son optimum ne peut pas
     * remplir sa niche : la nourriture disponible depend de l'adequation, donc le nombre de
     * descendants par generation en depend aussi. Sans cette brique, un deme perdant produit
     * autant de jeunes qu'un deme gagnant, et la selection n'a d'effet que sur les alleles.
     *
     * Drapeau ferme : `slots` vaut exactement `config.individualsPerDeme`, donc rien ne change.
     */
    let slots = config.individualsPerDeme;
    if (features.biomes) {
      // Le biome ne decide pas de la survie : il decide de la place disponible.
      slots = Math.max(1, Math.round(slots * (biomeQuality[deme] ?? 1)));
    }
    if (features.energy) {
      const distance = demeDistances[deme] ?? 0;
      const ratio = (referenceDistance + 1e-9) / (distance + 1e-9);
      const capacity = Math.min(1, Math.max(0.25, ratio));
      slots = Math.round(config.individualsPerDeme * capacity);
    }

    for (let slot = 0; slot < slots; slot += 1) {
      // Migration en ilot : parfoism, le parent vient d'une AUTRE sous-population.
      let parentDeme = deme;
      if (config.migrationRate > 0 && config.demes > 1 && rng.next() < config.migrationRate) {
        parentDeme = pickMigratingDeme(config, deme, rng);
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
      /**
       * BRIQUE INTERACTIONS (ADR-001, etape 3 fin) : evitement de la consanguinite.
       *
       * Sans elle, un individu peut s'accoupler avec un proche, et rien ne le penalise : la
       * depression de consanguinite est un fait biologique mesure chez presque tous les
       * organismes sexues, et un modele qui l'ignore ne peut pas faire apparaitre de structure
       * sociale. Le critere retenu est simple et verifiable : on prefere un partenaire dont le
       * genotype differe, avec `kinAvoidance` essais bornes (jamais une boucle sans fin sur une
       * population qui refuse tout).
       */
      if (features.interactions) {
        const current = pool[fatherIndex];
        const distance = current ? genotypeDistance(mother.genotype, current.genotype) : 1;
        if (distance < 0.5) {
          for (let attempt = 0; attempt < 8; attempt += 1) {
            const candidate = sampleIndex(cum, rng);
            if (candidate < 0) continue;
            const other = pool[candidate];
            if (other && genotypeDistance(mother.genotype, other.genotype) >= distance) {
              fatherIndex = candidate;
              break;
            }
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
