#!/usr/bin/env node
/**
 * Valide les fichiers de workflow Forgejo.
 *
 * POURQUOI CETTE GARDE EXISTE
 * Un YAML invalide ne produit pas d'erreur visible : Forgejo n'enregistre simplement AUCUN run
 * pour le push, et rien ne le signale. Mesure du 2026-11-28 : une valeur `run:` non quotee
 * contenant « : » a rendu le fichier invalide, deux push n'ont rien declenche, et la CI
 * paraissait silencieuse plutot que cassee.
 *
 * Ce que le script verifie, dans cet ordre :
 *   1. le fichier est du YAML valide ;
 *   2. il declare `on` et au moins un job ;
 *   3. chaque job declare `runs-on` et des `steps` non vides ;
 *   4. chaque etape declare `uses` ou `run`.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

const root = new URL("..", import.meta.url).pathname;
const dir = join(root, ".forgejo/workflows");
if (!existsSync(dir)) {
  console.log("aucun workflow a verifier");
  process.exit(0);
}

const problems = [];
const files = readdirSync(dir).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"));
if (files.length === 0) problems.push("aucun fichier de workflow dans .forgejo/workflows");

for (const file of files) {
  const path = join(dir, file);
  let workflow;
  try {
    workflow = parse(readFileSync(path, "utf8"));
  } catch (error) {
    problems.push(`${file} : YAML invalide (${error.message.split("\n")[0]})`);
    continue;
  }
  if (!workflow || typeof workflow !== "object") {
    problems.push(`${file} : le fichier ne contient pas un objet`);
    continue;
  }
  // `on` est lu comme le booleen true par certains parseurs YAML 1.1 : on accepte les deux.
  if (!("on" in workflow) && !(true in workflow)) problems.push(`${file} : aucune section « on »`);
  const jobs = workflow.jobs ?? {};
  const names = Object.keys(jobs);
  if (names.length === 0) problems.push(`${file} : aucun job`);
  for (const name of names) {
    const job = jobs[name];
    if (!job || !job["runs-on"]) problems.push(`${file} / ${name} : « runs-on » manquant`);
    const steps = job?.steps ?? [];
    if (steps.length === 0) problems.push(`${file} / ${name} : aucune etape`);
    steps.forEach((step, index) => {
      if (!step || (!step.uses && !step.run)) problems.push(`${file} / ${name} / etape ${index + 1} : ni « uses » ni « run »`);
    });
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`ECHEC : ${problem}`);
  process.exit(1);
}
console.log(`OK : ${files.length} workflow(s) valide(s) (${files.join(", ")})`);
