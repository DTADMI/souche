/**
 * Le Semis : colonie spatiale de graines ailees.
 *
 * POURQUOI CE MODULE EXISTE
 * Le moteur de genetique (`engine/`) rend des series, pas des creatures visibles. Pour
 * qu'un run se regarde, il faut des individus qui se deplacent, mangent, se reproduisent
 * et meurent a l'ecran. Ce module fait cela, et rien d'autre : il ne remplace pas le
 * moteur de population, il en montre le regime.
 *
 * MODELE (pas continu, un pas = une unite de temps)
 *   perception  = 40 + 60 * yeux            rayon ou une graine est vue
 *   cout        = moveCost * aile^2 * envergure     deplacement, croissance
 *   repas       = +foodEnergy, une graine consommee
 *   mort        = energie <= 0, ou age > maxAge
 *   naissance   = energie > mealsToReproduce * foodEnergy, population < max
 * Les traits sont herites avec une mutation gaussienne : envergure, aile, yeux, teinte.
 * La teinte est neutre (elle ne change pas la survie) : c'est la derive, visible.
 *
 * CE QUE CE MODULE NE FAIT PAS, ET LE DIT
 * Il ne simule pas la genetique des populations (pas de locus, pas d'alleles) : les
 * traits sont quantitatifs, comme dans le module de nourriture. C'est un modele visuel
 * qui suit les memes regles d'energie, pas un second moteur scientifique.
 */

export interface ColonyConfig {
  seed: number;
  initialPopulation: number;
  /** Graines deposees par unite de temps. */
  foodPerDay: number;
  /** Energie apportee par une graine. */
  foodEnergy: number;
  /** Cout d'un deplacement a aile 1, envergure 1. */
  moveCost: number;
  /** Ecart-type de mutation des traits a la reproduction. */
  mutationSigma: number;
  /** Energie de depart. */
  initialEnergy: number;
  /** Repas necessaires avant de bourgeonner. */
  mealsToReproduce: number;
  /** Age maximal, en unites de temps. */
  maxAge: number;
  /** Plafond dur : au-dela, plus de naissance (la carte ne se lit plus). */
  maxPopulation: number;
  width: number;
  height: number;
}

export interface Semi {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  energy: number;
  size: number;
  wing: number;
  eye: number;
  hue: number;
  generation: number;
  age: number;
  /** Phase d'animation, propre a chaque individu : evite le mouvement synchronise. */
  phase: number;
  /** Derniere direction de deplacement, pour incliner le corps. */
  heading: number;
  /** Compteur de repas depuis la derniere naissance. */
  meals: number;
  /** Eclat de repas, de 1 a 0 : sert au rendu, pas au modele. */
  eatFlash: number;
}

export interface ColonySeed {
  id: number;
  x: number;
  y: number;
  /** Phases de scintillement, pour ne pas clignoter en choeur. */
  phase: number;
}

export interface ColonyDay {
  day: number;
  population: number;
  births: number;
  deaths: number;
  seeds: number;
  meanSize: number;
  meanWing: number;
  meanEye: number;
  meanHue: number;
}

export interface ColonyState {
  config: ColonyConfig;
  time: number;
  semis: Semi[];
  seeds: ColonySeed[];
  nextId: number;
  /** Accumulateur de graines : `foodPerDay` peut etre fractionnaire. */
  seedDebt: number;
  history: ColonyDay[];
  rng: () => number;
}

