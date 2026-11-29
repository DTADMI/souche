import { validateConfig } from "../../engine/validate";
import type { ChartSpec } from "../../engine/charts";
import type { SoucheConfig } from "../../engine/types";

/**
 * Sorties de fichier : les memes donnees que les graphiques, dans un format que le
 * tableur lit sans interpreteur.
 *
 * POURQUOI FORMAT LONG (graphique, serie, x, y)
 * Un format large (une colonne par serie) ne represente pas un nuage de points ni deux
 * series de longueurs differentes sans ajouter de cases vides, qu'un tableur lit comme
 * des zeros. Le format long accepte toutes les formes de graphique sans mensonge.
 */
export function escapeCsvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function chartsToCsv(charts: ChartSpec[]): string {
  const lines = ["chart,series,x,y"];
  for (const chart of charts) {
    for (const item of chart.series) {
      for (const point of item.points) {
        lines.push(
          [chart.id, item.label, formatCsvNumber(point.x), formatCsvNumber(point.y)].map(escapeCsvField).join(",")
        );
      }
    }
  }
  return `${lines.join("\n")}\n`;
}

/**
 * Nombre au format d'echange : point decimal, pas de separateur de milliers.
 * Un tableur configure en francais relira « 1.5 » ; il ne relira jamais « 1,5 » ecrit
 * avec une virgule dans un fichier dont le separateur est aussi la virgule.
 */
export function formatCsvNumber(value: number): string {
  if (!Number.isFinite(value)) return "";
  return String(Number(value.toFixed(6)));
}

export function configToJson(config: SoucheConfig): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

export interface ConfigParseResult {
  ok: boolean;
  config?: SoucheConfig;
  problems: string[];
}

/**
 * Lecture d'une configuration venue d'un fichier.
 *
 * POURQUOI ON NE FAIT PAS CONFIANCE AU FICHIER
 * Une configuration est executee : une valeur hors borne produit une simulation absurde,
 * pas une erreur. Chaque champ est donc lu, type et valide, et le refus nomme la borne.
 */
export function parseConfigJson(text: string): ConfigParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    return { ok: false, problems: [`JSON illisible : ${error instanceof Error ? error.message : "format invalide"}`] };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, problems: ["le fichier doit contenir un objet de configuration"] };
  }
  const source = raw as Record<string, unknown>;

  const numbers = [
    "seed",
    "demes",
    "individualsPerDeme",
    "loci",
    "mutationRate",
    "effectSize",
    "selectionWidth",
    "migrationRate",
    "assortativeMating",
    "generations",
  ] as const;
  const problems: string[] = [];
  const partial: Record<string, number> = {};
  for (const field of numbers) {
    const value = source[field];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      problems.push(`${field} : nombre attendu`);
      continue;
    }
    partial[field] = value;
  }

  const optimumRaw = source.optimum;
  const optimum =
    Array.isArray(optimumRaw) && optimumRaw.every((value) => typeof value === "number" && Number.isFinite(value))
      ? (optimumRaw as number[])
      : typeof optimumRaw === "number" && Number.isFinite(optimumRaw)
        ? [optimumRaw]
        : undefined;
  if (!optimum) problems.push("optimum : nombre ou liste de nombres attendue");

  if (problems.length > 0 || !optimum) return { ok: false, problems };

  const config = { ...(partial as unknown as SoucheConfig), optimum };
  const validation = validateConfig(config);
  if (!validation.ok) return { ok: false, problems: validation.problems };
  return { ok: true, config, problems: [] };
}

/** Telecharge un blob deja construit (video, image) : meme chemin que le texte. */
export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Declenche un telechargement, sans dependance et sans requete. */
export function downloadText(name: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Revoquer immediatement annule le telechargement dans certains navigateurs.
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
