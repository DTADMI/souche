import { CHART_COLORS, scatterOf, type ChartSpec } from "./charts";
import { LIMITS } from "./limits";
import { createRng, type Rng } from "./rng";

/**
 * Module de jeux et de strategies : avantage dependant de la frequence, marqueur visible,
 * age, matrices de gains.
 *
 * POURQUOI UN SEUL MODULE POUR QUATRE CONCEPTS
 * `rps`, `greenbeard`, `senescence` et `games` ne sont pas quatre simulations : c'est une
 * simulation et quatre reglages. Une matrice de gains, un marqueur facultatif, une duree de
 * vie facultative. Ecrire quatre modules aurait produit quatre copies du meme tirage au
 * sort, et quatre endroits ou corriger un bug.
 *
 * MODELE (une generation par pas)
 *   1. Chaque individu joue `rounds` parties contre des partenaires tires au sort ; les
 *      gains s'additionnent selon la matrice.
 *   2. La valeur reproductrice est `1 + max(0, gain)`, ponderee par la survie a l'age.
 *   3. La generation suivante est tiree avec remise selon cette valeur ; la strategie et
 *      le marqueur sont herites, avec mutation.
 *
 * CE QUE CE MODULE N'EST PAS
 * Il n'y a pas de genetique : une strategie est un etiquette, pas un locus. Un gain n'est
 * pas une energie deposee dans un milieu. Les deux autres modules repondent a ces
 * questions-la ; melanger les trois aurait rendu chaque effet inattribuable.
 */

export interface StrategySpec {
  id: string;
  label: string;
  color: string;
}

export interface GameConfig {
  seed: number;
  population: number;
  /** Parties jouees par generation et par individu. */
  rounds: number;
  strategies: StrategySpec[];
  /** gains[soi][partenaire] */
  payoffs: Record<string, Record<string, number>>;
  /** Probabilite qu'un descendant change de strategie. */
  mutationRate: number;
  /** Marqueur visible herite : active l'altruisme entre porteurs du meme marqueur. */
  tagMutation: number;
  /** Cout paye par l'acteur et benefice recu par un porteur du meme marqueur. */
  altruismCost: number;
  altruismBenefit: number;
  /** Age au-dela duquel la survie decroit ; 0 = pas de senescence. */
  maxAge: number;
  /**
   * Altruisme conditionne a la PARENTE (regle de Hamilton) au lieu du marqueur.
   * Un acteur aide si r x B > C, ou r est la parente mesuree par le pedigree.
   */
  kinship?: boolean;
  /**
   * Strategie qui pratique l'aide. En mode parente, un egoiste n'aide jamais : c'est ce qui
   * rend la selection de parente mesurable (l'allele d'aide doit se repandre, ou non).
   */
  helpingStrategy?: string;
  generations: number;
}

export interface Player {
  id: number;
  strategy: string;
  tag: number;
  age: number;
  /** Identifiants des deux parents dans la generation precedente (pedigree). */
  mother?: number;
  father?: number;
}

export interface GameDay {
  generation: number;
  frequencies: Record<string, number>;
  meanPayoff: number;
  /** Gain moyen par strategie : dit qui gagne MAINTENANT, pas qui a gagne. */
  payoffByStrategy: Record<string, number>;
  meanAge: number;
  alive: number;
}

export interface GameState {
  config: GameConfig;
  rng: Rng;
  generation: number;
  players: Player[];
  nextId: number;
  history: GameDay[];
}

const TAG_COUNT = 4;

