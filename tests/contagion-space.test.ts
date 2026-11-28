import { describe, expect, it } from "vitest";

import { createEpidemic, runEpidemic, stepEpidemic } from "../src/engine/index";
import type { EpidemicConfig } from "../src/engine/index";

/**
 * L'espace change la FORME de l'epidemie : avec un voisinage, la contagion avance de proche
 * en proche et la distance MAXIMALE atteinte croit ; sans espace, les cas apparaissent partout
 * des les premiers jours.
 *
 * POURQUOI LA DISTANCE MAXIMALE ET PAS LA MOYENNE
 * La moyenne mesuree sur les infectes BAISSE quand l'onde remplit l'espace (les cas anciens
 * guerissent, il ne reste que le front). Mesure faite : 48 puis 35, ce qui donnerait
 * l'impression que l'onde recule. La distance maximale, elle, ne peut que croitre : c'est le
 * bon indicateur d'une progression.
 */
const base: EpidemicConfig = {
  seed: 4,
  population: 1600,
  initialInfected: 1,
  contactsPerDay: 6,
  transmission: 0.25,
  infectiousDays: 10,
  days: 200,
};

function origin(state: ReturnType<typeof createEpidemic>): number {
  return state.history[0] ? state.health.findIndex((value) => value === 1) : 0;
}

function maxDistance(state: ReturnType<typeof createEpidemic>, originIndex: number): number {
  const columns = Math.max(1, Math.ceil(Math.sqrt(state.config.population)));
  const originX = originIndex % columns;
  const originY = Math.floor(originIndex / columns);
  let max = 0;
  for (let index = 0; index < state.health.length; index += 1) {
    if (state.health[index] !== 1) continue;
    const x = index % columns;
    const y = Math.floor(index / columns);
    max = Math.max(max, Math.hypot(x - originX, y - originY));
  }
  return max;
}

describe("contagion dans l'espace", () => {
  it("refuse un voisinage absurde", () => {
    expect(() => createEpidemic({ ...base, space: { neighbourhood: 0 } })).toThrow(/voisinage/);
    expect(() => createEpidemic({ ...base, space: { neighbourhood: 40 } })).toThrow(/voisinage/);
  });

  it("ne se contamine jamais soi-meme", () => {
    const state = createEpidemic({ ...base, space: { neighbourhood: 2 } });
    const neighbours = state.neighbours!;
    for (let index = 0; index < neighbours.length; index += 1) {
      expect(neighbours[index]).not.toContain(index);
    }
  });

  it("avance de proche en proche : la distance maximale croit", () => {
    const config: EpidemicConfig = { ...base, space: { neighbourhood: 1 }, transmission: 0.5, days: 60 };
    let state = createEpidemic(config);
    const originIndex = origin(state);

    let early = 0;
    let guard = 0;
    while (early === 0 && guard < 200) {
      state = stepEpidemic(state);
      early = maxDistance(state, originIndex);
      guard += 1;
    }
    for (let index = 0; index < 30; index += 1) state = stepEpidemic(state);
    const later = maxDistance(state, originIndex);

    expect(guard).toBeLessThan(200);
    expect(early).toBeGreaterThan(0);
    expect(later).toBeGreaterThan(early);
  });

  it("sans espace, les cas apparaissent loin des le debut", () => {
    const config: EpidemicConfig = { ...base, transmission: 0.5, days: 60 };
    let state = createEpidemic(config);
    const originIndex = origin(state);
    const columns = Math.max(1, Math.ceil(Math.sqrt(config.population)));
    const diagonal = Math.hypot(columns, columns);

    // Un seul pas suffit a infecter des hotes tres loin du foyer.
    state = stepEpidemic(state);
    expect(maxDistance(state, originIndex)).toBeGreaterThan(diagonal * 0.2);
  });

  it("reste deterministe, avec et sans espace", () => {
    expect(runEpidemic({ ...base, space: { neighbourhood: 2 } }).history).toEqual(
      runEpidemic({ ...base, space: { neighbourhood: 2 } }).history
    );
    expect(runEpidemic(base).history).toEqual(runEpidemic(base).history);
  });

  it("donne une epidemie plus lente avec un voisinage serre", () => {
    const local = runEpidemic({ ...base, space: { neighbourhood: 1 }, days: 60 });
    const global = runEpidemic({ ...base, days: 60 });
    const localPeak = Math.max(...local.history.map((day) => day.infected));
    const globalPeak = Math.max(...global.history.map((day) => day.infected));

    expect(localPeak).toBeLessThan(globalPeak);
  });
});
