import { describe, expect, it } from "vitest";

import { SEMIS_PRESETS, colonyStats, createColony, stepColony, type ColonyConfig } from "../src/engine/colony";

const base: ColonyConfig = { ...SEMIS_PRESETS.meadow, width: 400, height: 260 };

function run(config: ColonyConfig, steps: number) {
  let state = createColony(config);
  for (let index = 0; index < steps; index += 1) state = stepColony(state, 0.12);
  return state;
}

describe("le semis", () => {
  it("est deterministe pour une meme graine", () => {
    const a = run({ ...base, seed: 42 }, 30);
    const b = run({ ...base, seed: 42 }, 30);
    expect(a.semis.map((semi) => [semi.x.toFixed(3), semi.y.toFixed(3), semi.hue.toFixed(3)])).toEqual(
      b.semis.map((semi) => [semi.x.toFixed(3), semi.y.toFixed(3), semi.hue.toFixed(3)])
    );
  });

  it("garde les creatures dans le cadre", () => {
    const state = run({ ...base, seed: 7, foodPerDay: 18 }, 200);
    for (const semi of state.semis) {
      expect(semi.x).toBeGreaterThanOrEqual(8);
      expect(semi.x).toBeLessThanOrEqual(base.width - 8);
      expect(semi.y).toBeGreaterThanOrEqual(8);
      expect(semi.y).toBeLessThanOrEqual(base.height - 8);
    }
  });

  it("ne depasse jamais le plafond de population", () => {
    const state = run({ ...base, seed: 3, foodPerDay: 60, maxPopulation: 40 }, 300);
    expect(state.semis.length).toBeLessThanOrEqual(40);
  });

  it("s'eteint quand il n'y a plus de graines", () => {
    const config: ColonyConfig = { ...base, seed: 9, foodPerDay: 0, initialEnergy: 4, maxAge: 40 };
    const state = run(config, 400);
    expect(state.semis.length).toBe(0);
    const stats = colonyStats(state);
    expect(stats.deaths).toBeGreaterThan(0);
  });

  it("produit des naissances quand la nourriture suffit", () => {
    const state = run({ ...base, seed: 5, foodPerDay: 40, mealsToReproduce: 2 }, 250);
    const stats = colonyStats(state);
    expect(stats.births).toBeGreaterThan(0);
    expect(stats.generation).toBeGreaterThan(0);
  });
});
