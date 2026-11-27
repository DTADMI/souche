import { describe, expect, it } from "vitest";

import { PRESETS } from "../src/engine/index";
import { chartsForRun, run } from "../src/engine/index";
import { chartsToCsv, configToJson, escapeCsvField, formatCsvNumber, parseConfigJson } from "../src/app/lib/export";

const config = PRESETS[0]!.config;

describe("CSV", () => {
  it("protege les champs contenant une virgule, un guillemet ou un saut de ligne", () => {
    expect(escapeCsvField("a,b")).toBe('"a,b"');
    expect(escapeCsvField('il dit "oui"')).toBe('"il dit ""oui"""');
    expect(escapeCsvField("ligne\nsuivante")).toBe('"ligne\nsuivante"');
    expect(escapeCsvField("simple")).toBe("simple");
  });

  it("ecrit un point decimal, jamais une virgule", () => {
    expect(formatCsvNumber(1.5)).toBe("1.5");
    expect(formatCsvNumber(0.1 + 0.2)).toBe("0.3");
    expect(formatCsvNumber(Number.NaN)).toBe("");
  });

  it("produit une ligne par point et par serie, avec l'en-tete", () => {
    const csv = chartsToCsv(chartsForRun(run({ ...config, generations: 3 })));
    const lines = csv.trim().split("\n");

    expect(lines[0]).toBe("chart,series,x,y");
    expect(lines.length).toBeGreaterThan(4);
    for (const line of lines.slice(1)) {
      expect(line.split(",").length).toBe(4);
    }
  });
});

describe("configuration", () => {
  it("fait un aller-retour sans perte", () => {
    const parsed = parseConfigJson(configToJson(config));
    expect(parsed.ok).toBe(true);
    expect(parsed.config).toEqual(config);
  });

  it("refuse un JSON illisible en nommant la raison", () => {
    const parsed = parseConfigJson("{ pas du json");
    expect(parsed.ok).toBe(false);
    expect(parsed.problems[0]).toContain("JSON illisible");
  });

  it("refuse un champ manquant ou mal type", () => {
    const parsed = parseConfigJson(JSON.stringify({ ...config, loci: "huit" }));
    expect(parsed.ok).toBe(false);
    expect(parsed.problems.join(" ")).toContain("loci : nombre attendu");
  });

  it("refuse une valeur hors borne et cite la borne", () => {
    const parsed = parseConfigJson(JSON.stringify({ ...config, individualsPerDeme: 1 }));
    expect(parsed.ok).toBe(false);
    expect(parsed.problems.join(" ")).toContain("individus par sous-population");
  });

  it("accepte un optimum scalaire comme une liste d'une valeur", () => {
    const parsed = parseConfigJson(JSON.stringify({ ...config, optimum: 0.5 }));
    expect(parsed.ok).toBe(true);
    expect(parsed.config?.optimum).toEqual([0.5]);
  });

  it("ignore les champs inconnus au lieu de les propager", () => {
    const parsed = parseConfigJson(JSON.stringify({ ...config, pirate: true }));
    expect(parsed.ok).toBe(true);
    expect(Object.keys(parsed.config ?? {})).not.toContain("pirate");
  });
});
