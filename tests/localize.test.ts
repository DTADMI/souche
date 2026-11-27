import { describe, expect, it } from "vitest";

import { PRESETS } from "../src/engine/index";
import { chartsForRun, run } from "../src/engine/index";
import { forageCharts, runForage } from "../src/engine/index";
import { createEpidemic, epidemicCharts } from "../src/engine/index";
import { GAME_PRESETS, gameCharts, runGame } from "../src/engine/index";
import { LV_PRESETS, lvCharts, runLv } from "../src/engine/index";
import { localizeCharts } from "../src/app/charts/localize";
import { dictionaries } from "../src/app/i18n";

/**
 * Couverture des traductions : un graphique produit par le moteur doit avoir son titre,
 * sa note, ses axes et ses series dans les deux langues. Sans ce test, un graphique neuf
 * resterait en francais pour un lecteur anglophone, sans que rien ne le signale.
 */
function translatorFor(locale: "fr" | "en") {
  const table = dictionaries[locale];
  const t = (key: string, params?: Record<string, string | number>): string => {
    const template = (table as Record<string, string>)[key] ?? key;
    return params ? template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? "")) : template;
  };
  return { td: t, has: (key: string) => key in (table as Record<string, unknown>) };
}

const specs = [
  ...chartsForRun(run({ ...PRESETS[0]!.config, generations: 3 })),
  // Sous-populations multiples : le graphique des clines n'existe que dans ce cas.
  ...chartsForRun(run({ ...PRESETS.find((preset) => preset.id === "espace")!.config, generations: 3 })),
  ...forageCharts(runForage({
    seed: 1, initialPopulation: 20, foodPerDay: 30, foodEnergy: 6, moveCost: 0.05,
    halfSaturation: 5, mutationSigma: 0.05, initialEnergy: 12, initialTraitMean: 1.5, days: 30,
  })),
  ...gameCharts(runGame({ ...GAME_PRESETS[0]!.config, generations: 5 })),
  ...lvCharts(runLv({ ...LV_PRESETS[0]!.config, steps: 40 })),
  ...gameCharts(runGame({ ...GAME_PRESETS.find((preset) => preset.id === "senescence")!.config, generations: 5 })),
  ...epidemicCharts(createEpidemic({
    seed: 1, population: 100, initialInfected: 2, contactsPerDay: 5,
    transmission: 0.1, infectiousDays: 5, days: 30,
  })),
];

describe("traduction des graphiques", () => {
  it("produit au moins un graphique de chaque module", () => {
    const ids = new Set(specs.map((spec) => spec.id));
    expect(ids.has("phenotype")).toBe(true);
    expect(ids.has("population")).toBe(true);
    expect(ids.has("compartments")).toBe(true);
  });

  it("ne laisse aucun titre, note ou axe en francais dans la version anglaise", () => {
    const translator = translatorFor("en");
    const localized = localizeCharts(specs, translator);

    for (const [index, spec] of localized.entries()) {
      const source = specs[index]!;
      expect(translator.has(`chart.${spec.id}.title`), `titre manquant : ${spec.id}`).toBe(true);
      if (spec.note) expect(translator.has(`chart.${spec.id}.note`), `note manquante : ${spec.id}`).toBe(true);
      // Le titre traduit ne doit pas etre celui du moteur : c'est la preuve que la cle sert.
      expect(spec.title).not.toBe(source.title);
      if (source.note) expect(spec.note).not.toBe(source.note);
    }
  });

  it("traduit les libelles de series, y compris les locus engendres", () => {
    const translator = translatorFor("en");
    const frequencies = localizeCharts(specs, translator).find((spec) => spec.id === "frequencies");
    expect(frequencies).toBeDefined();
    for (const series of frequencies!.series) {
      expect(series.label).toMatch(/^locus \d+$/);
    }
  });

  it("garde le libelle du moteur quand la cle manque, au lieu de casser", () => {
    const translator = { td: (key: string) => key, has: () => false };
    const [first] = localizeCharts(specs, translator);
    expect(first!.title).toBe(specs[0]!.title);
  });

  it("remplit les parametres des notes dynamiques", () => {
    const translator = translatorFor("fr");
    const population = localizeCharts(specs, translator, { foodPerDay: 40, r0: 4.2 }).find((spec) => spec.id === "population");
    expect(population?.note).toContain("40");
    expect(population?.note).not.toContain("{food}");
  });
});
