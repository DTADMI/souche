import { CHART_COLORS, scatterOf, type ChartSpec } from "./charts";
import { LIMITS } from "./limits";
import { createRng, type Rng } from "./rng";

/**
 * Module ecologique : proies et predateurs (Lotka-Volterra avec plafond logistique).
 *
 * POURQUOI UN MODULE A PART, ET PAS UN CONCEPT DE PLUS DANS `forage`
 * `forage` simule des individus qui cherchent de la nourriture : la question est
 * « combien cet environnement peut-il nourrir, et lesquels ». Ici la question est
 * « comment deux especes se tiennent-elles ». Ce sont deux modeles classiques differents,
 * et les melanger rendrait chaque effet inattribuable : on ne saurait plus si une
 * oscillation vient du cout des traits ou du cycle predateur-proie.
 *
 * EQUATIONS (Euler explicite, pas de temps `dt`)
 *   x' = r x (1 - x/K) - a x y      proies : croissance logistique moins predation
 *   y' = e a x y - m y              predateurs : conversion moins mortalite
 *
 * CE QUE LA MESURE A APPRIS SUR LES CYCLES (et qui a change le scenario)
 * Avec les memes taux, l'amplitude depend de la capacite de charge K. Mesure a dt = 0,05 sur
 * 2000 pas : K = 600 a 1200 -> les oscillations s'amortissent vers l'equilibre (ratio
 * max/min 1,0 a 1,1) ; K = 2400 -> cycle soutenu (ratio 2,4) ; K = 3000 -> ratio 3,9 ;
 * K = 5000 -> ratio 26, avec des proies qui frôlent l'extinction. C'est le paradoxe de
 * l'enrichissement : enrichir le milieu destabilise le couple predateur-proie.
 *
 * Le pas de temps n'est pas neutre non plus. A dt = 0,1 les memes parametres s'amortissent
 * (le schema d'Euler ajoute de la diffusion numerique) ; a dt = 0,02 le cycle est plus
 * franc. Le scenario retient donc K = 3000 et dt = 0,05 : un cycle visible, sans explosion
 * numerique.
 *
 * CE QUE LE MODELE NE DIT PAS
 * Les populations sont continues : il n'y a pas d'individus, donc pas de derive. Un
 * equilibre stable ici n'est pas une espece stable ; c'est une moyenne.
 */

export interface LvConfig {
  seed: number;
  prey: number;
  predators: number;
  /** Croissance intrinseque des proies. */
  preyGrowth: number;
  /** Capacite de charge des proies. */
  carryingCapacity: number;
  /** Taux de rencontre proie-predateur. */
  predationRate: number;
  /** Conversion des proies mangees en predateurs. */
  conversion: number;
  /** Mortalite des predateurs. */
  predatorDeath: number;
  /** Bruit multiplicatif : 0 = modele deterministe. */
  noise: number;
  /** Pas de temps : plus petit = plus proche du continu. */
  dt: number;
  steps: number;
}

export interface LvPoint {
  step: number;
  prey: number;
  predators: number;
}

export interface LvState {
  config: LvConfig;
  rng: Rng;
  step: number;
  prey: number;
  predators: number;
  history: LvPoint[];
}

const EXTINCT = 1e-6;

export function validateLvConfig(config: LvConfig): string[] {
  const problems: string[] = [];
  const check = (ok: boolean, message: string): void => {
    if (!ok) problems.push(message);
  };
  check(Number.isInteger(config.seed) && config.seed >= 0, "seed : entier positif");
  check(config.prey >= 0 && config.prey <= LIMITS["population.max"].value, "proies : de 0 a la borne de population");
  check(config.predators >= 0 && config.predators <= LIMITS["population.max"].value, "predateurs : de 0 a la borne de population");
  check(config.preyGrowth > 0 && config.preyGrowth <= 5, "croissance des proies : de 0 (exclu) a 5");
  check(config.carryingCapacity > 0, "capacite de charge : strictement positive");
  check(config.predationRate > 0 && config.predationRate <= 5, "taux de predation : de 0 (exclu) a 5");
  check(config.conversion > 0 && config.conversion <= 1, "conversion : de 0 (exclu) a 1");
  check(config.predatorDeath > 0 && config.predatorDeath <= 5, "mortalite des predateurs : de 0 (exclu) a 5");
  check(config.noise >= 0 && config.noise <= 1, "bruit : de 0 a 1");
  check(config.dt > 0 && config.dt <= 1, "pas de temps : de 0 (exclu) a 1");
  // 0 est une duree valide : c'est l'etat initial, sans pas. Une interface interactive
  // (creer puis avancer a la main) en depend, exactement comme `generations: 0` ailleurs.
  check(
    Number.isInteger(config.steps) && config.steps >= 0 && config.steps <= LIMITS["generations.max"].value,
    `pas : entier de 0 a ${LIMITS["generations.max"].value} (0 = etat initial)`
  );
  return problems;
}