/** Mulberry32 : deterministe, court, suffisant pour un modele visuel. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  // Box-Muller, borne a 3 ecarts-types : une mutation ne doit pas produire un monstre.
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.max(-3, Math.min(3, Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function spawnSemi(state: ColonyState, x: number, y: number, generation: number, parent?: Semi): Semi {
  const { rng, config } = state;
  const mutate = (value: number, sigma: number, min: number, max: number) =>
    clamp(value + gaussian(rng) * sigma, min, max);
  return {
    id: state.nextId++,
    x,
    y,
    vx: (rng() - 0.5) * 0.4,
    vy: (rng() - 0.5) * 0.4,
    energy: parent ? parent.energy / 2 : config.initialEnergy,
    size: parent ? mutate(parent.size, config.mutationSigma, 0.55, 1.7) : 1 + (rng() - 0.5) * 0.3,
    wing: parent ? mutate(parent.wing, config.mutationSigma, 0.55, 1.9) : 1 + (rng() - 0.5) * 0.3,
    eye: parent ? mutate(parent.eye, config.mutationSigma, 0.5, 1.7) : 1 + (rng() - 0.5) * 0.3,
    hue: parent ? (parent.hue + gaussian(rng) * 6 + 360) % 360 : rng() * 360,
    generation,
    age: 0,
    phase: rng() * Math.PI * 2,
    heading: rng() * Math.PI * 2,
    meals: 0,
    eatFlash: 0,
  };
}

export function createColony(config: ColonyConfig): ColonyState {
  const state: ColonyState = {
    config,
    time: 0,
    semis: [],
    seeds: [],
    nextId: 1,
    seedDebt: 0,
    history: [],
    rng: createRng(config.seed),
  };
  for (let index = 0; index < config.initialPopulation; index += 1) {
    state.semis.push(spawnSemi(state, state.rng() * config.width, state.rng() * config.height, 0));
  }
  return state;
}

function dropSeeds(state: ColonyState, dt: number): void {
  const { config, rng } = state;
  state.seedDebt += config.foodPerDay * dt;
  while (state.seedDebt >= 1) {
    state.seedDebt -= 1;
    state.seeds.push({
      id: state.nextId++,
      x: 12 + rng() * (config.width - 24),
      y: 12 + rng() * (config.height - 24),
      phase: rng() * Math.PI * 2,
    });
  }
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}

/**
 * Avance la colonie de `dt` unites de temps. `dt` reste petit (0,25 a 0,5) pour que le
 * mouvement reste fluide : un grand pas ferait sauter les creatures d'une graine a l'autre.
 */
