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

/**
 * Etalon de charge : un travail CPU fixe, mesure dans la MEME execution que la performance.
 *
 * POURQUOI UN ETALON
 * Une mesure absolue depend de la charge de la machine : sur un poste occupe (navigateur, IDE,
 * runner de CI), les memes 1,6 ms deviennent 3,4 ms et la garde crie a la regression. Mesure
 * faite le 2026-11-28 : le code etait inchange (A/B sans ecart mesurable) et la mesure avait
 * double. Un etalon divise par la charge : si tout ralentit ensemble, le rapport reste stable.
 */
export function calibrate(iterations = 4_000_000) {
  const start = process.hrtime.bigint();
  let accumulator = 1;
  for (let index = 0; index < iterations; index += 1) {
    // Suite lineaire congruente : dependante du CPU, stable entre machines, impossible a
    // optimiser par le compilateur (l'accumulateur est utilise ensuite).
    accumulator = (accumulator * 1103515245 + 12345) % 2147483648;
  }
  const elapsed = Number(process.hrtime.bigint() - start) / 1e6;
  return { ms: Number(elapsed.toFixed(3)), checksum: accumulator };
}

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

  const calibration = calibrate();
  const msPerGeneration = Number((elapsedMs / generations).toFixed(3));
  return {
    individuals,
    generations,
    msPerGeneration,
    msTotal: Number(elapsedMs.toFixed(1)),
    generation: state.generation,
    calibrationMs: calibration.ms,
    checksum: calibration.checksum,
    // Mesure normalisee : la performance rapportee a l'etalon de la meme execution.
    normalised: Number((msPerGeneration / calibration.ms).toFixed(4)),
  };
}

/**
 * La garde, separable du calcul pour etre testee.
 *
 * POURQUOI LA COMPARAISON A LA REFERENCE EST CONDITIONNELLE
 * La reference est mesuree sur UNE machine. Dans un conteneur (CI Forgejo), le meme code mesure
 * 3,3 ms au lieu de 1,6 ms : le rapport x1,99 ressemble a une regression alors que c'est un
 * autre environnement. Comparer une mesure de conteneur a une reference de poste produirait un
 * echec a chaque execution de la CI, donc une garde qu'on desactive - exactement ce qu'il ne faut
 * pas. La reference ne s'applique donc que si le processeur est le meme ; le budget absolu, lui,
 * s'applique partout.
 */
export function check(current, baseline, options = {}) {
  const budget = options.budget ?? BUDGET_MS;
  const limit = options.limit ?? REGRESSION_LIMIT;
  const sameMachine =
    options.sameMachine ?? (baseline ? (baseline.cpu ?? "inconnu") === (current.cpu ?? "inconnu") : false);
  const problems = [];
  if (current.msPerGeneration > budget) {
    problems.push(
      `budget depasse : ${current.msPerGeneration} ms par generation pour ${current.individuals} individus (budget ${budget} ms)`
    );
  }
  // La comparaison porte sur la mesure NORMALISEE quand les deux cotes ont un etalon : c'est
  // elle qui survit a une machine chargee. Sans etalon en reference (ancien format), on
  // n'invente pas de comparaison.
  if (baseline && sameMachine) {
    if (baseline.normalised !== undefined && current.normalised !== undefined) {
      const ratio = current.normalised / baseline.normalised;
      if (ratio > limit) {
        problems.push(
          `regression normalisee : ${current.normalised} contre ${baseline.normalised} en reference, soit x${ratio.toFixed(
            2
          )} (limite x${limit}) ; brut ${current.msPerGeneration} ms contre ${baseline.msPerGeneration} ms`
        );
      }
    } else if (current.msPerGeneration > baseline.msPerGeneration * limit) {
      // Reference d'ancien format (sans etalon) : on compare le brut, en le disant.
      problems.push(
        `regression (brut, reference sans etalon) : ${current.msPerGeneration} ms contre ${baseline.msPerGeneration} ms, soit x${(
          current.msPerGeneration / baseline.msPerGeneration
        ).toFixed(2)} (limite x${limit})`
      );
    }
  }
  return problems;
}

function selftest() {
  const sameCpu = { cpu: "CPU-A" };
  const cases = [
    { name: "budget depasse", current: { msPerGeneration: 20, individuals: 2000, ...sameCpu }, baseline: null, expect: true },
    { name: "regression x1.5", current: { msPerGeneration: 15, individuals: 2000, ...sameCpu }, baseline: { msPerGeneration: 10, ...sameCpu }, expect: true },
    { name: "stable", current: { msPerGeneration: 10.5, individuals: 2000, ...sameCpu }, baseline: { msPerGeneration: 10, ...sameCpu }, expect: false },
    { name: "plus rapide", current: { msPerGeneration: 6, individuals: 2000, ...sameCpu }, baseline: { msPerGeneration: 10, ...sameCpu }, expect: false },
    { name: "autre processeur : reference ignoree", current: { msPerGeneration: 3.3, individuals: 2000, cpu: "CPU-B" }, baseline: { msPerGeneration: 1.6, cpu: "CPU-A" }, expect: false },
    { name: "autre processeur mais budget depasse", current: { msPerGeneration: 20, individuals: 2000, cpu: "CPU-B" }, baseline: { msPerGeneration: 1.6, cpu: "CPU-A" }, expect: true },
    {
      name: "machine chargee : brut double, normalise stable",
      current: { msPerGeneration: 3.3, individuals: 2000, ...sameCpu, normalised: 0.05, calibrationMs: 66 },
      baseline: { msPerGeneration: 1.6, ...sameCpu, normalised: 0.05, calibrationMs: 32 },
      expect: false,
    },
    {
      name: "machine chargee mais vrai ralentissement normalise",
      current: { msPerGeneration: 3.3, individuals: 2000, ...sameCpu, normalised: 0.09, calibrationMs: 36 },
      baseline: { msPerGeneration: 1.6, ...sameCpu, normalised: 0.05, calibrationMs: 32 },
      expect: true,
    },
  ];
  let failures = 0;
  for (const testCase of cases) {
    const problems = check(testCase.current, testCase.baseline);
    const failed = problems.length > 0;
    const ok = failed === testCase.expect;
    if (!ok) failures += 1;
    console.log(`${ok ? "OK  " : "ECHEC"} ${testCase.name} -> ${problems.length === 0 ? "accepte" : problems[0]}`);
  }
  console.log(failures === 0 ? "autotest : 8/8" : `autotest : ${failures} echec(s)`);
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
console.log(
  `etalon : ${current.calibrationMs} ms pour 4 M d'iterations -> mesure normalisee ${current.normalised}`
);
if (baseline) {
  const sameMachine = (baseline.cpu ?? "inconnu") === (current.cpu ?? "inconnu");
  console.log(
    `reference : ${baseline.msPerGeneration} ms (mesuree le ${baseline.measuredAt} sur ${baseline.cpu}${
      sameMachine ? "" : " - processeur different, comparaison ignoree"
    })`
  );
}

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