export function createLv(config: LvConfig): LvState {
  const problems = validateLvConfig(config);
  if (problems.length > 0) throw new Error(`Configuration ecologique refusee : ${problems.join(" ; ")}`);
  const state: LvState = {
    config,
    rng: createRng(config.seed),
    step: 0,
    prey: config.prey,
    predators: config.predators,
    history: [],
  };
  return { ...state, history: [{ step: 0, prey: config.prey, predators: config.predators }] };
}

/**
 * Point d'equilibre non trivial, calcule a partir des parametres.
 * Sert de verite de reference aux tests : un modele dont on ne sait pas ou est l'equilibre
 * ne peut pas etre verifie, seulement regarde.
 */
export function equilibrium(config: LvConfig): { prey: number; predators: number } {
  const prey = config.predatorDeath / (config.conversion * config.predationRate);
  const predators = (config.preyGrowth / config.predationRate) * (1 - prey / config.carryingCapacity);
  return { prey, predators: Math.max(0, predators) };
}

export function stepLv(state: LvState): LvState {
  const { config, rng } = state;
  const { prey: x, predators: y } = state;

  // Le bruit agit sur la croissance et la mortalite, pas sur les populations : ajouter du
  // bruit aux effectifs creerait des valeurs negatives, donc des populations impossibles.
  const growthNoise = config.noise > 0 ? 1 + (rng.next() - 0.5) * 2 * config.noise : 1;
  const deathNoise = config.noise > 0 ? 1 + (rng.next() - 0.5) * 2 * config.noise : 1;

  const preyChange = config.dt * (config.preyGrowth * growthNoise * x * (1 - x / config.carryingCapacity) - config.predationRate * x * y);
  const predatorChange =
    config.dt * (config.conversion * config.predationRate * x * y - config.predatorDeath * deathNoise * y);

  const nextPrey = Math.max(0, x + preyChange);
  const nextPredators = Math.max(0, y + predatorChange);
  const step = state.step + 1;

  return {
    ...state,
    step,
    prey: nextPrey < EXTINCT ? 0 : nextPrey,
    predators: nextPredators < EXTINCT ? 0 : nextPredators,
    history: [...state.history, { step, prey: nextPrey < EXTINCT ? 0 : nextPrey, predators: nextPredators < EXTINCT ? 0 : nextPredators }],
  };
}

export function runLv(config: LvConfig): LvState {
  let state = createLv(config);
  for (let index = 0; index < config.steps; index += 1) state = stepLv(state);
  return state;
}

/**
 * Deux graphiques : le temps (qui monte quand l'autre descend) et le portrait de phase
 * (le cycle ferme, qui ne se lit pas sur deux courbes separees).
 */
export function lvCharts(state: LvState): ChartSpec[] {
  const history = state.history;

  return [
    {
      id: "lv-time",
      kind: "line",
      title: "Proies et predateurs",
      xLabel: "pas",
      yLabel: "effectif",
      series: [
        {
          label: "proies",
          color: CHART_COLORS.expected,
          points: history.map((point) => ({ x: point.step, y: point.prey })),
        },
        {
          label: "predateurs",
          color: CHART_COLORS.fst,
          points: history.map((point) => ({ x: point.step, y: point.predators })),
        },
      ],
      note: "Le pic des predateurs suit celui des proies avec un retard : c'est le mecanisme, pas un desaccord entre les courbes.",
    },
    scatterOf(
      "lv-phase",
      "Portrait de phase",
      "proies",
      "predateurs",
      history.map((point) => ({ x: point.prey, y: point.predators })),
      CHART_COLORS.observed,
      "Un cycle ferme se lit ici et nulle part ailleurs : dans le temps, il ressemble a deux courbes qui montent et descendent.",
      "trajectoire"
    ),
  ];
}

export const LV_PRESETS: Array<{ id: string; label: string; description: string; config: LvConfig }> = [
  {
    id: "cycles",
    label: "Cycles predateur-proie",
    description:
      "Les proies poussent, les predateurs en profitent, les proies baissent, les predateurs suivent. Aucun des deux ne gagne : c'est un cycle, pas une competition qui se termine.",
    config: {
      seed: 3,
      prey: 40,
      predators: 9,
      preyGrowth: 0.6,
      carryingCapacity: 3000,
      predationRate: 0.005,
      conversion: 0.2,
      predatorDeath: 0.3,
      noise: 0,
      dt: 0.05,
      steps: 2000,
    },
  },
  {
    id: "extinction",
    label: "Predateurs trop peu efficaces",
    description:
      "Une conversion trop faible ne nourrit pas les predateurs : ils s'eteignent, et les proies reviennent a leur capacite de charge. L'extinction n'est pas un drame, c'est une consequence des parametres.",
    config: {
      seed: 5,
      prey: 40,
      predators: 12,
      preyGrowth: 0.6,
      carryingCapacity: 400,
      predationRate: 0.002,
      conversion: 0.05,
      predatorDeath: 0.5,
      noise: 0,
      dt: 0.1,
      steps: 600,
    },
  },
];