export function validateGameConfig(config: GameConfig): string[] {
  const problems: string[] = [];
  const check = (ok: boolean, message: string): void => {
    if (!ok) problems.push(message);
  };
  check(Number.isInteger(config.seed) && config.seed >= 0, "seed : entier positif");
  check(
    Number.isInteger(config.population) && config.population >= 2 && config.population <= LIMITS["population.max"].value,
    `population : entier de 2 a ${LIMITS["population.max"].value}`
  );
  check(Number.isInteger(config.rounds) && config.rounds >= 1 && config.rounds <= 100, "parties par generation : entier de 1 a 100");
  check(config.strategies.length >= 2 && config.strategies.length <= 9, "strategies : de 2 a 9");
  check(
    new Set(config.strategies.map((strategy) => strategy.id)).size === config.strategies.length,
    "strategies : identifiants uniques"
  );
  for (const strategy of config.strategies) {
    const row = config.payoffs[strategy.id];
    check(row !== undefined, `gains manquants pour la strategie ${strategy.id}`);
    if (!row) continue;
    for (const opponent of config.strategies) {
      check(
        typeof row[opponent.id] === "number" && Number.isFinite(row[opponent.id]),
        `gain ${strategy.id} contre ${opponent.id} : nombre attendu`
      );
    }
  }
  check(config.mutationRate >= 0 && config.mutationRate <= 0.5, "mutation de strategie : de 0 a 0.5");
  check(config.tagMutation >= 0 && config.tagMutation <= 0.5, "mutation de marqueur : de 0 a 0.5");
  check(config.altruismCost >= 0, "cout d'altruisme : positif ou nul");
  check(config.altruismBenefit >= 0, "benefice d'altruisme : positif ou nul");
  check(config.maxAge >= 0 && config.maxAge <= 1000, "age maximal : de 0 a 1000 (0 = pas de senescence)");
  check(
    config.helpingStrategy === undefined || config.strategies.some((strategy) => strategy.id === config.helpingStrategy),
    `strategie d'aide : "${config.helpingStrategy ?? ""}" n'existe pas parmi les strategies declarees`
  );
  check(
    Number.isInteger(config.generations) && config.generations >= 1 && config.generations <= LIMITS["generations.max"].value,
    `generations : entier de 1 a ${LIMITS["generations.max"].value}`
  );
  return problems;
}

function buildPlayers(config: GameConfig, rng: Rng, count: number, previous: Player[] = []): Player[] {
  const players: Player[] = [];
  for (let index = 0; index < count; index += 1) {
    const parent = previous[index % Math.max(1, previous.length)];
    const strategy =
      parent && rng.next() >= config.mutationRate
        ? parent.strategy
        : (config.strategies[rng.int(config.strategies.length)]?.id ?? config.strategies[0]!.id);
    const tag = parent && rng.next() >= config.tagMutation ? parent.tag : rng.int(TAG_COUNT);
    players.push({ id: index + 1, strategy, tag, age: parent ? 0 : rng.int(3) });
  }
  return players;
}

export function createGame(config: GameConfig): GameState {
  const problems = validateGameConfig(config);
  if (problems.length > 0) throw new Error(`Configuration de jeu refusee : ${problems.join(" ; ")}`);
  const rng = createRng(config.seed);
  const players = buildPlayers(config, rng, config.population);
  const state: GameState = { config, rng, generation: 0, players, nextId: players.length + 1, history: [] };
  return { ...state, history: [summarize(state)] };
}

function summarize(state: GameState): GameDay {
  const counts = new Map<string, number>();
  for (const player of state.players) counts.set(player.strategy, (counts.get(player.strategy) ?? 0) + 1);
  const frequencies: Record<string, number> = {};
  for (const strategy of state.config.strategies) {
    frequencies[strategy.id] = state.players.length === 0 ? 0 : (counts.get(strategy.id) ?? 0) / state.players.length;
  }
  const meanAge =
    state.players.length === 0 ? 0 : state.players.reduce((sum, player) => sum + player.age, 0) / state.players.length;
  return {
    generation: state.generation,
    frequencies,
    meanPayoff: 0,
    payoffByStrategy: Object.fromEntries(state.config.strategies.map((strategy) => [strategy.id, 0])),
    meanAge,
    alive: state.players.length,
  };
}

/**
 * Parente mesuree par le pedigree, dans la generation courante.
 *
 * Deux individus qui partagent les deux parents sont germains (r = 0,5) ; un seul parent,
 * demi-germains (r = 0,25) ; aucun, non apparentes (r = 0). On ne remonte pas plus loin :
 * les cousins exigeraient de conserver les grands-parents, donc une genealogie bornee, et
 * on declare la limite plutot que de la masquer.
 */
export function relatedness(first: Player, second: Player): number {
  if (first.mother === undefined || second.mother === undefined) return 0;
  const sameMother = first.mother === second.mother;
  const sameFather = first.father !== undefined && first.father === second.father;
  if (sameMother && sameFather) return 0.5;
  if (sameMother || sameFather) return 0.25;
  return 0;
}

