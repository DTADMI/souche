#!/usr/bin/env node
// check-security-headers.mjs - une seule politique, trois fichiers.
//
// POURQUOI CE GARDE EXISTE
// La CSP est ecrite trois fois : dans le plugin Vite (dev/preview), dans
// `public/_headers` (Netlify, Cloudflare, Caddy) et dans `vercel.json`. Trois copies
// divergent a la premiere edition, et la production garde alors une politique que le
// preview ne montre plus. Le test e2e ne voit que le preview ; ce garde compare les
// fichiers de production entre eux et verifie que le plugin porte les memes invariants.
import { readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);

function parseHeaders(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/u)) {
    const match = line.match(/^\s*([A-Za-z-]+):\s*(.+?)\s*$/u);
    if (match) map.set(match[1].toLowerCase(), match[2]);
  }
  return map;
}

function parseVercel(text) {
  const json = JSON.parse(text);
  const map = new Map();
  for (const rule of json.headers ?? []) {
    for (const header of rule.headers ?? []) {
      map.set(String(header.key).toLowerCase(), String(header.value));
    }
  }
  return map;
}

/** Les valeurs peuvent differer par l'ordre ou les espaces : on compare les directives. */
function directives(csp) {
  return new Set(
    csp
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => part.replace(/\s+/gu, " "))
  );
}

function compare(a, b, label) {
  const problems = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const left = a.get(key);
    const right = b.get(key);
    if (left === undefined || right === undefined) {
      problems.push(`${label}: ${key} present dans un fichier et absent de l'autre`);
      continue;
    }
    if (key === "content-security-policy") {
      const leftDirectives = directives(left);
      const rightDirectives = directives(right);
      for (const directive of leftDirectives) {
        if (!rightDirectives.has(directive)) problems.push(`${label}: directive absente « ${directive} »`);
      }
      for (const directive of rightDirectives) {
        if (!leftDirectives.has(directive)) problems.push(`${label}: directive en trop « ${directive} »`);
      }
      continue;
    }
    if (left !== right) problems.push(`${label}: ${key} differe (« ${left} » contre « ${right} »)`);
  }
  return problems;
}

const headers = parseHeaders(readFileSync(new URL("public/_headers", ROOT), "utf8"));
const vercel = parseVercel(readFileSync(new URL("vercel.json", ROOT), "utf8"));
const vite = readFileSync(new URL("vite.config.ts", ROOT), "utf8");

const problems = [];
problems.push(...compare(headers, vercel, "_headers / vercel.json"));

for (const required of ['"default-src \'self\'"', '"script-src \'self\'"', '"frame-ancestors \'none\'"', '"object-src \'none\'"']) {
  if (!vite.includes(required)) problems.push(`vite.config.ts: invariant absent ${required}`);
}
for (const key of ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"]) {
  if (!headers.has(key)) problems.push(`public/_headers: en-tete ${key} absent`);
}

if (process.argv.includes("--self-test")) {
  const a = new Map([["content-security-policy", "default-src 'self'; frame-ancestors 'none'"]]);
  const b = new Map([["content-security-policy", "default-src 'self'"]]);
  const c = new Map([["x-frame-options", "DENY"]]);
  const cases = [
    ["directive manquante", compare(a, b, "test").length, 1],
    ["cle manquante", compare(a, c, "test").length > 0, true],
    ["identiques", compare(a, a, "test").length, 0],
  ];
  let failures = 0;
  for (const [label, actual, expected] of cases) {
    if (actual !== expected) {
      failures += 1;
      console.error(`ECHEC autotest « ${label} » : ${actual}, attendu ${expected}`);
    }
  }
  if (failures > 0) process.exit(1);
  console.log(`autotest : ${cases.length}/${cases.length}`);
  process.exit(0);
}

if (problems.length > 0) {
  console.error(`En-tetes de securite : ${problems.length} probleme(s)`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(`En-tetes de securite : _headers, vercel.json et vite.config.ts sont alignes (${headers.size} en-tetes).`);
