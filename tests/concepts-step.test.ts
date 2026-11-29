import { describe, expect, it } from "vitest";

import { CONCEPTS, PRESETS, createSimulation, stepConcepts, stepGeneration } from "../src/engine/index";

const config = PRESETS[0]!.config;

describe("pas compose", () => {
  it("sans concept, se comporte comme le pas complet", () => {
    const a = createSimulation(config);
    const b = createSimulation(config);
    const composed = stepConcepts(a, {});
    const full = stepGeneration(b, {});
    expect(composed.generation).toBe(full.generation);
    expect(composed.individuals.length).toBe(full.individuals.length);
    expect(composed.history.length).toBe(full.history.length);
  });

  it("avance la generation avec un concept", () => {
    const state = createSimulation(config);
    const next = stepConcepts(state, { concepts: ["selection"] });
    expect(next.generation).toBe(state.generation + 1);
    expect(next.history.length).toBe(state.history.length + 1);
  });

  it("refuse un concept inconnu, en nommant les disponibles", () => {
    const state = createSimulation(config);
    expect(() => stepConcepts(state, { concepts: ["inconnu"] })).toThrow(/Concept inconnu/);
    expect(() => stepConcepts(state, { concepts: ["inconnu"] })).toThrow(/selection/);
  });

  it("expose le registre ferme des concepts", () => {
    expect(CONCEPTS.map((concept) => concept.id)).toEqual(["selection", "drift", "mutation", "migration", "reproduction"]);
  });
});
