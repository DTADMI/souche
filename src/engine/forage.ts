import { brainDecide, createBrain, crossoverBrains, mutateBrain, type Brain } from "./brain";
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
  /** Pieces de nourriture deposees chaque jour (moyenne si les saisons sont actives). */
  foodPerDay: number;
  /**
   * Amplitude de la saison : absente ou 0 = aucune, 0,8 = de 20 % a 180 % de la moyenne.
   * Ces cinq champs sont facultatifs et valent 0 par defaut : une configuration ecrite
   * avant les saisons continue de decrire exactement la meme simulation.
   */
  seasonAmplitude?: number;
  /** Duree d'un cycle saisonnier, en jours. */
  seasonPeriod?: number;
  /** Nourriture rendue par un cadavre, en unites. */
  carrionYield?: number;
  /** Jours avant qu'un cadavre devienne mangeable. */
  carrionDelay?: number;
  /** Part perdue par jour pendant l'attente. */
  carrionDecay?: number;
  /**
   * Cerveau : nombre d'unites cachees. Absent = pas de cerveau, donc pas de decision
   * d'effort. Quand il est present, chaque creature decide d'un effort (0,5 / 1 / 1,6 fois sa
   * vitesse) a partir de trois perceptions (voir docs/technical/brain-decision.md).
   */
  brainHidden?: number;
  /** Ecart-type de mutation des poids a la reproduction. */
  brainMutation?: number;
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
  /** Cerveau heredite : present seulement si `brainHidden` est declare. */
  brain?: Brain;
}

/** Niveaux d'effort : le cerveau choisit l'un des trois. */
export const EFFORT_LEVELS = [0.5, 1, 1.6] as const;
const BRAIN_INPUTS = 3;

