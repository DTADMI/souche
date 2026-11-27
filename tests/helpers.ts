import type { SoucheConfig } from "../src/engine/types";

/** Configuration de base : petite, rapide, explicite. */
export const baseConfig: SoucheConfig = {
  seed: 1,
  demes: 1,
  individualsPerDeme: 200,
  loci: 8,
  mutationRate: 0,
  effectSize: 0.25,
  selectionWidth: 0,
  optimum: [0],
  migrationRate: 0,
  assortativeMating: 0,
  generations: 50,
};

export function config(overrides: Partial<SoucheConfig> = {}): SoucheConfig {
  return { ...baseConfig, ...overrides };
}
