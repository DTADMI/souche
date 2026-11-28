import { LIMITS } from "./limits";
import { createRng, type Rng } from "./rng";

/**
 * Cerveau minimal : un reseau a une couche cachee, herite et mutable.
 *
 * POURQUOI UN RESEAU SEPARE DU MONDE
 * Un cerveau ne « sait » rien faire : il transforme des entrees en sorties. Le monde decide
 * ce que les entrees signifient et ce que les sorties declenchent. Garder les deux separes
 * permet de tester le cerveau sans monde (forme, mutation, decision) et de brancher
 * plusieurs mondes dessus sans reecrire le reseau.
 *
 * CE QUE CE MODULE N'EST PAS
 * Pas d'apprentissage en vie : les poids sont **hereditaires**, pas ajustes par experience.
 * C'est le choix du corpus (un cerveau mutant, selectionne par ses consequences), et il est
 * declare : un modele qui apprendrait en vie repondrait a une autre question.
 */

export interface BrainShape {
  inputs: number;
  hidden: number;
  outputs: number;
}

export interface Brain {
  shape: BrainShape;
  /**
   * Poids dans l'ordre : entrees -> cachee (inputs x hidden), biais de la cachee (hidden),
   * cachee -> sorties (hidden x outputs), biais des sorties (outputs).
   */
  weights: Float32Array;
}

const MAX_UNITS = 64;

export function brainSize(shape: BrainShape): number {
  return shape.inputs * shape.hidden + shape.hidden + shape.hidden * shape.outputs + shape.outputs;
}

export function validateShape(shape: BrainShape): string[] {
  const problems: string[] = [];
  const check = (ok: boolean, message: string): void => {
    if (!ok) problems.push(message);
  };
  check(Number.isInteger(shape.inputs) && shape.inputs >= 1 && shape.inputs <= MAX_UNITS, `entrees : entier de 1 a ${MAX_UNITS}`);
  check(Number.isInteger(shape.hidden) && shape.hidden >= 1 && shape.hidden <= MAX_UNITS, `cachee : entier de 1 a ${MAX_UNITS}`);
  check(Number.isInteger(shape.outputs) && shape.outputs >= 2 && shape.outputs <= MAX_UNITS, `sorties : entier de 2 a ${MAX_UNITS}`);
  check(
    brainSize(shape) <= LIMITS["population.max"].value,
    `poids : ${brainSize(shape)} depasse la borne de ${LIMITS["population.max"].value}`
  );
  return problems;
}

export function createBrain(shape: BrainShape, rng: Rng, scale = 1): Brain {
  const problems = validateShape(shape);
  if (problems.length > 0) throw new Error(`Forme de cerveau refusee : ${problems.join(" ; ")}`);
  const weights = new Float32Array(brainSize(shape));
  for (let index = 0; index < weights.length; index += 1) {
    weights[index] = (rng.next() * 2 - 1) * scale;
  }
  return { shape, weights };
}

export interface Activation {
  hidden: number[];
  outputs: number[];
}

/** Propagation avant : tanh sur la couche cachee, sorties lineaires (argmax ensuite). */
export function brainForward(brain: Brain, inputs: number[]): Activation {
  const { inputs: inputCount, hidden: hiddenCount, outputs: outputCount } = brain.shape;
  if (inputs.length !== inputCount) {
    throw new Error(`Cerveau : ${inputCount} entrees attendues, ${inputs.length} recues`);
  }
  const hidden: number[] = [];
  let cursor = 0;
  for (let unit = 0; unit < hiddenCount; unit += 1) {
    let sum = 0;
    for (let input = 0; input < inputCount; input += 1) {
      sum += (brain.weights[cursor + input] ?? 0) * (inputs[input] ?? 0);
    }
    cursor += inputCount;
    hidden.push(Math.tanh(sum + (brain.weights[inputCount * hiddenCount + unit] ?? 0)));
  }

  const outputs: number[] = [];
  const firstOutputWeight = inputCount * hiddenCount + hiddenCount;
  for (let unit = 0; unit < outputCount; unit += 1) {
    let sum = 0;
    for (let source = 0; source < hiddenCount; source += 1) {
      sum += (brain.weights[firstOutputWeight + source * outputCount + unit] ?? 0) * (hidden[source] ?? 0);
    }
    outputs.push(sum + (brain.weights[firstOutputWeight + hiddenCount * outputCount + unit] ?? 0));
  }
  return { hidden, outputs };
}

/** Decision : la sortie la plus forte. Les sorties sont des actions, pas des valeurs. */
export function brainDecide(brain: Brain, inputs: number[]): number {
  const { outputs } = brainForward(brain, inputs);
  let best = 0;
  for (let index = 1; index < outputs.length; index += 1) {
    if ((outputs[index] ?? 0) > (outputs[best] ?? 0)) best = index;
  }
  return best;
}

/** Mutation : chaque poids bouge d'un bruit gaussien d'ecart-type `sigma`. */
export function mutateBrain(brain: Brain, sigma: number, rng: Rng): Brain {
  if (sigma <= 0) return { shape: brain.shape, weights: new Float32Array(brain.weights) };
  const weights = new Float32Array(brain.weights.length);
  for (let index = 0; index < weights.length; index += 1) {
    weights[index] = (brain.weights[index] ?? 0) + rng.normal() * sigma;
  }
  return { shape: brain.shape, weights };
}

/**
 * Heritage : un poids sur deux vient de chaque parent, en bloc par neurone.
 *
 * POURQUOI PAR NEURONE ET PAS PAR POIDS
 * Un neurone est l'unite qui porte un sens (une entree pese, une sortie decide). Melanger
 * les poids un par un detruirait ce sens a chaque generation et rendrait la selection
 * incapable de conserver une fonction : c'est la version « recombinaison libre » d'un
 * cerveau, et elle produit du bruit hereditaire.
 */
export function crossoverBrains(mother: Brain, father: Brain, rng: Rng): Brain {
  if (mother.shape.hidden !== father.shape.hidden || mother.shape.inputs !== father.shape.inputs) {
    throw new Error("Cerveaux incompatibles : memes entrees et meme couche cachee attendues");
  }
  const weights = new Float32Array(mother.weights.length);
  const inputs = mother.shape.inputs;
  for (let unit = 0; unit < mother.shape.hidden; unit += 1) {
    const source = rng.next() < 0.5 ? mother : father;
    for (let input = 0; input < inputs; input += 1) {
      weights[unit * inputs + input] = source.weights[unit * inputs + input] ?? 0;
    }
  }
  const hiddenStart = inputs * mother.shape.hidden;
  const hiddenEnd = hiddenStart + mother.shape.hidden;
  for (let index = hiddenStart; index < hiddenEnd; index += 1) {
    weights[index] = rng.next() < 0.5 ? (mother.weights[index] ?? 0) : (father.weights[index] ?? 0);
  }
  for (let index = hiddenEnd; index < weights.length; index += 1) {
    weights[index] = rng.next() < 0.5 ? (mother.weights[index] ?? 0) : (father.weights[index] ?? 0);
  }
  return { shape: mother.shape, weights };
}

export function createBrainRng(seed: number): Rng {
  return createRng(seed);
}