export interface ForageDay {
  day: number;
  population: number;
  births: number;
  deaths: number;
  /** Nourriture disponible ce jour-la, saisons et cadavres compris. */
  foodAvailable: number;
  foodLeft: number;
  /** Effort moyen decide par les cerveaux (0 sans cerveau). */
  meanEffort: number;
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
  /** Cadavres en attente de decomposition : { jour de disponibilite, quantite }. */
  carrion: Array<{ day: number; amount: number }>;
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
  const seasonAmplitude = config.seasonAmplitude ?? 0;
  const carrionYield = config.carrionYield ?? 0;
  const carrionDelay = config.carrionDelay ?? 0;
  const carrionDecay = config.carrionDecay ?? 0;
  check(
    seasonAmplitude >= 0 && seasonAmplitude < 1,
    "amplitude des saisons : de 0 a 0.99 (1 ferait des jours sans nourriture, ce qui n'est plus une saison)"
  );
  check(
    config.seasonPeriod === undefined || (Number.isInteger(config.seasonPeriod) && config.seasonPeriod >= 2),
    "periode saisonniere : entier d'au moins 2 jours"
  );
  check(carrionYield >= 0, "nourriture par cadavre : positive ou nulle");
  check(
    config.carrionDelay === undefined || (Number.isInteger(config.carrionDelay) && config.carrionDelay >= 0),
    "delai de decomposition : entier positif ou nul"
  );
  check(carrionDecay >= 0 && carrionDecay < 1, "decomposition : part perdue de 0 a 0.99");
  check(
    config.brainHidden === undefined || (Number.isInteger(config.brainHidden) && config.brainHidden >= 1 && config.brainHidden <= 32),
    "cerveau : couche cachee de 1 a 32 unites"
  );
  check(
    config.brainMutation === undefined || (config.brainMutation > 0 && config.brainMutation <= 1),
    "mutation du cerveau : de 0 (exclu) a 1"
  );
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

function spawn(config: ForageConfig, rng: Rng, id: number, from?: Forager, other?: Forager): Forager {
  const mutate = (value: number): number =>
    config.mutationSigma > 0 ? clampTrait(value + rng.normal() * config.mutationSigma) : clampTrait(value);
  const brain =
    config.brainHidden === undefined
      ? undefined
      : from?.brain
        ? crossoverBrains(from.brain, other?.brain ?? from.brain, rng)
        : createBrain({ inputs: BRAIN_INPUTS, hidden: config.brainHidden, outputs: EFFORT_LEVELS.length }, rng, 0.5);
  return {
    id,
    ...(brain ? { brain: mutateBrain(brain, config.brainMutation ?? 0.05, rng) } : {}),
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
  const state: ForageState = {
    config,
    rng,
    day: 0,
    foragers,
    nextId: config.initialPopulation + 1,
    carrion: [],
    history: [],
  };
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
    foodAvailable: 0,
    foodLeft: 0,
    meanEffort: 0,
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
/**
 * Nourriture deposee un jour donne : la moyenne, modulee par la saison.
 *
 * POURQUOI UN COSINUS ET PAS UN TIRAGE
 * Une saison est previsible : la ressource monte, culmine, descend, recommence. Un tirage
 * aleatoire aurait produit les memes moyennes sans jamais permettre de dire « la population
 * suit la ressource avec un retard de N jours », qui est precisement ce qu'on veut montrer.
 */
export function foodAvailableOn(config: ForageConfig, day: number): number {
  const amplitude = config.seasonAmplitude ?? 0;
  if (amplitude <= 0) return config.foodPerDay;
  const period = config.seasonPeriod ?? 30;
  const phase = (2 * Math.PI * day) / period;
  return Math.max(0, config.foodPerDay * (1 + amplitude * Math.cos(phase)));
}

export function stepForage(state: ForageState): ForageState {
  const { config, rng } = state;

  // Cadavres arrives a echeance : la matiere morte redevient nourriture, avec la perte
  // de decomposition appliquee pendant l'attente.
  const released = state.carrion.filter((entry) => entry.day <= state.day);
  const waiting = state.carrion.filter((entry) => entry.day > state.day);
  const carrionFood = released.reduce((sum, entry) => sum + entry.amount, 0);

  const deposited = foodAvailableOn(config, state.day);
  let food = deposited + carrionFood;
  const availableToday = food;
  let births = 0;
  let deaths = 0;
  const survivors: Forager[] = [];
  const born: Forager[] = [];
  const nextCarrion: Array<{ day: number; amount: number }> = [...waiting];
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

  let effortSum = 0;
  for (const forager of order) {
    /**
     * L'effort multiplie DEUX choses : la recherche et le cout.
     *
     * POURQUOI LES DEUX, ET PAS SEULEMENT LE COUT
     * Si l'effort ne multipliait que le cout, la selection pousserait toujours vers le
     * minimum et le cerveau n'aurait rien a decider. C'est l'arbitrage (chercher plus coute
     * plus, mais rapporte plus) qui fait du cerveau un objet de selection.
     */
    const reserve = config.initialEnergy * Math.max(1, forager.size);
    const effort =
      forager.brain === undefined
        ? 1
        : EFFORT_LEVELS[
            brainDecide(forager.brain, [
              Math.max(0, Math.min(1, forager.energy / reserve)),
              food / (food + config.halfSaturation),
              forager.size / Math.max(0.1, config.initialTraitMean),
            ])
          ] ?? 1;
    effortSum += effort;

    const found =
      food > 0
        ? Math.min(food, (food / (food + config.halfSaturation)) * Math.max(1, forager.sense) * effort)
        : 0;
    const eaten = Math.min(food, Math.round(found));
    food -= eaten;

    const cost = config.moveCost * (forager.speed * effort) ** 2 * forager.size;
    const energy = Math.min(reserve, config.initialEnergy + eaten * config.foodEnergy - cost);

    // Aucune nourriture ce jour-la : la creature meurt, meme si elle avait mange hier.
    if (eaten === 0 || energy <= 0) {
      deaths += 1;
      // Le cadavre devient de la matiere morte : elle sera mangeable plus tard, ampute de
      // ce que la decomposition en aura retire.
      if ((config.carrionYield ?? 0) > 0) {
        const kept =
          (config.carrionYield ?? 0) *
          Math.max(1, forager.size) *
          (1 - (config.carrionDecay ?? 0)) ** (config.carrionDelay ?? 0);
        if (kept > 0) nextCarrion.push({ day: state.day + 1 + (config.carrionDelay ?? 0), amount: kept });
      }
      continue;
    }

    survivors.push({ ...forager, energy });
    if (eaten >= 2) {
      // Un second parent est tire dans la generation : c'est lui qui rend l'heritage du
      // cerveau sexue (croisement par neurone) plutot qu'une copie avec mutation.
      const mate = order[rng.int(order.length)];
      born.push(spawn(config, rng, nextId, forager, mate));
      nextId += 1;
      births += 1;
    }
  }

  const nextState: ForageState = {
    ...state,
    day: state.day + 1,
    foragers: [...survivors, ...born],
    nextId,
    carrion: nextCarrion,
  };
  const summary = summarize(nextState, births, deaths);
  return {
    ...nextState,
    // foodLeft : ce qui reste de la nourriture deposee et des cadavres disponibles.
    history: [
      ...state.history,
      {
        ...summary,
        foodAvailable: availableToday,
        foodLeft: food,
        meanEffort: order.length === 0 ? 0 : effortSum / order.length,
      },
    ],
  };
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
    ...(state.config.brainHidden === undefined
      ? []
      : [
          {
            id: "brain-effort",
            kind: "line" as const,
            title: "Effort moyen decide",
            xLabel: "jour",
            yLabel: "effort",
            series: [
              {
                label: "effort moyen",
                color: CHART_COLORS.observed,
                points: history.map((day) => ({ x: day.day, y: day.meanEffort })),
              },
            ],
            note: "L'effort multiplie la recherche ET le cout : une moyenne qui monte n'est pas un progres, c'est un arbitrage que la selection a tranche.",
          },
        ]),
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
