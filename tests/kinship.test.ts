import { describe, expect, it } from "vitest";

import { GAME_PRESETS, createGame, createRng, relatedness, runGame, stepGame } from "../src/engine/index";
import type { GameConfig, GameState, Player } from "../src/engine/index";

const base = GAME_PRESETS.find((preset) => preset.id === "greenbeard")!.config;

/**
 * La regle de Hamilton se verifie sur deux choses : la parente se calcule juste, et l'aide
 * n'est donnee que si r x B > C. C'est le contraste avec le greenbeard, ou l'aide va au
 * signe et non au lien.
 */
const player = (id: number, extra: Partial<Player> = {}): Player => ({
  id,
  strategy: "altruiste",
  tag: 0,
  age: 0,
  ...extra,
});

describe("parente par pedigree", () => {
  it("donne 0,5 a des germains, 0,25 a des demi-germains, 0 sinon", () => {
    expect(relatedness(player(1, { mother: 5, father: 6 }), player(2, { mother: 5, father: 6 }))).toBe(0.5);
    expect(relatedness(player(1, { mother: 5, father: 6 }), player(2, { mother: 5, father: 7 }))).toBe(0.25);
    expect(relatedness(player(1, { mother: 5, father: 6 }), player(2, { mother: 8, father: 9 }))).toBe(0);
    expect(relatedness(player(1, { mother: 5 }), player(2, { mother: 8 }))).toBe(0);
  });

  it("cree des germains quand le pedigree est active", () => {
    const state = runGame({ ...base, kinship: true, population: 60, generations: 6 });
    const byMother = new Map<number, number[]>();
    for (const individual of state.players) {
      if (individual.mother === undefined) continue;
      byMother.set(individual.mother, [...(byMother.get(individual.mother) ?? []), individual.id]);
    }
    const siblings = [...byMother.values()].some((group) => group.length > 1);
    expect(siblings).toBe(true);
  });
});

describe("regle de Hamilton", () => {
  /** Deux individus seuls : le gain moyen dit si l'aide a eu lieu. */
  function pairPayoff(config: GameConfig, a: Player, b: Player): number {
    const state: GameState = {
      config: { ...config, population: 2, rounds: 1 },
      rng: createRng(1),
      generation: 0,
      players: [a, b],
      nextId: 3,
      history: [],
    };
    const next = stepGame(state);
    return next.history[next.history.length - 1]!.meanPayoff;
  }

  const config: GameConfig = {
    ...base,
    population: 2,
    rounds: 1,
    kinship: true,
    altruismCost: 1,
    altruismBenefit: 3,
    tagMutation: 0,
  };

  it("aide un germain quand r x B depasse C", () => {
    // r = 0,5 ; B = 3 ; C = 1 -> 1,5 > 1 : l'aide a lieu.
    const payoff = pairPayoff(
      config,
      player(1, { mother: 5, father: 6 }),
      player(2, { mother: 5, father: 6 })
    );
    // Gain de base 1, moins le cout 1, plus le benefice 3.
    expect(payoff).toBeCloseTo(3, 6);
  });

  it("n'aide pas un non-apparente", () => {
    const payoff = pairPayoff(
      config,
      player(1, { mother: 5, father: 6 }),
      player(2, { mother: 8, father: 9 })
    );
    expect(payoff).toBeCloseTo(1, 6);
  });

  it("n'aide pas un demi-germain quand le seuil est plus haut que 0,25", () => {
    // Meme cout, benefice 3 : seuil r > 1/3, donc 0,25 ne suffit pas.
    const payoff = pairPayoff(
      { ...config, altruismCost: 1, altruismBenefit: 3 },
      player(1, { mother: 5, father: 6 }),
      player(2, { mother: 5, father: 7 })
    );
    expect(payoff).toBeCloseTo(1, 6);
  });

  it("aide un demi-germain quand le benefice est assez grand", () => {
    // B = 5 : seuil r > 0,2 ; 0,25 suffit.
    const payoff = pairPayoff(
      { ...config, altruismCost: 1, altruismBenefit: 5 },
      player(1, { mother: 5, father: 6 }),
      player(2, { mother: 5, father: 7 })
    );
    expect(payoff).toBeCloseTo(5, 6);
  });

  it("le greenbeard, lui, ignore la parente et suit le marqueur", () => {
    // Meme marqueur, aucun lien de parente : le greenbeard aide quand Hamilton n'aide pas.
    const payoff = pairPayoff(
      { ...config, kinship: false, altruismCost: 1, altruismBenefit: 3 },
      player(1, { mother: 5, father: 6, tag: 2 }),
      player(2, { mother: 8, father: 9, tag: 2 })
    );
    expect(payoff).toBeCloseTo(3, 6);
  });

  it("mesure que le brassage detruit la structure : la parente moyenne est proche de zero", () => {
    // C'est le resultat qui compte : Hamilton seul ne suffit pas. Sans structure, deux
    // partenaires tires au sort sont presque jamais apparentes (mesure : 0,0016, et 0,6 %
    // de paires apparentees pour 2 enfants par famille dans 300 individus).
    const state = runGame({ ...base, kinship: true, population: 300, generations: 40 });
    let sum = 0;
    let pairs = 0;
    for (let first = 0; first < state.players.length; first += 1) {
      for (let second = first + 1; second < state.players.length; second += 1) {
        sum += relatedness(state.players[first]!, state.players[second]!);
        pairs += 1;
      }
    }
    expect(sum / pairs).toBeLessThan(0.02);
  });

  it("refuse une strategie d'aide qui n'existe pas", () => {
    const state = runGame({ ...base, kinship: true, generations: 3 });
    expect(state.players.length).toBe(base.population);
    expect(() => createGame({ ...base, helpingStrategy: "inconnue" })).toThrow(/strategie d'aide/);
  });

  it("reste deterministe", () => {
    const config = { ...base, kinship: true, population: 40, generations: 10 };
    expect(runGame(config).history).toEqual(runGame(config).history);
  });
});
