import { CHART_COLORS, type ChartSpec, type ChartSeries } from "./charts";
import { LIMITS } from "./limits";
import { createRng, type Rng } from "./rng";

/**
 * Contagion : un second module, volontairement independant de la genetique.
 *
 * POURQUOI CE MODULE EXISTE
 * Le produit doit pouvoir simuler des concepts biologiques varies, seuls ou combines.
 * Une epidemie n'est pas de l'evolution (les pathogenes evoluent, leurs hotes non
 * dans ce modele) : c'est un modele compartimental, et le mettre dans le meme moteur
 * que la genetique aurait melange deux echelles de temps. Il vit donc a cote, avec sa
 * propre configuration, et produit les MEMES descriptions de graphiques.
 *
 * MODELE AGENT PAR AGENT, PAS SEULEMENT COMPARTIMENTAL
 * Les equations SIR supposent une population parfaitement melangee. Ici chaque
 * individu est un agent : il rencontre `contactsPerDay` autres individus tires au
 * hasard, et transmet avec une probabilite. A grande population, les courbes
 * rejoignent les equations ; a petite population, la stochasticite se voit, ce qui
 * est justement l'interet pedagogique.
 *
 *   dS/dt = -beta S I / N ;  dI/dt = beta S I / N - gamma I ;  dR/dt = gamma I
 *   R0 = contacts * transmission * duree d'infection
 */

export const HEALTH_SUSCEPTIBLE = 0;
export const HEALTH_INFECTED = 1;
export const HEALTH_RECOVERED = 2;

export interface EpidemicConfig {
  seed: number;
  population: number;
  initialInfected: number;
  /** Rencontres par jour et par individu. */
  contactsPerDay: number;
  /** Probabilite de transmission par rencontre entre un infecte et un sain. */
  transmission: number;
  /** Duree moyenne de l'infection, en jours. */
  infectiousDays: number;
  /** Duree de la simulation, en jours. */
  days: number;
  /**
   * Souche qui evolue : virulence heritee, transmission saturante, mortalite ajoutee.
   * Absent = pathogene a transmission fixe (comportement precedent).
   */
  evolution?: PathogenEvolution;
  /**
   * Espace : les hotes sont places sur une grille et ne rencontrent que leur voisinage.
   * Absent = melange global (comportement precedent).
   */
  space?: EpidemicSpace;
}

export interface EpidemicSpace {
  /** Rayon de voisinage, en cases (1 = les 8 cases autour). */
  neighbourhood: number;
}

export interface PathogenEvolution {
  /** Virulence de la souche initiale (mortalite ajoutee par jour). */
  initialVirulence: number;
  /** Transmission asymptotique maximale. */
  betaMax: number;
  /** Demi-saturation du compromis : petite valeur = la virulence paye vite. */
  halfSaturation: number;
  /** Ecart-type de mutation de la virulence a chaque transmission. */
  mutationSigma: number;
}

export interface EpidemicDay {
  day: number;
  susceptible: number;
  infected: number;
  recovered: number;
  newInfections: number;
  /** Virulence moyenne des infectes (0 sans evolution). */
  meanVirulence: number;
  /** Morts dues au pathogene ce jour-la. */
  deaths: number;
}

export interface EpidemicState {
  config: EpidemicConfig;
  rng: Rng;
  day: number;
  health: Uint8Array;
  /** Souche portee par chaque hote infecte (0 = sain ou gueri). */
  strains: Float32Array;
  /** Voisins de chaque hote (index), quand un espace est declare. */
  neighbours?: number[][];
  history: EpidemicDay[];
}

/** Transmission d'une souche : sature en virulence. */
export function transmissionOf(virulence: number, evolution: PathogenEvolution): number {
  const mu = Math.max(0, virulence);
  return (evolution.betaMax * mu) / (mu + evolution.halfSaturation);
}

/** Nombre de reproduction de base : combien de personnes une personne infecte. */
export function r0(config: EpidemicConfig): number {
  return config.contactsPerDay * config.transmission * config.infectiousDays;
}

function countDay(state: EpidemicState, newInfections: number, deaths = 0): EpidemicDay {
  let susceptible = 0;
  let infected = 0;
  let recovered = 0;
  let virulenceSum = 0;
  for (let index = 0; index < state.health.length; index += 1) {
    const health = state.health[index];
    if (health === HEALTH_SUSCEPTIBLE) susceptible += 1;
    else if (health === HEALTH_INFECTED) {
      infected += 1;
      virulenceSum += state.strains[index] ?? 0;
    } else recovered += 1;
  }
  return {
    day: state.day,
    susceptible,
    infected,
    recovered,
    newInfections,
    meanVirulence: infected === 0 ? 0 : virulenceSum / infected,
    deaths,
  };
}

