import { CHART_COLORS, scatterOf, type ChartSpec } from "./charts";
import { LIMITS } from "./limits";
import { createRng, type Rng } from "./rng";

/**
 * Module de recherche de nourriture : energie, couts, capacite de charge emergente.
 *
 * POURQUOI UN MODULE SEPARE, ET PAS UN CONCEPT DE PLUS DANS LE MOTEUR DE GENETIQUE
 * Le moteur de genetique suppose une taille de population FIXE par sous-population :
 * c'est ce qui rend la selection et la derive attribuables. Ici la population varie,
 * parce que la question est differente : « combien de creatures cet environnement
 * peut-il nourrir, et lesquelles ? ». Deux questions, deux modules, et un format de
 * graphiques commun.
 *
 * MODELE (discret, un jour par pas)
 *   cout(speed, size) = moveCost * speed^2 * size      deplacement, croissance
 *   trouve(sense, F)  = F / (F + halfSaturation)       rendements decroissants
 *   mort si trouve = 0                    elle n'a rien mange ce jour
 *   energie'          = initialEnergy + trouve * foodEnergy - cout
 *   mort si energie' <= 0 ; reproduction si trouve >= 2 et energie' > 0.
 * Les traits (vitesse, taille, perception) sont **quantitatifs** : herites avec une
 * mutation gaussienne, pas locus par locus. C'est le choix du corpus d'inspiration, et
 * il est declare : ce module ne fait pas de genetique des populations.
 *
 * POURQUOI L'ENERGIE EST UN BUDGET DU JOUR, ET PAS UNE CAGNOUTE
 * Deux versions ont echoue avant celle-ci, et la mesure dit pourquoi. (1) Energie qui
 * s'accumule sans plafond : 1977 creatures pour 40 nourritures, parce qu'une creature
 * gardait des jours de reserve. (2) Plafond proportionnel a la taille : 1845, parce
 * qu'une reserve de 18 unites survit encore soixante jours sans manger. Le modele suivi
 * est celui du corpus : une creature qui ne trouve rien ce jour-la meurt. L'energie
 * devient donc un budget quotidien, et la population se cale sur la nourriture.
 *
 * POURQUOI UN COUT QUADRATIQUE EN VITESSE
 * Doubler la vitesse divise le temps de trajet par deux et double l'energie depensee
 * (le corpus le formule ainsi). Un cout lineaire rendrait la vitesse toujours rentable,
 * ce qui supprime le compromis et donc l'interet du modele.
 */

export interface ForageConfig {
  seed: number;
  initialPopulation: number;
  /** Pieces de nourriture deposees chaque jour. */
  foodPerDay: number;
  /** Energie apportee par une piece. */
  foodEnergy: number;
  /** Cout d'un deplacement a vitesse 1, taille 1. */
  moveCost: number;
  /** Perception a laquelle la moitie de la nourriture disponible est trouvee. */
  halfSaturation: number;
  /** Ecart-type de mutation des traits a la reproduction. */
  mutationSigma: number;
  /** Energie de depart d'une creature (budget du jour). */
  initialEnergy: number;
  /** Trait de depart moyen : permet de montrer qu'un cout eleve elimine un trait. */
  initialTraitMean: number;
  days: number;
}

export interface Forager {
  id: number;
  speed: number;
  size: number;
  sense: number;
  energy: number;
}

export interface ForageDay {
  day: number;
  population: number;
  births: number;
  deaths: number;
  foodLeft: number;
  meanSpeed: number;
  meanSize: number;
  meanSense: number;
  meanEnergy: number;
}

export interface ForageState {
  config: ForageConfig;
  rng: Rng;
  day: number;
  foragers: Forager[];
  nextId: number;
  history: ForageDay[];
}

const TRAIT_MIN = 0.05;
const TRAIT_MAX = 8;

export function validateForageConfig(config: ForageConfig): string[] {
  const problems: string[] = [];
  const check = (ok: boolean, message: string): void => {
    if (!ok) problems.push(message);
  };
  check(Number.isInteger(config.seed) && config.seed >= 0, "seed : entier positif");
  check(
    Number.isInteger(config.initialPopulation) &&
      config.initialPopulation >= 2 &&
      config.initialPopulation <= LIMITS["population.max"].value,
    `population initiale : entier de 2 a ${LIMITS["population.max"].value}`
  );
  check(config.foodPerDay >= 0, "nourriture par jour : positif ou nul");
  check(config.foodEnergy > 0, "energie par nourriture : strictement positive");
  check(config.moveCost >= 0, "cout de deplacement : positif ou nul");
  check(config.halfSaturation > 0, "demi-saturation : strictement positive");
  check(config.mutationSigma >= 0 && config.mutationSigma <= 1, "mutation : entre 0 et 1");
  check(config.initialEnergy > 0, "energie initiale : strictement positive");
  check(config.initialTraitMean > 0 && config.initialTraitMean <= TRAIT_MAX, `trait initial : de 0 a ${TRAIT_MAX}`);
  check(
    Number.isInteger(config.days) && config.days >= 1 && config.days <= LIMITS["generations.max"].value,
    `jours : entier de 1 a ${LIMITS["generations.max"].value}`
  );
  return problems;
}

function clampTrait(value: number): number {
  return Math.min(TRAIT_MAX, Math.max(TRAIT_MIN, value));
}

function spawn(config: ForageConfig, rng: Rng, id: number, from?: Forager): Forager {
  const mutate = (value: number): number =>
    config.mutationSigma > 0 ? clampTrait(value + rng.normal() * config.mutationSigma) : clampTrait(value);
  return {
    id,
    speed: from ? mutate(from.speed) : clampTrait(config.initialTraitMean + (rng.next() - 0.5) * 0.2),
    size: from ? mutate(from.size) : clampTrait(config.initialTraitMean + (rng.next() - 0.5) * 0.2),
    sense: from ? mutate(from.sense) : clampTrait(config.initialTraitMean + (rng.next() - 0.5) * 0.2),
    energy: from ? config.initialEnergy : config.initialEnergy,
  };
}