/** Chaine de Markov simple : quel gain un individu recoit d'un partenaire. */
function payoffBetween(config: GameConfig, player: Player, partner: Player): number {
  const base = config.payoffs[player.strategy]?.[partner.strategy] ?? 0;
  if (config.altruismCost <= 0) return base;

  // Deux regimes, et la configuration dit lequel : le marqueur (greenbeard) ou la parente
  // (Hamilton). Les melanger rendrait chaque effet inattribuable.
  const helping = config.helpingStrategy;
  const helps = config.kinship
    ? (helping === undefined || player.strategy === helping) &&
      relatedness(player, partner) * config.altruismBenefit > config.altruismCost
    : player.tag === partner.tag;
  return helps ? base - config.altruismCost + config.altruismBenefit : base;
}

export function stepGame(state: GameState): GameState {
  const { config, rng } = state;
  if (state.players.length === 0) return state;

  const scores = new Map<number, number>();
  for (const player of state.players) scores.set(player.id, 0);

  // Parties : appariement aleatoire, sans remise dans une meme manche quand c'est possible.
  const pool = state.players.map((player) => player);
  for (let round = 0; round < config.rounds; round += 1) {
    for (let index = pool.length - 1; index > 0; index -= 1) {
      const other = rng.int(index + 1);
      const value = pool[index];
      const swap = pool[other];
      if (value && swap) {
        pool[index] = swap;
        pool[other] = value;
      }
    }
    for (let index = 0; index + 1 < pool.length; index += 2) {
      const first = pool[index]!;
      const second = pool[index + 1]!;
      scores.set(first.id, (scores.get(first.id) ?? 0) + payoffBetween(config, first, second));
      scores.set(second.id, (scores.get(second.id) ?? 0) + payoffBetween(config, second, first));
    }
  }

  // Survie : l'age tue, et le gain ne rachete pas l'age.
  const survivors = state.players.filter((player) => {
    if (config.maxAge <= 0) return true;
    const survival = Math.max(0, 1 - player.age / config.maxAge);
    return rng.next() < survival;
  });

  const meanPayoff =
    state.players.length === 0
      ? 0
      : [...scores.values()].reduce((sum, value) => sum + value, 0) / state.players.length;

  const weights = survivors.map((player) => 1 + Math.max(0, scores.get(player.id) ?? 0));
  const total = weights.reduce((sum, value) => sum + value, 0);

  // Nouvelle generation, taille constante : c'est un modele de fitness, pas d'ecologie.
  const next: Player[] = [];
  for (let index = 0; index < config.population && survivors.length > 0; index += 1) {
    let ticket = rng.next() * (total > 0 ? total : survivors.length);
    let chosen = survivors[survivors.length - 1]!;
    for (let cursor = 0; cursor < survivors.length; cursor += 1) {
      ticket -= total > 0 ? weights[cursor]! : 1;
      if (ticket <= 0) {
        chosen = survivors[cursor]!;
        break;
      }
    }
    const strategy =
      rng.next() < config.mutationRate
        ? (config.strategies[rng.int(config.strategies.length)]?.id ?? chosen.strategy)
        : chosen.strategy;
    const tag = rng.next() < config.tagMutation ? rng.int(TAG_COUNT) : chosen.tag;
    // Second parent : c'est lui qui cree des germains, donc une parente mesurable. Sans
    // pedigree, la reproduction reste asexuee au sens du genotype (un seul modele de strategie).
    const child: Player = { id: index + 1, strategy, tag, age: 0, mother: chosen.id };
    if (config.kinship && survivors.length > 1) {
      child.father = survivors[rng.int(survivors.length)]!.id;
    }
    next.push(child);
  }

  const nextState: GameState = {
    ...state,
    generation: state.generation + 1,
    players: next,
    nextId: next.length + 1,
  };
  const payoffByStrategy: Record<string, number> = {};
  for (const strategy of config.strategies) {
    const own = state.players.filter((player) => player.strategy === strategy.id);
    payoffByStrategy[strategy.id] =
      own.length === 0 ? 0 : own.reduce((sum, player) => sum + (scores.get(player.id) ?? 0), 0) / own.length;
  }

  const summary = summarize(nextState);
  return { ...state, ...nextState, history: [...state.history, { ...summary, meanPayoff, payoffByStrategy }] };
}

