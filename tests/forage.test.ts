import { describe, expect, it } from "vitest";

import {
  createForage,
  createRng,
  foodAvailableOn,
  forageCharts,
  runForage,
  stepForage,
  validateForageConfig,
  type ForageConfig,
  type ForageState,
} from "../src/engine/index";

/**
 * Le module de nourriture existe pour montrer une capacite de charge EMERGENTE et des
 * compromis de traits. Ces tests verifient des consequences attendues du modele, pas
 * des chiffres observes une fois.
 */
const base: ForageConfig = {
  seed: 1,
  initialPopulation: 30,
  foodPerDay: 40,
  foodEnergy: 6,
  moveCost: 0.05,
  halfSaturation: 5,
  mutationSigma: 0.05,
  initialEnergy: 12,
  initialTraitMean: 1.5,
  days: 120,
};

describe("nourriture et energie", () => {
  it("valide la configuration en nommant les bornes", () => {
    expect(validateForageConfig(base)).toEqual([]);
    expect(validateForageConfig({ ...base, initialPopulation: 1 }).join(" ")).toContain("2 a");
    expect(validateForageConfig({ ...base, foodEnergy: 0 }).join(" ")).toContain("strictement positive");
    expect(validateForageConfig({ ...base, halfSaturation: 0 }).join(" ")).toContain("demi-saturation");
  });

  it("s'eteint quand la nourriture disparait", () => {
    const state = runForage({ ...base, foodPerDay: 0, days: 60 });

    expect(state.foragers).toHaveLength(0);
    expect(state.history[state.history.length - 1]?.population).toBe(0);
  });

  it("tend vers une capacite de charge liee a la nourriture, pas vers l'infini", () => {
    const state = runForage({ ...base, days: 300 });
    const populations = state.history.slice(120).map((day) => day.population);
    const average = populations.reduce((sum, value) => sum + value, 0) / Math.max(1, populations.length);

    // Environ une creature par nourriture : la population ne peut pas depasser
    // durablement le nombre de pieces disponibles.
    expect(average).toBeGreaterThan(base.foodPerDay * 0.5);
    expect(average).toBeLessThan(base.foodPerDay * 2.2);
  });

  it("une nourriture abondante fait croitre la population", () => {
    const poor = runForage({ ...base, foodPerDay: 15, days: 80 });
    const rich = runForage({ ...base, foodPerDay: 80, days: 80 });

    expect((rich.history.at(-1)?.population ?? 0)).toBeGreaterThan(poor.history.at(-1)?.population ?? 0);
  });

  it("un cout eleve tue une creature rapide et epargne une lente", () => {
    // Test du mecanisme, pas d'une tendance : deux creatures identiques sauf la vitesse.
    const state = {
      config: { ...base, moveCost: 4, foodPerDay: 6 },
      rng: createRng(1),
      day: 0,
      nextId: 3,
      foragers: [
        { id: 1, speed: 0.2, size: 1, sense: 1, energy: 12 },
        { id: 2, speed: 6, size: 1, sense: 1, energy: 12 },
      ],
      carrion: [],
      history: [],
    };

    const next = stepForage(state);
    expect(next.foragers.map((forager) => forager.id)).toEqual([1]);
  });

  it("un cout eleve peut eteindre une population de creatures rapides", () => {
    const cheap = runForage({ ...base, initialTraitMean: 4, moveCost: 0.05, days: 120, seed: 3 });
    const costly = runForage({ ...base, initialTraitMean: 4, moveCost: 1.5, days: 120, seed: 3 });

    expect(costly.history.at(-1)?.population ?? 0).toBeLessThan(cheap.history.at(-1)?.population ?? 0);
  });

  it("la mutation entretient de la variance dans les traits", () => {
    const state = runForage({ ...base, days: 150, mutationSigma: 0.1 });
    const speeds = new Set(state.foragers.map((forager) => forager.speed.toFixed(3)));

    expect(speeds.size).toBeGreaterThan(1);
  });

  it("est deterministe et une journee ne modifie pas l'etat precedent", () => {
    const first = runForage(base);
    const again = runForage(base);
    const other = runForage({ ...base, seed: 2 });

    expect(again.history).toEqual(first.history);
    expect(other.history).not.toEqual(first.history);

    const initial = createForage(base);
    const snapshot = initial.history.length;
    stepForage(initial);
    expect(initial.day).toBe(0);
    expect(initial.history.length).toBe(snapshot);
  });

  it("ne consomme jamais plus de nourriture que deposee", () => {
    for (const day of runForage(base).history) {
      expect(day.foodLeft).toBeGreaterThanOrEqual(0);
    }
  });

  it("donne la nourriture d'un jour sans simuler (fonction pure)", () => {
    const config = { ...base, foodPerDay: 100, seasonAmplitude: 0.5, seasonPeriod: 10 };
    expect(foodAvailableOn(config, 0)).toBeCloseTo(150, 6);
    expect(foodAvailableOn(config, 5)).toBeCloseTo(50, 6);
    expect(foodAvailableOn({ ...base, foodPerDay: 42 }, 7)).toBe(42);
  });

  it("module la nourriture avec la saison, sans changer la moyenne", () => {
    const config = { ...base, foodPerDay: 100, seasonAmplitude: 0.8, seasonPeriod: 60, days: 120 };
    const state = runForage(config);
    const available = state.history.slice(1).map((day) => day.foodAvailable);

    // Une saison doit faire varier la ressource : sinon ce n'est pas une saison.
    expect(Math.max(...available)).toBeGreaterThan(150);
    expect(Math.min(...available)).toBeLessThan(50);
    // Et la moyenne doit rester celle de la nourriture deposee.
    const mean = available.reduce((sum, value) => sum + value, 0) / available.length;
    expect(mean).toBeGreaterThan(85);
    expect(mean).toBeLessThan(115);
  });

  it("rend la matiere morte mangeable apres le delai, ampute de la decomposition", () => {
    // Une creature rapide meurt de son cout, une lente survit : le cadavre nourrit
    // ensuite la survivante. Une extinction totale arreterait la simulation, donc il faut
    // un survivant pour observer le transfert.
    const config = {
      ...base,
      foodPerDay: 6,
      moveCost: 4,
      carrionYield: 10,
      carrionDelay: 3,
      carrionDecay: 0.1,
      initialTraitMean: 1,
      mutationSigma: 0,
    };
    let state: ForageState = {
      config,
      rng: createRng(1),
      day: 0,
      nextId: 3,
      foragers: [
        { id: 1, speed: 0.2, size: 1, sense: 1, energy: 12 },
        { id: 2, speed: 6, size: 1, sense: 1, energy: 12 },
      ],
      carrion: [],
      history: [],
    };

    const days: ForageState["history"] = [];
    for (let day = 0; day < 7; day += 1) {
      state = stepForage(state);
      days.push(state.history[state.history.length - 1]!);
    }

    // Le cadavre tombe au jour 0, devient disponible au jour 1 + delai (4). Jusque-la,
    // seule la nourriture deposee (6) est disponible ; ensuite, le cadavre s'y ajoute,
    // ampute de la decomposition (10 x taille x 0,9^3).
    expect(days[3]?.foodAvailable).toBe(6);
    expect(days[4]?.foodAvailable ?? 0).toBeGreaterThan(6);
    expect(days[4]?.foodAvailable ?? 0).toBeLessThan(6 + 10 * 1.1);
  });

  it("arrete la simulation quand plus personne n'est en vie", () => {
    // Sans survivant, il n'y a plus de simulation : la matiere morte n'a personne a
    // nourrir, et continuer a empiler des jours donnerait un graphique plat qui ment.
    const state = runForage({ ...base, foodPerDay: 0, carrionYield: 10, days: 50 });
    expect(state.foragers).toHaveLength(0);
    expect(state.history.length).toBe(2);
  });

  it("garde le comportement precedent quand les saisons et les cadavres sont absents", () => {
    // Les cinq champs sont facultatifs : une configuration d'avant doit decrire la meme
    // simulation, sans valeur cachee.
    const withoutFields = runForage({ ...base, days: 40 });
    const explicitZero = runForage({
      ...base,
      days: 40,
      seasonAmplitude: 0,
      seasonPeriod: 30,
      carrionYield: 0,
      carrionDelay: 0,
      carrionDecay: 0,
    });
    expect(explicitZero.history).toEqual(withoutFields.history);
  });

  it("produit trois graphiques, dont un nuage de traits", () => {
    const charts = forageCharts(runForage({ ...base, days: 60 }));
    const ids = charts.map((chart) => chart.id);

    expect(ids).toEqual(["population", "traits", "trait-space"]);
    expect(charts[2]?.kind).toBe("scatter");
    expect(charts[2]?.series[0]?.points.length).toBeGreaterThan(0);
    for (const chart of charts) {
      expect(chart.note?.length ?? 0).toBeGreaterThan(20);
      expect(chart.series.every((item) => /^#[0-9a-f]{6}$/i.test(item.color))).toBe(true);
    }
  });
});
