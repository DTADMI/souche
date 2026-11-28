import { describe, expect, it } from "vitest";

import { PRESETS, run } from "../src/engine/index";
import type { SoucheConfig } from "../src/engine/index";

/**
 * Verification theorique (V-02) : l'equilibre mutation-selection, q ~ mu/s.
 *
 * Ce test verifie la FORME (comment q varie avec mu et avec s), pas la valeur absolue : la
 * prediction suppose mutation unidirectionnelle, q petit et selection de viabilite simple,
 * alors que le modeur mute dans les deux sens et applique une cloche gaussienne. Les chiffres
 * mesures sont dans docs/technical/verification-mutation-selection.md.
 */
const base = PRESETS[0]!.config;

/** Coefficient de selection approche : perte de valeur selective d'un heterozygote. */
const selectionCoefficient = (effectSize: number, width: number): number =>
  1 - Math.exp(-(effectSize * effectSize) / (2 * width * width));

function equilibriumFrequency(overrides: Partial<SoucheConfig>): number {
  const state = run({
    ...base,
    seed: 9,
    demes: 1,
    individualsPerDeme: 2000,
    loci: 1,
    mutationRate: 0.005,
    effectSize: 1,
    selectionWidth: 0.8,
    optimum: [0],
    migrationRate: 0,
    generations: 600,
    ...overrides,
  } as SoucheConfig);
  return state.history[state.history.length - 1]!.alleleFrequencies[0] ?? 0;
}

describe("equilibre mutation-selection", () => {
  it("suit la forme 1/s : une selection plus forte abaisse q dans le rapport predit", () => {
    const weak = equilibriumFrequency({ effectSize: 0.5, selectionWidth: 0.8 });
    const strong = equilibriumFrequency({ effectSize: 1, selectionWidth: 0.8 });
    const predicted = selectionCoefficient(1, 0.8) / selectionCoefficient(0.5, 0.8);

    // Mesure : 0,0200 / 0,0073 = 2,74 ; prediction 0,542 / 0,177 = 3,05.
    expect(weak / strong).toBeGreaterThan(predicted * 0.8);
    expect(weak / strong).toBeLessThan(predicted * 1.2);
  });

  it("suit la forme lineaire en mu", () => {
    const low = equilibriumFrequency({ mutationRate: 0.0025 });
    const high = equilibriumFrequency({ mutationRate: 0.01 });

    // Mesure : 0,0043 et 0,0173, soit un rapport de 4,02 pour un facteur 4 en mu.
    expect(high / low).toBeGreaterThan(3.2);
    expect(high / low).toBeLessThan(4.8);
  });

  it("reste dans la bande du mu/s predit, sans y pretendre exactement", () => {
    const measured = equilibriumFrequency({});
    const s = selectionCoefficient(1, 0.8);
    const predicted = 0.005 / s;

    // Mesure : 0,0073 contre 0,0092 predit, soit 0,79. La bande sert a attraper un
    // changement de modele, pas a pretendre a une precision qui n'existe pas.
    expect(measured / predicted).toBeGreaterThan(0.6);
    expect(measured / predicted).toBeLessThan(1.2);
  });

  it("donne un equilibre tres bas : l'allele deletere reste rare", () => {
    expect(equilibriumFrequency({})).toBeLessThan(0.05);
  });
});