export function runGame(config: GameConfig): GameState {
  let state = createGame(config);
  for (let generation = 0; generation < config.generations; generation += 1) {
    if (state.players.length === 0) break;
    state = stepGame(state);
  }
  return state;
}

/** Trois graphiques : les frequences (qui gagne, et a quelle frequence), le gain, l'age. */
export function gameCharts(state: GameState): ChartSpec[] {
  const specs: ChartSpec[] = [];
  const history = state.history;

  specs.push({
    id: "strategy-frequencies",
    kind: "line",
    title: "Frequences des strategies",
    xLabel: "generation",
    yLabel: "frequence",
    series: state.config.strategies.map((strategy) => ({
      label: strategy.label,
      color: strategy.color,
      points: history.map((day) => ({ x: day.generation, y: day.frequencies[strategy.id] ?? 0 })),
    })),
    note: "Une frequence qui oscille sans se fixer est un avantage dependant de la frequence : rare est payant.",
  });

  specs.push({
    id: "strategy-payoff",
    kind: "line",
    title: "Gain moyen par generation",
    xLabel: "generation",
    yLabel: "gain",
    series: [
      {
        label: "gain moyen",
        color: CHART_COLORS.expected,
        points: history.map((day) => ({ x: day.generation, y: day.meanPayoff })),
      },
    ],
    note: "Le gain moyen peut monter alors que la population perd : la matrice decide qui gagne, pas ce qui est bien.",
  });

  if (state.config.maxAge > 0) {
    specs.push({
      id: "strategy-age",
      kind: "bars",
      title: "Age moyen des survivants",
      xLabel: "age",
      yLabel: "individus",
      series: [
        {
          label: "individus",
          color: CHART_COLORS.variance,
          points: histogram(state.players.map((player) => player.age), 10),
        },
      ],
      note: `Senescence : la survie decroit jusqu'a ${state.config.maxAge} pas. L'age est un etat, pas un choix.`,
    });
  } else if (state.config.altruismCost > 0) {
    specs.push(
      scatterOf(
        "strategy-tags",
        "Marqueurs et strategies",
        "marqueur",
        "strategie",
        state.players.map((player) => ({
          x: player.tag,
          y: state.config.strategies.findIndex((strategy) => strategy.id === player.strategy),
        })),
        CHART_COLORS.observed,
        "Un marqueur partage declenche l'aide : c'est le greenbeard, et rien d'autre."
      )
    );
  } else {
    specs.push({
      id: "strategy-earnings",
      kind: "bars",
      title: "Gain moyen par strategie",
      xLabel: "strategie",
      yLabel: "gain",
      series: [
        {
          label: "gain",
          color: CHART_COLORS.phenotype,
          points: state.config.strategies.map((strategy, index) => ({
            x: index,
            y: state.history[state.history.length - 1]?.payoffByStrategy[strategy.id] ?? 0,
          })),
        },
      ],
      note: "Le gain par strategie change avec la frequence : c'est le mecanisme, pas une force fixe.",
    });
  }

  return specs;
}

function histogram(values: number[], bins: number): Array<{ x: number; y: number }> {
  if (values.length === 0) return [];
  const max = Math.max(...values, 1);
  const width = Math.max(1, Math.ceil((max + 1) / bins));
  const counts = new Array<number>(bins).fill(0);
  for (const value of values) {
    const index = Math.min(bins - 1, Math.floor(value / width));
    counts[index] = (counts[index] ?? 0) + 1;
  }
  return counts.map((count, index) => ({ x: index * width, y: count }));
}

/**
 * Quatre scenarios : chacun isole un mecanisme du corpus.
 * Pierre-papier-ciseaux, greenbeard, senescence, et un jeu a strategie dominante.
 */
