import { describe, expect, it } from "vitest";

import { PRESETS, run } from "../src/engine/index";
import { baselineConfig, compareRuns } from "../src/app/lib/compare";
import { decodeShareLink, encodeShareLink, writeShareLink } from "../src/app/lib/share";

const config = PRESETS.find((preset) => preset.id === "selection")!.config;

describe("lien partageable", () => {
  it("fait un aller-retour sans perte", () => {
    const link = encodeShareLink(config);
    const decoded = decodeShareLink(link);
    expect(decoded.ok).toBe(true);
    expect(decoded.config).toEqual(config);
  });

  it("produce un fragment utilisable dans une URL", () => {
    const link = encodeShareLink(config);
    expect(link.startsWith("#c=")).toBe(true);
    // Un fragment ne doit contenir que des caracteres surs pour une URL.
    expect(link).toMatch(/^#c=[A-Za-z0-9_-]+$/);
  });

  it("refuse un lien abime en nommant la raison", () => {
    expect(decodeShareLink("#c=pas-du-base64").ok).toBe(false);
    expect(decodeShareLink("").problems[0]).toContain("sans configuration");
    const broken = encodeShareLink({ ...config, loci: 99 });
    const decoded = decodeShareLink(broken);
    expect(decoded.ok).toBe(false);
    expect(decoded.problems.join(" ")).toContain("locus");
  });

  it("n'ecrit rien hors du navigateur", () => {
    // Sans `window`, la fonction ne jette pas : elle ne fait rien.
    expect(() => writeShareLink(config)).not.toThrow();
  });
});

describe("comparaison a un temoin", () => {
  it("construit un temoin qui ne change qu'un mecanisme", () => {
    const baseline = baselineConfig(config, "selection");
    expect(baseline.selectionWidth).toBe(0);
    expect(baseline.mutationRate).toBe(config.mutationRate);
    expect(baseline.seed).toBe(config.seed);
    expect(baseline.generations).toBe(config.generations);
  });

  it("montre un ecart non nul quand la selection est retiree", () => {
    const comparison = compareRuns({ config, strip: "selection" });
    expect(comparison.chart.series).toHaveLength(2);
    expect(comparison.difference).not.toBe(0);
    // Avec selection, la population doit s'approcher de l'optimum : au-dessus du temoin.
    expect(comparison.finalMain).toBeGreaterThan(comparison.finalBaseline);
  });

  it("donne un ecart nul quand le mecanisme retire n'etait pas actif", () => {
    const neutral = { ...config, selectionWidth: 0 };
    const comparison = compareRuns({ config: neutral, strip: "selection" });
    expect(Math.abs(comparison.difference)).toBeLessThan(1e-9);
    expect(comparison.chart.series[0]!.points).toEqual(comparison.chart.series[1]!.points);
  });

  it("reste deterministe", () => {
    const first = compareRuns({ config, strip: "selection" });
    const again = compareRuns({ config, strip: "selection" });
    expect(again.chart).toEqual(first.chart);
    expect(again.difference).toBe(first.difference);
  });

  it("compare aussi la mutation et la migration", () => {
    for (const strip of ["mutation", "migration"] as const) {
      const comparison = compareRuns({ config, strip });
      expect(comparison.chart.series[1]!.label).toBe(`sans ${strip}`);
      expect(Number.isFinite(comparison.difference)).toBe(true);
    }
  });

  it("ne modifie pas l'etat de reference", () => {
    const before = JSON.stringify(config);
    run(config);
    compareRuns({ config, strip: "mutation" });
    expect(JSON.stringify(config)).toBe(before);
  });
});