export function createForage(config: ForageConfig): ForageState {
  const problems = validateForageConfig(config);
  if (problems.length > 0) throw new Error(`Configuration de nourriture refusee : ${problems.join(" ; ")}`);

  const rng = createRng(config.seed);
  const foragers: Forager[] = [];
  for (let index = 0; index < config.initialPopulation; index += 1) {
    foragers.push(spawn(config, rng, index + 1));
  }
  const state: ForageState = { config, rng, day: 0, foragers, nextId: config.initialPopulation + 1, history: [] };
  return { ...state, history: [summarize(state, 0, 0)] };
}

function summarize(state: ForageState, births: number, deaths: number): ForageDay {
  const average = (pick: (forager: Forager) => number): number =>
    state.foragers.length === 0 ? 0 : state.foragers.reduce((sum, forager) => sum + pick(forager), 0) / state.foragers.length;

  return {
    day: state.day,
    population: state.foragers.length,
    births,
    deaths,
    foodLeft: 0,
    meanSpeed: average((forager) => forager.speed),
    meanSize: average((forager) => forager.size),
    meanSense: average((forager) => forager.sense),
    meanEnergy: average((forager) => forager.energy),
  };
}

/**
 * Un jour : la nourriture est posee, les creatures mangent, paient leur cout, puis
 * meurent, survivent ou se reproduisent.
 */
export function stepForage(state: ForageState): ForageState {
  const { config, rng } = state;
  let food = config.foodPerDay;
  let births = 0;
  let deaths = 0;
  const survivors: Forager[] = [];
  const born: Forager[] = [];
  let nextId = state.nextId;

  // Ordre tire au sort par un melange de Fisher-Yates. Un `sort` avec un comparateur
  // aleatoire n'est pas un melange : le comparateur doit etre coherent, sinon l'ordre
  // depend de l'implementation du tri et n'est pas uniforme.
  const order = state.foragers.map((forager) => forager);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = rng.int(index + 1);
    const value = order[index];
    const swap = order[other];
    if (value && swap) {
      order[index] = swap;
      order[other] = value;
    }
  }

  for (const forager of order) {
    const found = food > 0 ? Math.min(food, (food / (food + config.halfSaturation)) * Math.max(1, forager.sense)) : 0;
    const eaten = Math.min(food, Math.round(found));
    food -= eaten;

    const cost = config.moveCost * forager.speed ** 2 * forager.size;
    const reserve = config.initialEnergy * Math.max(1, forager.size);
    const energy = Math.min(reserve, config.initialEnergy + eaten * config.foodEnergy - cost);

    // Aucune nourriture ce jour-la : la creature meurt, meme si elle avait mange hier.
    if (eaten === 0 || energy <= 0) {
      deaths += 1;
      continue;
    }

    survivors.push({ ...forager, energy });
    if (eaten >= 2) {
      born.push(spawn(config, rng, nextId, forager));
      nextId += 1;
      births += 1;
    }
  }

  const nextState: ForageState = {
    ...state,
    day: state.day + 1,
    foragers: [...survivors, ...born],
    nextId,
  };
  const summary = summarize(nextState, births, deaths);
  return { ...nextState, history: [...state.history, { ...summary, foodLeft: food }] };
}

export function runForage(config: ForageConfig): ForageState {
  let state = createForage(config);
  for (let day = 0; day < config.days; day += 1) {
    if (state.foragers.length === 0) break;
    state = stepForage(state);
  }
  return state;
}

/**
 * Trois graphiques : la population (capacite de charge), les traits moyens (ce que la
 * competition selectionne), et l'espace des traits (ce qu'une moyenne cache).
 */
export function forageCharts(state: ForageState): ChartSpec[] {
  const history = state.history;
  const line = (pick: (day: ForageDay) => number): Array<{ x: number; y: number }> =>
    history.map((day) => ({ x: day.day, y: pick(day) }));

  return [
    {
      id: "population",
      kind: "line",
      title: "Population et capacite de charge",
      xLabel: "jour",
      yLabel: "creatures",
      series: [
        { label: "population", color: CHART_COLORS.phenotype, points: line((day) => day.population) },
        { label: "naissances", color: CHART_COLORS.expected, points: line((day) => day.births) },
        { label: "morts", color: CHART_COLORS.fst, points: line((day) => day.deaths) },
      ],
      note: `Capacite de charge : ${state.config.foodPerDay} nourritures par jour, donc environ ${state.config.foodPerDay} creatures qui en mangent une chacune.`,
    },
    {
      id: "traits",
      kind: "line",
      title: "Traits moyens",
      xLabel: "jour",
      yLabel: "valeur du trait",
      series: [
        { label: "vitesse", color: CHART_COLORS.variance, points: line((day) => day.meanSpeed) },
        { label: "taille", color: CHART_COLORS.observed, points: line((day) => day.meanSize) },
        { label: "perception", color: CHART_COLORS.expected, points: line((day) => day.meanSense) },
      ],
      note: "Chaque trait a un cout : une moyenne qui monte n'est pas un progres, c'est un compromis qui a change.",
    },
    scatterOf(
      "trait-space",
      "Espace des traits (vitesse et perception)",
      "vitesse",
      "perception",
      state.foragers.map((forager) => ({ x: forager.speed, y: forager.sense })),
      CHART_COLORS.variance,
      "Un point par creature : deux groupes separes sont une population en train de se scinder, pas une espece."
    ),
  ];
}
