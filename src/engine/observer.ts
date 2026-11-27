import type { SimulationState } from "./types";

/**
 * Observabilite : ce qui permet de dire, apres coup, ce que la simulation a fait et
 * combien elle a coute.
 *
 * Trois mesures seulement, et aucune telemetrie : duree par generation, evenements
 * (extinction, fixation complete), et une empreinte deterministe de l'etat qui sert
 * a prouver la reproductibilite entre deux machines.
 */
export interface ObserverSummary {
  generations: number;
  totalMs: number;
  meanMsPerGeneration: number;
  maxMsPerGeneration: number;
  extinctions: number;
  finalDigest: string;
  population: number;
}

export interface Observer {
  /** A appeler autour d'un pas de simulation. */
  record(generationMs: number, state: SimulationState): void;
  summary(): ObserverSummary;
}

/** FNV-1a 32 bits : courte, deterministe, sans dependance. */
export function digest(state: SimulationState): string {
  let hash = 0x811c9dc5;
  const mix = (byte: number): void => {
    hash ^= byte & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  };
  mix(state.generation & 0xff);
  mix((state.generation >>> 8) & 0xff);
  for (const individual of state.individuals) {
    mix(individual.deme);
    for (let index = 0; index < individual.genotype.length; index += 1) {
      mix(individual.genotype[index] ?? 0);
    }
  }
  return hash.toString(16).padStart(8, "0");
}

export function createObserver(): Observer {
  let generations = 0;
  let totalMs = 0;
  let maxMs = 0;
  let extinctions = 0;
  let current = "";

  return {
    record(generationMs, state) {
      generations += 1;
      totalMs += generationMs;
      maxMs = Math.max(maxMs, generationMs);
      if (state.individuals.length === 0) extinctions += 1;
      current = digest(state);
    },
    summary() {
      return {
        generations,
        totalMs: Math.round(totalMs * 100) / 100,
        meanMsPerGeneration: generations > 0 ? Math.round((totalMs / generations) * 100) / 100 : 0,
        maxMsPerGeneration: Math.round(maxMs * 100) / 100,
        extinctions,
        finalDigest: current,
        population: 0,
      };
    },
  };
}
