import { describe, expect, it } from "vitest";

import { bob, eyeOffsets } from "../src/app/charts/motion";

describe("mouvement doux", () => {
  it("reste dans l'amplitude annoncee", () => {
    for (let time = 0; time < 6000; time += 37) {
      const sample = bob(time, 0.3);
      expect(Math.abs(sample.dy)).toBeLessThanOrEqual(1.5);
      expect(sample.scale).toBeGreaterThan(0.95);
      expect(sample.scale).toBeLessThan(1.05);
    }
  });

  it("est borne meme avec des entrees absurdes", () => {
    expect(bob(Number.NaN, 0)).toEqual({ dy: 0, scale: 1 });
    expect(bob(0, Number.POSITIVE_INFINITY)).toEqual({ dy: 0, scale: 1 });
  });

  it("revient a son point de depart apres une periode", () => {
    const start = bob(0, 0.7);
    const afterOnePeriod = bob(2600, 0.7);
    expect(afterOnePeriod.dy).toBeCloseTo(start.dy, 6);
    expect(afterOnePeriod.scale).toBeCloseTo(start.scale, 6);
  });

  it("donne deux yeux dans le disque, symetriques", () => {
    const eyes = eyeOffsets(10);
    expect(eyes).toHaveLength(2);
    expect(eyes[0]!.dx).toBeCloseTo(-eyes[1]!.dx, 9);
    for (const eye of eyes) {
      expect(Math.hypot(eye.dx, eye.dy) + eye.r).toBeLessThan(10);
    }
  });

  it("garde des yeux visibles meme sur une petite creature", () => {
    const eyes = eyeOffsets(2);
    for (const eye of eyes) {
      expect(eye.r).toBeGreaterThanOrEqual(0.6);
    }
  });
});
