import { describe, expect, it } from "vitest";

import {
  createDefaultFitnessCache,
  createObserver,
  parseConfigJson,
  run,
  serializeConfig,
  stateDigest,
  validateConfig,
} from "../src/engine/index";
import { config } from "./helpers";

/**
 * Securite, cache et observabilite : trois sujets qu'on annonce volontiers en prose
 * et qu'on ne verifie jamais. Chacun a donc son test.
 */
describe("import de configuration (securite)", () => {
  it("accepte une configuration valide et la restitue", () => {
    const imported = parseConfigJson(serializeConfig(config({ seed: 12 })));

    expect(imported.ok).toBe(true);
    expect(imported.config?.seed).toBe(12);
  });

  it("refuse un fichier trop volumineux avant de l'analyser", () => {
    const imported = parseConfigJson("{}", { bytes: 70_000 });

    expect(imported.ok).toBe(false);
    expect(imported.problems.join(" ")).toContain("65536");
  });

  it("refuse un champ mal typé au lieu de le laisser passer", () => {
    const imported = parseConfigJson(JSON.stringify({ ...config(), loci: "huit" }));

    expect(imported.ok).toBe(false);
    expect(imported.problems.join(" ")).toContain("loci");
  });

  it("refuse un optimum qui n'est pas un tableau de nombres", () => {
    const imported = parseConfigJson(JSON.stringify({ ...config(), optimum: "haut" }));

    expect(imported.ok).toBe(false);
    expect(imported.problems.join(" ")).toContain("optimum");
  });

  it("signale les champs inconnus au lieu de laisser croire qu'ils sont appliques", () => {
    const imported = parseConfigJson(JSON.stringify({ ...config(), epistasis: 2 }));

    expect(imported.ok).toBe(false);
    expect(imported.problems.join(" ")).toContain("epistasis");
  });

  it("n'accepte pas un prototype injecte comme un champ de configuration", () => {
    const imported = parseConfigJson(
      `{"__proto__": {"polluted": true}, ${JSON.stringify(config()).slice(1)}`
    );

    expect(imported.ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("refuse un JSON illisible sans lever", () => {
    expect(parseConfigJson("{oops}").ok).toBe(false);
  });

  it("la validation et l'import refusent les memes valeurs", () => {
    const bad = config({ mutationRate: 0.9 });
    expect(validateConfig(bad).ok).toBe(false);
    expect(parseConfigJson(serializeConfig(bad)).ok).toBe(false);
  });
});

describe("cache de fitness (efficacite)", () => {
  it("rend la meme valeur que le calcul direct et le dit", () => {
    const cache = createDefaultFitnessCache(128);
    const first = cache.get(2, 0, 1);
    const second = cache.get(2, 0, 1);
    const stats = cache.stats();

    expect(second).toBe(first);
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
  });

  it("se vide au lieu de grandir sans borne", () => {
    const cache = createDefaultFitnessCache(4);
    for (let index = 0; index < 20; index += 1) cache.get(index, 0, 1);

    expect(cache.stats().size).toBeLessThanOrEqual(4);
  });

  it("ne change pas le resultat d'une simulation", () => {
    const withoutCache = run(config({ seed: 8, generations: 15, selectionWidth: 1 }));
    const withCache = run(config({ seed: 8, generations: 15, selectionWidth: 1 }), {
      cache: createDefaultFitnessCache(),
    });

    expect(withCache.history).toEqual(withoutCache.history);
  });
});

describe("observabilite", () => {
  it("compte les generations et mesure un temps par generation", () => {
    const observer = createObserver();
    const result = run(config({ seed: 3, generations: 12 }), { observer });
    const summary = observer.summary();

    expect(summary.generations).toBe(12);
    expect(summary.totalMs).toBeGreaterThanOrEqual(0);
    expect(summary.meanMsPerGeneration).toBeGreaterThanOrEqual(0);
    expect(summary.finalDigest).toMatch(/^[0-9a-f]{8}$/);
    expect(summary.extinctions).toBe(0);
    expect(result.generation).toBe(12);
  });

  it("l'empreinte est stable pour une meme execution et change avec la graine", () => {
    const first = stateDigest(run(config({ seed: 1, generations: 6 })));
    const again = stateDigest(run(config({ seed: 1, generations: 6 })));
    const other = stateDigest(run(config({ seed: 2, generations: 6 })));

    expect(again).toBe(first);
    expect(other).not.toBe(first);
  });

  it("compte les extinctions quand la population disparait", () => {
    const observer = createObserver();
    run(config({ seed: 1, selectionWidth: 0.05, optimum: [40], generations: 40, individualsPerDeme: 20 }), {
      observer,
    });

    expect(observer.summary().extinctions).toBeGreaterThan(0);
  });
});
