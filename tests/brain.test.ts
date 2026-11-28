import { describe, expect, it } from "vitest";

import {
  brainDecide,
  brainForward,
  brainSize,
  createBrain,
  createRng,
  crossoverBrains,
  mutateBrain,
  validateBrainShape,
} from "../src/engine/index";
import type { Brain } from "../src/engine/index";

const shape = { inputs: 2, hidden: 3, outputs: 2 };

/** Cerveau fabrique a la main : poids connus, decision previsible. */
function crafted(): Brain {
  const weights = new Float32Array(brainSize(shape));
  // Cachee : l'unite 0 recopie l'entree 0, l'unite 1 recopie l'entree 1, l'unite 2 est neutre.
  // Ordre du moteur : unite 0 = poids 0 et 1 ; unite 1 = poids 2 et 3 ; unite 2 = 4 et 5.
  weights[0] = 1; // unite 0 <- entree 0
  weights[3] = 1; // unite 1 <- entree 1
  // Biais de la cachee
  const hiddenBias = 2 * 3;
  weights.fill(0, hiddenBias, hiddenBias + 3);
  // Sorties : sortie 0 = cachee 0, sortie 1 = cachee 1
  const outputStart = hiddenBias + 3;
  weights[outputStart] = 1; // sortie 0 <- cachee 0
  weights[outputStart + 1] = 0;
  weights[outputStart + 2] = 0;
  weights[outputStart + 3] = 1; // sortie 1 <- cachee 1
  weights[outputStart + 4] = 0;
  weights[outputStart + 5] = 0;
  // Biais des sorties
  weights.fill(0, outputStart + 6, outputStart + 8);
  return { shape, weights };
}

describe("cerveau minimal", () => {
  it("refuse une forme absurde en nommant la borne", () => {
    expect(validateBrainShape(shape)).toEqual([]);
    expect(validateBrainShape({ inputs: 0, hidden: 2, outputs: 2 }).join(" ")).toContain("entrees");
    expect(validateBrainShape({ inputs: 2, hidden: 2, outputs: 1 }).join(" ")).toContain("sorties");
    expect(() => createBrain({ inputs: 2, hidden: 2, outputs: 1 }, createRng(1))).toThrow(/sorties/);
  });

  it("calcule la taille des poids", () => {
    expect(brainSize({ inputs: 2, hidden: 3, outputs: 2 })).toBe(2 * 3 + 3 + 3 * 2 + 2);
  });

  it("propage et decide selon les poids", () => {
    const brain = crafted();
    expect(brainForward(brain, [0.9, 0.1]).outputs[0]).toBeGreaterThan(brainForward(brain, [0.9, 0.1]).outputs[1]!);
    expect(brainDecide(brain, [0.9, 0.1])).toBe(0);
    // Entree 1 dominante : la decision bascule.
    expect(brainDecide(brain, [0.1, 0.9])).toBe(1);
  });

  it("refuse un nombre d'entrees incorrect", () => {
    expect(() => brainForward(crafted(), [1])).toThrow(/entrees attendues/);
  });

  it("est deterministe a graine egale", () => {
    const first = createBrain(shape, createRng(7));
    const again = createBrain(shape, createRng(7));
    expect([...first.weights]).toEqual([...again.weights]);
    expect(createBrain(shape, createRng(8)).weights[0]).not.toBe(first.weights[0]);
  });

  it("mute chaque poids et ne modifie pas le parent", () => {
    const brain = crafted();
    const before = [...brain.weights];
    const mutated = mutateBrain(brain, 0.5, createRng(3));

    expect([...brain.weights]).toEqual(before);
    expect(mutated.weights.length).toBe(brain.weights.length);
    expect([...mutated.weights]).not.toEqual(before);
  });

  it("herite par neurone : chaque bloc vient d'un seul parent", () => {
    const mother = crafted();
    const father = mutateBrain(crafted(), 5, createRng(11));
    const child = crossoverBrains(mother, father, createRng(5));

    // Bloc 0 (unite 0) : deux poids consecutifs, pris au meme parent.
    const fromMother = mother.weights[0] === child.weights[0] && mother.weights[1] === child.weights[1];
    const fromFather = father.weights[0] === child.weights[0] && father.weights[1] === child.weights[1];
    expect(fromMother || fromFather).toBe(true);
  });

  it("refuse de croiser des cerveaux de formes differentes", () => {
    const other = createBrain({ inputs: 3, hidden: 3, outputs: 2 }, createRng(2));
    expect(() => crossoverBrains(crafted(), other, createRng(1))).toThrow(/incompatibles/);
  });

  it("apprend une action par selection : un cerveau minimal peut etre faconne", () => {
    // Le test qui compte : deux actions, une seule recompensee. La selection doit faire
    // monter la frequence des cerveaux qui choisissent la bonne. Sans monde a brancher,
    // ce test prouve que le composant est reellement evolvable.
    const population = 60;
    const rng = createRng(21);
    let brains = Array.from({ length: population }, () => createBrain({ inputs: 2, hidden: 4, outputs: 2 }, rng));

    const reward = (decision: number): number => (decision === 0 ? 1 : 0);

    for (let generation = 0; generation < 40; generation += 1) {
      const scores = brains.map((brain) => reward(brainDecide(brain, [1, 0])) + reward(brainDecide(brain, [0.5, 0.2])));
      const total = scores.reduce((sum, value) => sum + value, 0);
      const next: Brain[] = [];
      for (let index = 0; index < population; index += 1) {
        let ticket = rng.next() * (total > 0 ? total : population);
        let chosen = 0;
        for (let cursor = 0; cursor < population; cursor += 1) {
          ticket -= total > 0 ? (scores[cursor] ?? 0) : 1;
          if (ticket <= 0) {
            chosen = cursor;
            break;
          }
        }
        next.push(mutateBrain(brains[chosen]!, 0.15, rng));
      }
      brains = next;
    }

    const correct = brains.filter((brain) => brainDecide(brain, [1, 0]) === 0).length;
    expect(correct / population).toBeGreaterThan(0.8);
  });
});
