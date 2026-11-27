import { describe, expect, it } from "vitest";

import { GAME_PRESETS, createGame, createRng, gameCharts, runGame, stepGame, validateGameConfig } from "../src/engine/index";

const preset = (id: string) => {
  const found = GAME_PRESETS.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`scenario absent : ${id}`);
  return found;
};

/**
 * Ces tests verifient des CONSEQUENCES du modele, pas des chiffres observes une fois :
 * une strategie dominante se fixe, un cycle ne se fixe pas, l'age finit par tuer.
 */
describe("jeux et strategies", () => {
  it("valide la configuration en nommant ce qui manque", () => {
    const rps = preset("rps").config;
    expect(validateGameConfig(rps)).toEqual([]);
    expect(validateGameConfig({ ...rps, population: 1 }).join(" ")).toContain("2 a");
    expect(validateGameConfig({ ...rps, strategies: [rps.strategies[0]!] }).join(" ")).toContain("de 2 a 9");
    expect(validateGameConfig({ ...rps, payoffs: { pierre: rps.payoffs.pierre! } }).join(" ")).toContain("gains manquants");
  });

  it("fixe la strategie strictement dominante", () => {
    const state = runGame({ ...preset("dominance").config, generations: 120 });
    const last = state.history[state.history.length - 1]!;

    expect(last.frequencies.ouvert ?? 0).toBeGreaterThan(0.95);
    expect(last.frequencies.ferme ?? 1).toBeLessThan(0.05);
  });

  it("ne fixe aucune des trois strategies de pierre-papier-ciseaux", () => {
    const state = runGame({ ...preset("rps").config, generations: 300, mutationRate: 0.005 });
    const tail = state.history.slice(-100);

    for (const strategy of ["pierre", "feuille", "ciseaux"]) {
      const minimum = Math.min(...tail.map((day) => day.frequencies[strategy] ?? 0));
      const maximum = Math.max(...tail.map((day) => day.frequencies[strategy] ?? 0));
      // Aucune strategie ne disparait, et aucune ne prend tout : c'est le cycle.
      // (La fenetre a ete mesuree : a +-1 la selection balaie, a +-0,02 la derive fixe.)
      expect(minimum, `${strategy} s'eteint`).toBeGreaterThan(0.005);
      expect(maximum, `${strategy} prend tout`).toBeLessThan(0.95);
    }
  });

  it("un gain fort fait sortir du cycle : la selection balaie", () => {
    // Le pendant du test precedent : ce n'est pas le hasard qui cree le cycle, c'est
    // l'equilibre entre selection et derive. Un gain dix fois plus fort le rompt.
    const strong = {
      ...preset("rps").config,
      payoffs: {
        pierre: { pierre: 0, feuille: -1, ciseaux: 1 },
        feuille: { pierre: 1, feuille: 0, ciseaux: -1 },
        ciseaux: { pierre: -1, feuille: 1, ciseaux: 0 },
      },
    };
    const state = runGame({ ...strong, generations: 300 });
    const values = state.history.flatMap((day) => Object.values(day.frequencies));

    // Avec une selection forte, un type est balaye jusqu'a disparaitre (la mutation le
    // ramene ensuite a quelques individus), et un autre atteint la quasi-fixation.
    expect(Math.min(...values)).toBeLessThan(0.02);
    expect(Math.max(...values)).toBeGreaterThan(0.9);
  });

  it("laisse l'age tuer, meme un gagnant", () => {
    const state = runGame({ ...preset("senescence").config, generations: 60 });

    // Avec senescence, la moyenne d'age des survivants reste sous le plafond.
    for (const day of state.history.slice(5)) {
      expect(day.meanAge).toBeLessThan(12);
    }
    expect(state.history[state.history.length - 1]!.alive).toBeGreaterThan(0);
  });

  it("sans senescence, l'age ne tue pas", () => {
    const config = { ...preset("dominance").config, maxAge: 0 };
    const state = runGame({ ...config, generations: 20 });

    expect(state.history.every((day) => day.alive === config.population)).toBe(true);
  });

  it("l'altruisme ne profite qu'aux porteurs du meme marqueur", () => {
    const config = { ...preset("greenbeard").config };
    const state = {
      config,
      rng: createRng(1),
      generation: 0,
      nextId: 3,
      players: [
        { id: 1, strategy: "altruiste", tag: 1, age: 0 },
        { id: 2, strategy: "altruiste", tag: 1, age: 0 },
      ],
      history: [],
    };

    // Meme marqueur : chacun paie le cout et recoit le benefice.
    const sameTag = stepGame(state);
    // Gain de base (1) moins le cout, plus le benefice, a chaque partie.
    const base = config.payoffs.altruiste!.altruiste!;
    const expected = (base - config.altruismCost + config.altruismBenefit) * config.rounds;
    expect(sameTag.history[0]!.meanPayoff).toBeCloseTo(expected, 6);

    // Marqueurs differents : aucun transfert, le gain de base s'applique seul.
    const otherTag = stepGame({ ...state, players: [{ id: 1, strategy: "altruiste", tag: 1, age: 0 }, { id: 2, strategy: "altruiste", tag: 2, age: 0 }] });
    expect(otherTag.history[0]!.meanPayoff).toBeCloseTo(config.payoffs.altruiste!.altruiste! * config.rounds, 6);
  });

  it("est deterministe et ne modifie pas l'etat precedent", () => {
    const config = preset("rps").config;
    const first = runGame({ ...config, generations: 40 });
    const again = runGame({ ...config, generations: 40 });
    const other = runGame({ ...config, generations: 40, seed: 12 });

    expect(again.history).toEqual(first.history);
    expect(other.history).not.toEqual(first.history);

    const state = createGame(config);
    const before = state.players.length;
    stepGame(state);
    expect(state.generation).toBe(0);
    expect(state.players.length).toBe(before);
  });

  it("garde une taille de population constante (modele de fitness)", () => {
    const config = preset("greenbeard").config;
    const state = runGame({ ...config, generations: 40 });
    expect(state.players.length).toBe(config.population);
  });

  it("produit trois graphiques nommes, avec leur note", () => {
    for (const id of ["rps", "senescence", "greenbeard", "dominance"]) {
      const charts = gameCharts(runGame({ ...preset(id).config, generations: 40 }));
      expect(charts).toHaveLength(3);
      expect(new Set(charts.map((chart) => chart.id)).size).toBe(3);
      for (const chart of charts) {
        expect(chart.note?.length ?? 0).toBeGreaterThan(20);
        expect(chart.series.length).toBeGreaterThan(0);
      }
    }
  });

  it("choisit le troisieme graphique selon ce que le scenario mesure", () => {
    const third = (id: string) => gameCharts(runGame({ ...preset(id).config, generations: 10 }))[2]!;

    // Age quand il y a senescence, marqueurs quand il y a altruisme, gains sinon.
    expect(third("senescence").id).toBe("strategy-age");
    expect(third("greenbeard").id).toBe("strategy-tags");
    expect(third("rps").id).toBe("strategy-earnings");
    // Un nuage de marqueurs sur un scenario sans marqueur serait un decor, pas une donnee.
    expect(third("rps").kind).toBe("bars");
  });
});
