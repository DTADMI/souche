/**
 * API publique du moteur Souche.
 *
 * Tout ce qui est exporte ici est PUR ou explicitement etatique (une simulation est
 * un etat qu'on fait avancer). Aucune dependance au DOM, a React ou au stockage :
 * le meme moteur doit tourner dans un onglet, dans un test et en ligne de commande.
 */
export { createRng, type Rng } from "./rng";
export { LIMITS, limit, type LimitId } from "./limits";
export {
  genotypeLength,
  mutateInPlace,
  phenotypeOf,
  randomGenotype,
  recombine,
} from "./genome";
export { epistasisWeight, mateWeight, optimumAt, optimumFor, viabilityWeight } from "./fitness";
export { isolationIndex, type IsolationReport } from "./isolation";
export { computeStats, expectedHeterozygosity, fixationCount, fst, linkageDisequilibrium, observedHeterozygosity } from "./stats";
export { createSimulation, pickMigratingDeme, run, stateDigest, stepGeneration, type StepOptions } from "./simulation";
export { runMoran, stepGenerationMoran, type MoranOptions } from "./moran";
export { validateConfig, type ValidationResult } from "./validate";
export { parseConfigJson, serializeConfig, type ConfigImport } from "./config-io";
export { createDefaultFitnessCache, createFitnessCache, type FitnessCache } from "./fitness-cache";
export { createObserver, digest, type Observer, type ObserverSummary } from "./observer";
export {
  CHART_COLORS,
  chartsForHistory,
  chartsForRun,
  distributionChart,
  scatterChart,
  scatterOf,
  type ChartKind,
  type ChartPoint,
  type ChartSeries,
  type ChartSpec,
} from "./charts";
export { PRESETS, presetById, type Preset } from "./presets";
export {
  brainDecide,
  brainForward,
  brainSize,
  createBrain,
  crossoverBrains,
  mutateBrain,
  validateShape as validateBrainShape,
  type Brain,
  type BrainShape,
} from "./brain";
export {
  LV_PRESETS,
  createLv,
  equilibrium,
  lvCharts,
  runLv,
  stepLv,
  validateLvConfig,
  type LvConfig,
  type LvPoint,
  type LvState,
} from "./lv";
export {
  GAME_PRESETS,
  createGame,
  gameCharts,
  relatedness,
  runGame,
  stepGame,
  validateGameConfig,
  type GameConfig,
  type GameDay,
  type GameState,
  type Player,
  type StrategySpec,
} from "./game";
export {
  EFFORT_LEVELS,
  createForage,
  foodAvailableOn,
  forageCharts,
  runForage,
  stepForage,
  validateForageConfig,
  type ForageConfig,
  type ForageDay,
  type ForageState,
  type Forager,
} from "./forage";
export {
  HEALTH_INFECTED,
  HEALTH_RECOVERED,
  HEALTH_SUSCEPTIBLE,
  createEpidemic,
  epidemicCharts,
  r0,
  runEpidemic,
  stepEpidemic,
  transmissionOf,
  type EpidemicConfig,
  type EpidemicDay,
  type PathogenEvolution,
  type EpidemicState,
} from "./epidemic";
export { CONCEPTS, conceptById, runConcepts, stepConcepts, type Concept, type ConceptContext, type ConceptRunOptions } from "./concepts";
export type {
  GenerationStats,
  Individual,
  SimulationState,
  SoucheConfig,
} from "./types";