export function stepColony(state: ColonyState, dt = 0.35): ColonyState {
  const { config, rng } = state;
  const next: ColonyState = {
    ...state,
    semis: [],
    seeds: state.seeds.slice(),
    history: state.history,
  };
  dropSeeds(next, dt);

  let births = 0;
  let deaths = 0;

  for (let index = 0; index < state.semis.length; index += 1) {
    const semi = state.semis[index]!;
    // La graine la plus proche dans le rayon de perception : pas de pathfinding, un
    // insecte ne planifie pas, il voit et il va.
    const radius = 40 + 60 * semi.eye;
    let target: ColonySeed | null = null;
    let bestDistance = radius * radius;
    for (const seed of next.seeds) {
      const dx = seed.x - semi.x;
      const dy = seed.y - semi.y;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        bestDistance = distance;
        target = seed;
      }
    }

    let ax = 0;
    let ay = 0;
    if (target) {
      const dx = target.x - semi.x;
      const dy = target.y - semi.y;
      const length = Math.max(1e-6, Math.hypot(dx, dy));
      ax = dx / length;
      ay = dy / length;
    } else {
      // Errance : un cap persistant qui derive lentement, pas un tremblement.
      semi.heading += (rng() - 0.5) * 0.35 * dt;
      ax = Math.cos(semi.heading);
      ay = Math.sin(semi.heading);
    }

    const speed = 18 * semi.wing;
    semi.vx += (ax * speed - semi.vx) * 0.25;
    semi.vy += (ay * speed - semi.vy) * 0.25;
    semi.x += semi.vx * dt;
    semi.y += semi.vy * dt;

    // Bords : rebond doux, pour que la colonie reste dans le cadre sans disparaitre.
    if (semi.x < 8) {
      semi.x = 8;
      semi.vx = Math.abs(semi.vx) * 0.6;
    }
    if (semi.x > config.width - 8) {
      semi.x = config.width - 8;
      semi.vx = -Math.abs(semi.vx) * 0.6;
    }
    if (semi.y < 8) {
      semi.y = 8;
      semi.vy = Math.abs(semi.vy) * 0.6;
    }
    if (semi.y > config.height - 8) {
      semi.y = config.height - 8;
      semi.vy = -Math.abs(semi.vy) * 0.6;
    }

    semi.heading = Math.atan2(semi.vy, semi.vx);
    semi.age += dt;
    semi.eatFlash = Math.max(0, semi.eatFlash - dt * 3);
    semi.energy -= config.moveCost * semi.wing * semi.wing * semi.size * dt;
    semi.energy -= 0.02 * dt;

    // Repas : la graine est consommee quand le corps la touche.
    if (target) {
      const distance = Math.hypot(target.x - semi.x, target.y - semi.y);
      if (distance < 5 + semi.size * 2) {
        semi.energy += config.foodEnergy;
        semi.meals += 1;
        semi.eatFlash = 1;
        next.seeds = next.seeds.filter((seed) => seed.id !== target.id);
      }
    }

    if (semi.energy <= 0 || semi.age > config.maxAge) {
      deaths += 1;
      continue;
    }

    // L'enfant, le parent courant et les semis pas encore traites doivent tenir sous le plafond.
    const remaining = state.semis.length - index;
    if (semi.meals >= config.mealsToReproduce && next.semis.length + remaining < config.maxPopulation) {
      semi.meals = 0;
      semi.energy /= 2;
      const child = spawnSemi(next, semi.x + (rng() - 0.5) * 10, semi.y + (rng() - 0.5) * 10, semi.generation + 1, semi);
      next.semis.push(child);
      births += 1;
    }

    next.semis.push(semi);
  }

  next.time = state.time + dt;
  next.history = state.history.concat({
    day: Number(next.time.toFixed(2)),
    population: next.semis.length,
    births,
    deaths,
    seeds: next.seeds.length,
    meanSize: mean(next.semis.map((semi) => semi.size)),
    meanWing: mean(next.semis.map((semi) => semi.wing)),
    meanEye: mean(next.semis.map((semi) => semi.eye)),
    meanHue: mean(next.semis.map((semi) => semi.hue)),
  });
  if (next.history.length > 600) next.history = next.history.slice(-600);
  return next;
}

export function colonyStats(state: ColonyState) {
  const last = state.history[state.history.length - 1];
  return {
    time: state.time,
    population: state.semis.length,
    seeds: state.seeds.length,
    generation: state.semis.reduce((max, semi) => Math.max(max, semi.generation), 0),
    meanSize: last?.meanSize ?? 0,
    meanWing: last?.meanWing ?? 0,
    meanEye: last?.meanEye ?? 0,
    births: state.history.reduce((total, day) => total + day.births, 0),
    deaths: state.history.reduce((total, day) => total + day.deaths, 0),
  };
}

export const SEMIS_PRESETS = {
  meadow: {
    seed: 3,
    initialPopulation: 36,
    foodPerDay: 10,
    foodEnergy: 7,
    moveCost: 0.09,
    mutationSigma: 0.07,
    initialEnergy: 14,
    mealsToReproduce: 3,
    maxAge: 220,
    maxPopulation: 220,
    width: 720,
    height: 420,
  },
  scarcity: {
    seed: 11,
    initialPopulation: 40,
    foodPerDay: 4,
    foodEnergy: 6,
    moveCost: 0.14,
    mutationSigma: 0.08,
    initialEnergy: 12,
    mealsToReproduce: 4,
    maxAge: 200,
    maxPopulation: 200,
    width: 720,
    height: 420,
  },
} satisfies Record<string, ColonyConfig>;

export type SemisPreset = keyof typeof SEMIS_PRESETS;
