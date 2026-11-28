import { describe, expect, it } from "vitest";

import { worldLayout } from "../src/app/charts/world";
import { contrastRatio, meetsWcag, parseHex, relativeLuminance } from "../src/app/charts/contrast";
import { CHART_COLORS } from "../src/engine/index";

describe("cartes du monde", () => {
  it("place une cellule par sous-population sur la grille declaree", () => {
    const layout = worldLayout({ perDeme: [1, 2, 3, 4, 5, 6], optimum: [0], columns: 3 });
    expect(layout.cells).toHaveLength(6);
    expect(layout.columns).toBe(3);
    expect(layout.rows).toBe(2);
    expect(layout.cells[3]!.x).toBe(0);
    expect(layout.cells[3]!.y).toBe(1);
  });

  it("donne l'ecart a l'optimum LOCAL, pas a la moyenne", () => {
    const layout = worldLayout({ perDeme: [0, 4], optimum: [0, 4] });
    // Les deux sont sur leur optimum : aucun ecart, quelle que soit la moyenne.
    expect(layout.cells.every((cell) => cell.misfit === 0)).toBe(true);
    expect(layout.maxMisfit).toBeGreaterThan(0); // borne minimale pour eviter la division par zero
  });

  it("classe les ecarts en trois bandes de motif", () => {
    const layout = worldLayout({ perDeme: [0, 5, 10], optimum: [0] });
    expect(layout.cells.map((cell) => cell.band)).toEqual([0, 1, 2]);
  });

  it("mesure aussi l'ecart a la moyenne : c'est la barre de divergence", () => {
    const layout = worldLayout({ perDeme: [1, 2, 3], optimum: [0] });
    // Moyenne 2 : le troisieme est a +1, le premier a -1 -> divergence maximale 1.
    expect(layout.maxDeviation).toBeCloseTo(1, 9);
    expect(layout.cells[2]!.deviation).toBeCloseTo(1, 9);
    expect(layout.cells[0]!.deviation).toBeCloseTo(-1, 9);
  });

  it("gere une seule sous-population et une liste vide", () => {
    const single = worldLayout({ perDeme: [2], optimum: [0] });
    expect(single.cells).toHaveLength(1);
    expect(single.columns).toBe(1);
    expect(worldLayout({ perDeme: [], optimum: [] }).cells).toEqual([]);
  });
});

describe("contraste WCAG", () => {
  it("calcule les bornes connues : noir sur blanc = 21", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 3);
  });

  it("suit la luminance relative", () => {
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 3);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 3);
  });

  it("refuse un format de couleur inattendu", () => {
    expect(() => parseHex("#fff")).toThrow(/rrggbb/);
    expect(() => parseHex("bleu")).toThrow(/rrggbb/);
  });

  it("applique le seuil du graphique (3:1) et du texte (4,5:1)", () => {
    expect(meetsWcag(3.1, "graphic")).toBe(true);
    expect(meetsWcag(2.9, "graphic")).toBe(false);
    expect(meetsWcag(4.4, "text")).toBe(false);
    expect(meetsWcag(4.6, "text")).toBe(true);
  });

  it("verifie la palette des series contre les deux fonds du produit", () => {
    const backgrounds = ["#101a2c", "#f7f9fc"]; // panneau sombre, panneau clair
    for (const background of backgrounds) {
      for (const colour of Object.values(CHART_COLORS).flatMap((value) =>
        typeof value === "string" ? [value] : value
      )) {
        const ratio = contrastRatio(colour, background);
        // Une courbe doit rester visible : seuil graphique, pas seuil texte.
        expect(
          meetsWcag(ratio, "graphic"),
          `${colour} sur ${background} : ${ratio.toFixed(2)}:1, sous le seuil de 3:1`
        ).toBe(true);
      }
    }
  });
});
