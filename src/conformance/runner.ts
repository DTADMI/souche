import {
  createDefaultFitnessCache,
  createSimulation,
  presetById,
  stepGeneration,
  type GenerationStats,
  type SoucheConfig,
} from "../engine";

/**
 * Suite de conformite du moteur : ce qui doit rester identique entre `souche` et sa
 * demonstration, et entre la version TypeScript et toute version future (WASM,
 * WebGPU).
 *
 * Pourquoi le comportement et pas l'octet : le garde de derive compare des
 * empreintes de FICHIERS, donc il interdit toute adaptation legitime et ne dit rien
 * sur un changement de resultat provoque par une dependance. Ici on compare ce qui
 * compte : pour une configuration et une graine donnees, la meme histoire.
 */
export interface ConformanceCase {
  id: string;
  preset: string;
  overrides?: Partial<SoucheConfig>;
  generations: number;
}

/** Ce qui identifie une histoire : generation atteinte, statistiques, empreinte. */
export interface CaseDigest {
  generation: number;
  meanPhenotype: number;
  variancePhenotype: number;
  expectedHeterozygosity: number;
  observedHeterozygosity: number;
  fst: number;
  fixations: number;
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function digestOf(stats: GenerationStats): CaseDigest {
  return {
    generation: stats.generation,
    meanPhenotype: round(stats.meanPhenotype),
    variancePhenotype: round(stats.variancePhenotype),
    expectedHeterozygosity: round(stats.expectedHeterozygosity),
    observedHeterozygosity: round(stats.observedHeterozygosity),
    fst: round(stats.fst),
    fixations: round(stats.fixations),
  };
}

/**
 * Joue un cas et rend son dernier etat statistique.
 *
 * @param step fonction de pas injectable : c'est le point par lequel une
 * implementation alternative (WASM, WebGPU) entre dans la suite. Une version qui
 * n'accepte pas cette injection ne peut pas etre verifiee, donc elle ne peut pas
 * etre selectionnee.
 */
export function runCase(
  testCase: ConformanceCase,
  step: typeof stepGeneration = stepGeneration,
): CaseDigest {
  const preset = presetById(testCase.preset);
  if (!preset) throw new Error(`cas ${testCase.id} : preset inconnu ${testCase.preset}`);
  const config: SoucheConfig = { ...preset.config, ...testCase.overrides };
  const cache = createDefaultFitnessCache();
  let state = createSimulation(config);
  for (let index = 0; index < testCase.generations; index += 1) {
    state = step(state, { cache });
  }
  const last = state.history[state.history.length - 1];
  if (!last) throw new Error(`cas ${testCase.id} : aucune generation produite`);
  return digestOf(last);
}

export function runAll(cases: ConformanceCase[], step: typeof stepGeneration = stepGeneration): Record<string, CaseDigest> {
  return Object.fromEntries(cases.map((testCase) => [testCase.id, runCase(testCase, step)]));
}