export const GAME_PRESETS: Array<{ id: string; label: string; description: string; config: GameConfig }> = [
  {
    id: "rps",
    label: "Pierre-papier-ciseaux",
    description:
      "Chaque strategie bat l'une et perd contre l'autre : aucun gagnant, des cycles. Mesure sur cinq graines et 400 generations : a +-1 la selection balaie et un type se fixe, a +-0,02 la derive fixe au hasard ; entre les deux, le cycle tient. La force des gains est donc un reglage, pas un detail.",
    config: {
      seed: 11,
      population: 300,
      rounds: 6,
      strategies: [
        { id: "pierre", label: "pierre", color: "#2563eb" },
        { id: "feuille", label: "feuille", color: "#047857" },
        { id: "ciseaux", label: "ciseaux", color: "#c2410c" },
      ],
      // +-0,3 : la fenetre mesuree ou le cycle tient (ni balayage, ni derive).
      payoffs: {
        pierre: { pierre: 0, feuille: -0.3, ciseaux: 0.3 },
        feuille: { pierre: 0.3, feuille: 0, ciseaux: -0.3 },
        ciseaux: { pierre: -0.3, feuille: 0.3, ciseaux: 0 },
      },
      mutationRate: 0.01,
      tagMutation: 0,
      altruismCost: 0,
      altruismBenefit: 0,
      maxAge: 0,
      generations: 200,
    },
  },
  {
    id: "greenbeard",
    label: "Barbe verte (greenbeard)",
    description:
      "Un marqueur visible et herite : les porteurs du meme marqueur s'entraident. L'aide va au signe, pas a la parente.",
    config: {
      seed: 21,
      population: 300,
      rounds: 6,
      strategies: [
        { id: "altruiste", label: "porteur du signe", color: "#047857" },
        { id: "egoiste", label: "sans le signe", color: "#be123c" },
      ],
      payoffs: {
        altruiste: { altruiste: 1, egoiste: 0 },
        egoiste: { altruiste: 0, egoiste: 1 },
      },
      mutationRate: 0.002,
      tagMutation: 0.01,
      altruismCost: 0.5,
      altruismBenefit: 1.5,
      maxAge: 0,
      generations: 200,
    },
  },
  {
    id: "hamilton",
    label: "Selection de parente (Hamilton)",
    description:
      "Les altruistes aident leurs germains (r = 0,5) quand le benefice depasse le cout, et jamais les non-apparentes. Mesure : dans une population brassee, la parente moyenne entre deux partenaires tires au sort est de 0,0016 et 0,6 % des paires sont apparentees - l'altruisme fluctue alors sans direction (0,10 a 0,68 selon la graine). La selection de parente exige de la structure, pas seulement une regle.",
    config: {
      seed: 51,
      population: 300,
      rounds: 6,
      strategies: [
        { id: "altruiste", label: "aide ses germains", color: "#047857" },
        { id: "egoiste", label: "n'aide personne", color: "#be123c" },
      ],
      payoffs: {
        altruiste: { altruiste: 1, egoiste: 1 },
        egoiste: { altruiste: 1, egoiste: 1 },
      },
      mutationRate: 0.005,
      tagMutation: 0,
      altruismCost: 1,
      altruismBenefit: 3,
      maxAge: 0,
      generations: 200,
      kinship: true,
      helpingStrategy: "altruiste",
    },
  },
  {
    id: "senescence",
    label: "Senescence",
    description:
      "La survie decroit avec l'age. Un individu peut gagner beaucoup tot et disparaitre quand meme : le succes n'achete pas le temps.",
    config: {
      seed: 31,
      population: 300,
      rounds: 4,
      strategies: [
        { id: "tot", label: "gagne tot", color: "#2563eb" },
        { id: "tard", label: "gagne tard", color: "#7c3aed" },
      ],
      payoffs: {
        tot: { tot: 1, tard: 2 },
        tard: { tot: 0.5, tard: 1 },
      },
      mutationRate: 0.01,
      tagMutation: 0,
      altruismCost: 0,
      altruismBenefit: 0,
      maxAge: 12,
      generations: 200,
    },
  },
  {
    id: "dominance",
    label: "Strategie dominante",
    description:
      "Une strategie bat toutes les autres quelle que soit leur frequence : elle se fixe. C'est le temoin des trois autres scenarios.",
    config: {
      seed: 41,
      population: 300,
      rounds: 6,
      strategies: [
        { id: "ferme", label: "cooperer", color: "#047857" },
        { id: "ouvert", label: "toujours trahir", color: "#be123c" },
      ],
      payoffs: {
        ferme: { ferme: 2, ouvert: -1 },
        ouvert: { ferme: 3, ouvert: 0 },
      },
      mutationRate: 0.001,
      tagMutation: 0,
      altruismCost: 0,
      altruismBenefit: 0,
      maxAge: 0,
      generations: 200,
    },
  },
];