function validate(config: EpidemicConfig): void {
  const problems: string[] = [];
  if (!Number.isInteger(config.seed) || config.seed < 0) problems.push("seed : entier positif");
  if (!Number.isInteger(config.population) || config.population < 10 || config.population > LIMITS["population.max"].value) {
    problems.push(`population : entier de 10 a ${LIMITS["population.max"].value}`);
  }
  if (!Number.isInteger(config.initialInfected) || config.initialInfected < 0 || config.initialInfected > config.population) {
    problems.push("initialInfected : entier entre 0 et la population");
  }
  if (!(config.contactsPerDay >= 0)) problems.push("contactsPerDay : positif ou nul");
  if (!(config.transmission >= 0 && config.transmission <= 1)) problems.push("transmission : entre 0 et 1");
  if (!(config.infectiousDays > 0)) problems.push("infectiousDays : strictement positif");
  if (config.evolution) {
    const { initialVirulence, betaMax, halfSaturation, mutationSigma } = config.evolution;
    if (!(initialVirulence > 0 && initialVirulence <= 1)) problems.push("virulence initiale : de 0 (exclu) a 1 par jour");
    if (!(betaMax > 0 && betaMax <= 1)) problems.push("transmission maximale : de 0 (exclu) a 1");
    if (!(halfSaturation > 0 && halfSaturation <= 5)) problems.push("demi-saturation : de 0 (exclu) a 5");
    if (!(mutationSigma >= 0 && mutationSigma <= 0.5)) problems.push("mutation de virulence : de 0 a 0.5");
  }
  if (config.space) {
    if (!Number.isInteger(config.space.neighbourhood) || config.space.neighbourhood < 1 || config.space.neighbourhood > 20) {
      problems.push("voisinage : entier de 1 a 20 cases");
    }
  }
  if (!Number.isInteger(config.days) || config.days < 1 || config.days > LIMITS["generations.max"].value) {
    problems.push(`days : entier de 1 a ${LIMITS["generations.max"].value}`);
  }
  if (problems.length > 0) throw new Error(`Configuration d'epidemie refusee : ${problems.join(" ; ")}`);
}

export function createEpidemic(config: EpidemicConfig): EpidemicState {
  validate(config);
  const rng = createRng(config.seed);
  const health = new Uint8Array(config.population);
  // Les premiers infectes sont tires au hasard : les placer tous au meme endroit
  // supposerait une spatialite que ce modele n'a pas.
  let remaining = config.initialInfected;
  while (remaining > 0) {
    const index = rng.int(config.population);
    if (health[index] === HEALTH_SUSCEPTIBLE) {
      health[index] = HEALTH_INFECTED;
      remaining -= 1;
    }
  }
  // Souche initiale portee par les premiers infectes, et par eux seuls.
  const strains = new Float32Array(config.population);
  if (config.evolution) {
    for (let index = 0; index < health.length; index += 1) {
      if (health[index] === HEALTH_INFECTED) strains[index] = config.evolution.initialVirulence;
    }
  }
  const state: EpidemicState = {
    config,
    rng,
    day: 0,
    health,
    strains,
    ...(config.space ? { neighbours: buildNeighbourhood(config.population, config.space.neighbourhood) } : {}),
    history: [],
  };
  return { ...state, history: [countDay(state, 0)] };
}

/**
 * Voisinage de chaque case, sur une grille carree.
 *
 * POURQUOI UNE GRILLE REGULIERE ET PAS DES POSITIONS CONTINUES
 * Le module ne modelise pas de deplacement : une position continue n'apporterait qu'un tirage
 * de plus. La grille suffit a produire ce qu'on veut mesurer, une onde de proche en proche, et
 * elle rend la distance lisible (en cases, pas en unites arbitraires).
 */
function buildNeighbourhood(population: number, radius: number): number[][] {
  const columns = Math.max(1, Math.ceil(Math.sqrt(population)));
  const rows = Math.ceil(population / columns);
  const neighbours: number[][] = [];
  for (let index = 0; index < population; index += 1) {
    const x = index % columns;
    const y = Math.floor(index / columns);
    const list: number[] = [];
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
        const other = ny * columns + nx;
        if (other < population) list.push(other);
      }
    }
    neighbours.push(list);
  }
  return neighbours;
}

