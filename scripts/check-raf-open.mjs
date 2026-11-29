#!/usr/bin/env node
// check-raf-open.mjs - garde du plan d'action (docs/action-plan.md).
//
// POURQUOI CE GARDE EXISTE
// Le RAF promet que « toute ligne ouverte porte sa RAISON ». Sans garde, une tache
// ouverte sans raison se lit comme une intention, et une ligne a la fois faite et
// ouverte se lit comme un oubli : deux facons de mentir au lecteur du plan.
//
// REGLES
//   1. Chaque ligne de tache a un identifiant unique.
//   2. Le statut est l'un de : ✅ (fait), ◐ (en cours), ☐ (ouvert).
//   3. Une ligne ouverte (☐ ou ◐) porte une raison non vide (ni « - », ni « a definir »).
//   4. Une ligne ne peut pas etre a la fois faite et ouverte.
//
// Usage :
//   node scripts/check-raf-open.mjs
//   node scripts/check-raf-open.mjs --self-test
import { readFileSync } from "node:fs";

const DONE = "✅";
const DOING = "◐";
const OPEN = "☐";
const STATUSES = new Set([DONE, DOING, OPEN]);

/** Une raison vide n'est pas une raison : un tiret ou « a definir » ne disent rien. */
function hasReason(cell) {
  const text = cell
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .trim();
  return text.length > 0 && text !== "-" && !/^a definir\.?$/iu.test(text);
}

function parse(markdown) {
  const rows = [];
  for (const line of markdown.split(/\r?\n/u)) {
    if (!line.startsWith("|")) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 5) continue;
    const [id, task, reason, artifact, statusRaw] = cells;
    if (id === "ID" || /^-+$/u.test(id)) continue;
    const status = statusRaw.replace(/\s+/gu, "");
    if (!/^P\d+-\d+$/u.test(id) && !/^[RV]-\d+$/u.test(id)) continue;
    const symbols = [DONE, DOING, OPEN].filter((symbol) => status.includes(symbol));
    rows.push({ id, task, reason, artifact, status, symbols });
  }
  return rows;
}

function check(markdown) {
  const problems = [];
  const rows = parse(markdown);
  if (rows.length === 0) {
    problems.push("aucune ligne de tache reconnue : le format du tableau a change");
  }

  const seen = new Set();
  for (const row of rows) {
    if (seen.has(row.id)) problems.push(`${row.id}: identifiant en double`);
    seen.add(row.id);

    if (row.symbols.length !== 1) {
      problems.push(`${row.id}: statut ambigu (« ${row.status} ») - un seul de ${DONE} ${DOING} ${OPEN} attendu`);
      continue;
    }
    const status = row.symbols[0];
    if ((status === OPEN || status === DOING) && !hasReason(row.reason)) {
      problems.push(`${row.id}: ouvert sans raison - ecrire pourquoi, ou fermer la ligne`);
    }
    if (status === DONE && /ouvert|en attente|a faire/iu.test(row.reason)) {
      problems.push(`${row.id}: marque fait mais sa raison parle encore d'une tache ouverte`);
    }
  }
  return problems;
}

const selfTest = process.argv.includes("--self-test");
if (selfTest) {
  const cases = [
    ["ligne ouverte avec raison", "| P1-01 | t | attente | - | ☐ |", 0],
    ["ligne ouverte sans raison", "| P1-01 | t | - | - | ☐ |", 1],
    ["ligne faite et ouverte", "| P1-01 | t | | - | ✅ ☐ |", 1],
    ["identifiant en double", "| P1-01 | t | | - | ✅ |\n| P1-01 | t | | - | ✅ |", 1],
    ["tableau vide", "rien", 1],
  ];
  let failures = 0;
  for (const [label, markdown, expected] of cases) {
    const problems = check(markdown);
    if (problems.length !== expected) {
      failures += 1;
      console.error(`ECHEC autotest « ${label} » : ${problems.length} probleme(s), attendu ${expected}`);
    }
  }
  if (failures > 0) process.exit(1);
  console.log(`autotest : ${cases.length}/${cases.length}`);
  process.exit(0);
}

const path = new URL("../docs/action-plan.md", import.meta.url);
const problems = check(readFileSync(path, "utf8"));
if (problems.length > 0) {
  console.error(`Plan d'action : ${problems.length} probleme(s)`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(`Plan d'action : ${parse(readFileSync(path, "utf8")).length} tache(s), toutes conformes.`);
