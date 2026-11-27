#!/usr/bin/env node
/**
 * Mesure de performance versionnee (P6-03).
 *
 * CE QUE CE SCRIPT GARANTIT
 * Le budget de 16 ms par image n'est pas une intention : il est mesure a chaque
 * verification, compare a une reference versionnee, et le script ECHOUE si le budget est
 * depasse ou si le cout a augmente de plus de 20 % depuis la reference.
 *
 * POURQUOI UNE REFERENCE VERSIONNEE ET PAS UNE VALEUR ABSOLUE SEULE
 * Une machine differente donne un autre temps. La comparaison a une reference mesuree sur
 * la MEME machine attrape une regression ; le budget absolu attrape une catastrophe. Les
 * deux sont necessaires, aucun des deux ne suffit.
 *
 * Usage :
 *   node scripts/measure-perf.mjs            # mesure et compare
 *   node scripts/measure-perf.mjs --update   # mesure et reecrit la reference
 *   node scripts/measure-perf.mjs --selftest # verifie que la garde echoue quand elle doit
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const baselinePath = resolve(root, "docs/technical/perf-baseline.json");
const BUDGET_MS = 16;
const REGRESSION_LIMIT = 1.2;

/**
 * POURQUOI UN BUNDLE ET PAS UN IMPORT DIRECT DU .ts
 * Node sait retirer les types, mais il ne resout pas les imports relatifs sans extension
 * (`./rng`) utilises partout dans le moteur. Plutot que de renommer 60 imports pour un
 * script de mesure, on laisse esbuild (deja present via Vite) produire un module unique
 * dans .cache/, hors versionnement.
 */
const cacheDir = resolve(root, ".cache");
mkdirSync(cacheDir, { recursive: true });
const bundlePath = resolve(cacheDir, "perf-engine.mjs");
const { build } = await import("esbuild");
await build({
  entryPoints: [resolve(root, "src/engine/index.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node22",
  outfile: bundlePath,
  logLevel: "error",
});

const { createDefaultFitnessCache, createSimulation, stepGeneration, PRESETS } = await import(
  `file://${bundlePath}`
);

/** Mesure le cout moyen d'une generation pour une taille de population donnee. */
export function measure(generations = 60, individuals = 2000) {
  const config = { ...PRESETS[0].config, individualsPerDeme: individuals, generations };
  let state = createSimulation(config);
  const cache = createDefaultFitnessCache();

  // Une generation a blanc : le premier pas paie le remplissage des caches (JIT inclus).
  state = stepGeneration(state, { cache });

  const start = process.hrtime.bigint();
  for (let index = 0; index < generations; index += 1) state = stepGeneration(state, { cache });
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;

  return {
    individuals,
    generations,
    msPerGeneration: Number((elapsedMs / generations).toFixed(3)),
    msTotal: Number(elapsedMs.toFixed(1)),
    generation: state.generation,
  };
}

/** La garde, separable du calcul pour etre testee. */
export function check(current, baseline, budget = BUDGET_MS, limit = REGRESSION_LIMIT) {
  const problems = [];
  if (current.msPerGeneration > budget) {
    problems.push(
      `budget depasse : ${current.msPerGeneration} ms par generation pour ${current.individuals} individus (budget ${budget} ms)`
    );
  }
  if (baseline && current.msPerGeneration > baseline.msPerGeneration * limit) {
    problems.push(
      `regression : ${current.msPerGeneration} ms contre ${baseline.msPerGeneration} ms en reference, soit x${(
        current.msPerGeneration / baseline.msPerGeneration
      ).toFixed(2)} (limite x${limit})`
    );
  }
  return problems;
}

function selftest() {
  const cases = [
    { name: "budget depasse", current: { msPerGeneration: 20, individuals: 2000 }, baseline: null, expect: true },
    { name: "regression x1.5", current: { msPerGeneration: 15, individuals: 2000 }, baseline: { msPerGeneration: 10 }, expect: true },
    { name: "stable", current: { msPerGeneration: 10.5, individuals: 2000 }, baseline: { msPerGeneration: 10 }, expect: false },
    { name: "plus rapide", current: { msPerGeneration: 6, individuals: 2000 }, baseline: { msPerGeneration: 10 }, expect: false },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const problems = check(testCase.current, testCase.baseline);
    const failed = problems.length > 0;
    const ok = failed === testCase.expect;
    if (!ok) failures += 1;
    console.log(`${ok ? "OK  " : "ECHEC"} ${testCase.name} -> ${problems.length === 0 ? "accepte" : problems[0]}`);
  }
  console.log(failures === 0 ? "autotest : 4/4" : `autotest : ${failures} echec(s)`);
  process.exit(failures === 0 ? 0 : 1);
}

const args = new Set(process.argv.slice(2));
if (args.has("--selftest")) selftest();

const current = measure();
current.measuredAt = new Date().toISOString();
current.node = process.version;
current.cpu = (await import("node:os")).cpus()[0]?.model ?? "inconnu";

const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : null;
const problems = check(current, baseline);

console.log(
  `mesure : ${current.msPerGeneration} ms par generation (${current.individuals} individus, ${current.generations} generations, ${current.cpu})`
);
if (baseline) console.log(`reference : ${baseline.msPerGeneration} ms (mesuree le ${baseline.measuredAt})`);

if (args.has("--update")) {
  writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`reference ecrite : ${baselinePath}`);
  process.exit(0);
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`ECHEC : ${problem}`);
  process.exit(1);
}
console.log(`OK : sous le budget de ${BUDGET_MS} ms et sans regression`);
