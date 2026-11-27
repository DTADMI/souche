#!/usr/bin/env tsx
import { writeFileSync } from "node:fs";

import { PRESETS, computeStats, createObserver, presetById, run, validateConfig } from "../engine/index";

/**
 * Demonstration en ligne de commande : elle sert de preuve que le moteur tourne
 * sans interface. Usage : pnpm demo [id-de-scenario]
 */
const requested = process.argv[2];
const preset = requested ? presetById(requested) : PRESETS[0];

if (!preset) {
  console.error(`Scenario inconnu : ${requested ?? "(aucun)"}`);
  console.error(`Disponibles : ${PRESETS.map((item) => item.id).join(", ")}`);
  process.exit(1);
}

const check = validateConfig(preset.config);
if (!check.ok) {
  console.error("Configuration refusee :");
  for (const problem of check.problems) console.error(` - ${problem}`);
  process.exit(1);
}

console.log(`\n${preset.label} (${preset.id})`);
console.log(preset.description);
console.log(
  `\n${preset.config.demes} sous-population(s) x ${preset.config.individualsPerDeme} individus, ${preset.config.loci} locus, ${preset.config.generations} generations\n`
);

const observer = createObserver();
const state = run(preset.config, { observer });
const header = ["generation", "phenotype_moyen", "variance", "het_attendue", "het_observee", "fst", "fixations", "fitness"];
console.log(header.join("\t"));

const step = Math.max(1, Math.floor(state.history.length / 12));
for (const stats of state.history) {
  if (stats.generation % step !== 0 && stats.generation !== state.history.length - 1) continue;
  console.log(
    [
      String(stats.generation).padStart(8),
      stats.meanPhenotype.toFixed(3).padStart(10),
      stats.variancePhenotype.toFixed(3).padStart(9),
      stats.expectedHeterozygosity.toFixed(4).padStart(11),
      stats.observedHeterozygosity.toFixed(4).padStart(11),
      stats.fst.toFixed(4).padStart(7),
      String(stats.fixations).padStart(9),
    ].join("\t")
  );
}

const finalState = { ...state, generation: state.generation };
const finalStats = computeStats(finalState);
const rows = [
  [...header.slice(0, 7), "phenotype_deme_0"].join(","),
  ...state.history.map((stats) =>
    [
      stats.generation,
      stats.meanPhenotype.toFixed(5),
      stats.variancePhenotype.toFixed(5),
      stats.expectedHeterozygosity.toFixed(5),
      stats.observedHeterozygosity.toFixed(5),
      stats.fst.toFixed(5),
      stats.fixations,
      (stats.perDeme[0] ?? 0).toFixed(5),
    ].join(",")
  ),
];
const output = `out/${preset.id}.csv`;
writeFileSync(output, `${rows.join("\n")}\n`, "utf8");

const summary = observer.summary();
console.log(
  `\nExtinction : ${state.individuals.length === 0 ? "oui" : "non"} | phenotype final ${finalStats.meanPhenotype.toFixed(3)} | generations ${state.generation}`
);
console.log(
  `Cout : ${summary.totalMs} ms au total, ${summary.meanMsPerGeneration} ms par generation, pic ${summary.maxMsPerGeneration} ms`
);
console.log(`Empreinte d'etat : ${summary.finalDigest} (reproductible avec la meme graine)`);
console.log(`Donnees : ${output}\n`);