export function stepEpidemic(state: EpidemicState): EpidemicState {
  const { config, rng } = state;
  const health = state.health.slice();
  const strains = state.strains.slice();
  const evolution = config.evolution;
  const recoveryProbability = Math.min(1, 1 / config.infectiousDays);
  const infectedIndices: number[] = [];
  for (let index = 0; index < health.length; index += 1) {
    if (health[index] === HEALTH_INFECTED) infectedIndices.push(index);
  }

  let newInfections = 0;
  for (const source of infectedIndices) {
    const strain = strains[source] ?? 0;
    // Sans evolution, la transmission est celle de la configuration ; avec, elle depend de
    // la souche : c'est le compromis qui fait l'objet de la selection.
    const transmission = evolution ? transmissionOf(strain, evolution) : config.transmission;
    const nearby = state.neighbours?.[source];
    for (let contact = 0; contact < config.contactsPerDay; contact += 1) {
      // Avec un espace, la rencontre est locale : c'est ce qui produit une onde. Sans
      // espace, elle est globale : c'est ce qui produit le melange parfait des equations SIR.
      const target =
        nearby && nearby.length > 0 ? (nearby[rng.int(nearby.length)] ?? rng.int(config.population)) : rng.int(config.population);
      if (target === source) continue;
      if (health[target] !== HEALTH_SUSCEPTIBLE) continue;
      if (rng.next() < transmission) {
        health[target] = HEALTH_INFECTED;
        // Heritage de la souche, avec mutation : c'est le seul endroit ou le pathogene
        // change, et il change a la transmission.
        strains[target] = evolution
          ? Math.max(0, strain + (evolution.mutationSigma > 0 ? rng.normal() * evolution.mutationSigma : 0))
          : 0;
        newInfections += 1;
      }
    }
  }

  // Mortalite due au pathogene : elle s'ajoute a la guerison, elle ne la remplace pas.
  let deaths = 0;
  if (evolution) {
    for (const index of infectedIndices) {
      if (health[index] !== HEALTH_INFECTED) continue; // deja gueri ou reinfecte
      if (rng.next() < Math.min(1, strains[index] ?? 0)) {
        health[index] = HEALTH_RECOVERED;
        strains[index] = 0;
        deaths += 1;
      }
    }
  }

  // Gurison apres les transmissions du jour : un infecte gueri aujourd'hui n'a pas
  // transmis aujourd'hui. L'ordre inverse surestimerait legerement l'epidemie.
  for (const index of infectedIndices) {
    if (health[index] !== HEALTH_INFECTED) continue;
    if (rng.next() < recoveryProbability) {
      health[index] = HEALTH_RECOVERED;
      strains[index] = 0;
    }
  }

  const nextState: EpidemicState = { ...state, day: state.day + 1, health, strains };
  return { ...nextState, history: [...state.history, countDay(nextState, newInfections, deaths)] };
}

export function runEpidemic(config: EpidemicConfig): EpidemicState {
  let state = createEpidemic(config);
  for (let day = 0; day < config.days; day += 1) {
    // Fin de l'epidemie : plus aucun infecte, donc plus aucune transmission possible.
    if ((state.history[state.history.length - 1]?.infected ?? 0) === 0) break;
    state = stepEpidemic(state);
  }
  return state;
}

function seriesOf(label: string, color: string, history: EpidemicDay[], pick: (day: EpidemicDay) => number): ChartSeries {
  return { label, color, points: history.map((day) => ({ x: day.day, y: pick(day) })) };
}

/** Meme format de sortie que les graphiques d'evolution : le rendu ne change pas. */
export function epidemicCharts(state: EpidemicState): ChartSpec[] {
  const history = state.history;
  const charts: ChartSpec[] = [
    {
      id: "compartments",
      kind: "area",
      title: "Compartiments S-I-R",
      xLabel: "jour",
      yLabel: "individus",
      series: [
        seriesOf("sains", CHART_COLORS.expected, history, (day) => day.susceptible),
        seriesOf("infectes", CHART_COLORS.variance, history, (day) => day.infected),
        seriesOf("gueris", CHART_COLORS.observed, history, (day) => day.recovered),
      ],
      note: `R0 = ${r0(state.config).toFixed(2)} : au-dessous de 1, l'epidemie s'eteint d'elle-meme.`,
    },
    {
      id: "new-infections",
      kind: "bars",
      title: "Nouveaux cas par jour",
      xLabel: "jour",
      yLabel: "nouveaux cas",
      series: [seriesOf("nouveaux cas", CHART_COLORS.fst, history, (day) => day.newInfections)],
      note: "Le pic des nouveaux cas precede le pic des infectes : ce sont deux courbes differentes.",
    },
  ];

  if (state.config.evolution) {
    charts.push({
      id: "virulence",
      kind: "line",
      title: "Virulence moyenne du pathogene",
      xLabel: "jour",
      yLabel: "virulence",
      series: [
        {
          label: "virulence moyenne",
          color: CHART_COLORS.observed,
          points: history.map((day) => ({ x: day.day, y: day.meanVirulence })),
        },
      ],
      note: "Une virulence qui monte puis se stabilise n'est pas un optimum atteint : quand les hotes sains manquent, la selection s'arrete et c'est l'epidemie qui borne la souche.",
    });
  }

  return charts;
}
