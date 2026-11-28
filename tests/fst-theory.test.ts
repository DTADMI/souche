import { describe, expect, it } from "vitest";

import { PRESETS, run } from "../src/engine/index";
import type { SoucheConfig } from "../src/engine/index";

/**
 * Verification theorique (V-01) : la structure attendue sous le modele en ilot.
 *
 * La theorie predit, a l'equilibre entre derive et migration,
 *     Fst ~ 1 / (1 + 4 Ne m)
 * Ce test ne verifie pas cette valeur absolue : il verifie sa FORME, c'est-a-dire comment
 * Fst se transforme quand on change Ne ou m. La raison est mesuree et documentee dans
 * docs/technical/verification-fst.md : le niveau absolu sort systematiquement 25 % plus bas
 * (estimateur et nombre fini de sous-populations), alors que les rapports suivent la
 * prediction a quelques pour cent.
 */
const base = PRESETS[0]!.config;

function equilibriumFst(overrides: Partial<SoucheConfig>): number {
  const state = run({
    ...base,
    seed: 3,
    demes: 10,
    loci: 8,
    mutationRate: 0.0005,
    selectionWidth: 0,
    optimum: [0],
    generations: 900,
    ...overrides,
  } as SoucheConfig);
  const tail = state.history.slice(-150).map((stats) => stats.fst);
  return tail.reduce((sum, value) => sum + value, 0) / tail.length;
}

const prediction = (ne: number, m: number): number => 1 / (1 + 4 * ne * m);

describe("structure attendue (modele en ilot)", () => {
  it("suit la forme de la prediction quand la taille efficace double", () => {
    // Meme migration, deux tailles : le RAPPORT des Fst doit suivre la theorie.
    const small = equilibriumFst({ individualsPerDeme: 50, migrationRate: 0.01 });
    const large = equilibriumFst({ individualsPerDeme: 100, migrationRate: 0.01 });
    const predicted = prediction(50, 0.01) / prediction(100, 0.01);

    expect(small / large).toBeGreaterThan(predicted * 0.85);
    expect(small / large).toBeLessThan(predicted * 1.15);
  });

  it("suit la forme de la prediction quand la migration quintuple", () => {
    const low = equilibriumFst({ individualsPerDeme: 50, migrationRate: 0.01 });
    const high = equilibriumFst({ individualsPerDeme: 50, migrationRate: 0.05 });
    const predicted = prediction(50, 0.01) / prediction(50, 0.05);

    expect(low / high).toBeGreaterThan(predicted * 0.8);
    expect(low / high).toBeLessThan(predicted * 1.2);
  });

  it("reste sous la valeur absolue predite, dans une bande stable", () => {
    // Le biais est mesure : rapport 0,74 a 0,84 sur quatre configurations. On borne la bande
    // pour attraper un changement d'estimateur, pas pour pretendre a la valeur exacte.
    const measured = equilibriumFst({ individualsPerDeme: 50, migrationRate: 0.01 });
    const expected = prediction(50, 0.01);

    expect(measured / expected).toBeGreaterThan(0.6);
    expect(measured / expected).toBeLessThan(0.95);
  });

  it("tend vers zero quand la migration devient enorme", () => {
    const high = equilibriumFst({ individualsPerDeme: 50, migrationRate: 0.5 });
    expect(high).toBeLessThan(0.05);
  });
});
