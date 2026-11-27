import { LIMITS } from "./limits";
import type { SoucheConfig } from "./types";
import { validateConfig } from "./validate";

/**
 * Lecture d'une configuration par fichier JSON, avec liste blanche de champs.
 *
 * POURQUOI UNE LISTE BLANCHE ET PAS UN CAST
 * `JSON.parse(...) as SoucheConfig` accepte n'importe quoi : un champ nomme
 * `__proto__` (meme inoffensif en JSON.parse), un `optimum` qui n'est pas un tableau,
 * une duree de 10^9 generations. Ici chaque champ est LU nommement, typé, puis la
 * configuration complete passe la validation du registre. Un fichier etranger ne peut
 * donc pas introduire un champ que le moteur ne connait pas.
 */
export interface ConfigImport {
  ok: boolean;
  config?: SoucheConfig;
  problems: string[];
}

function numberField(source: Record<string, unknown>, key: keyof SoucheConfig, problems: string[]): number {
  const value = source[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  problems.push(`${key} : nombre attendu`);
  return 0;
}

export function parseConfigJson(text: string, options: { bytes?: number } = {}): ConfigImport {
  const bytes = options.bytes ?? text.length;
  if (bytes > LIMITS["config.bytes"].value) {
    return {
      ok: false,
      problems: [
        `fichier : ${bytes} octets, ${LIMITS["config.bytes"].value} au maximum. Une configuration tient en moins de 1 Ko.`,
      ],
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    return { ok: false, problems: [`JSON illisible : ${(error as Error).message}`] };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, problems: ["racine : objet attendu"] };
  }

  const problems: string[] = [];
  const source = raw as Record<string, unknown>;
  const optimumRaw = source.optimum;
  const optimum =
    Array.isArray(optimumRaw) && optimumRaw.every((value) => typeof value === "number" && Number.isFinite(value))
      ? (optimumRaw as number[])
      : null;
  if (optimum === null) problems.push("optimum : tableau de nombres attendu");

  const config: SoucheConfig = {
    seed: numberField(source, "seed", problems),
    demes: numberField(source, "demes", problems),
    individualsPerDeme: numberField(source, "individualsPerDeme", problems),
    loci: numberField(source, "loci", problems),
    mutationRate: numberField(source, "mutationRate", problems),
    effectSize: numberField(source, "effectSize", problems),
    selectionWidth: numberField(source, "selectionWidth", problems),
    optimum: optimum ?? [],
    migrationRate: numberField(source, "migrationRate", problems),
    assortativeMating: numberField(source, "assortativeMating", problems),
    generations: numberField(source, "generations", problems),
  };

  const known = new Set(Object.keys(config));
  const ignored = Object.keys(source).filter((key) => !known.has(key));
  if (ignored.length > 0) {
    // Ce n'est pas une erreur : c'est signale, pour qu'un fichier qui contient un
    // mecanisme non implemente ne fasse pas croire qu'il est applique.
    problems.push(`champs ignores (aucun mecanisme ne les lit) : ${ignored.join(", ")}`);
  }

  const validation = validateConfig(config);
  const allProblems = [...problems, ...validation.problems];
  if (allProblems.length > 0) return { ok: false, problems: allProblems };

  return { ok: true, config, problems: [] };
}

export function serializeConfig(config: SoucheConfig): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}
