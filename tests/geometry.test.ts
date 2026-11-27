import { describe, expect, it } from "vitest";

import {
  barRects,
  extent,
  niceTicks,
  plotBox,
  projectPoints,
  specExtent,
} from "../src/app/charts/geometry";
import type { ChartSpec } from "../src/engine/index";

/**
 * Un axe mal gradue produit un graphique faux, pas un graphique laid. Ces tests
 * verifient la geometrie, pas l'esthetique.
 */
describe("etendue", () => {
  it("ajoute une marge autour des donnees", () => {
    const range = extent([0, 10]);
    expect(range.min).toBeLessThan(0);
    expect(range.max).toBeGreaterThan(10);
  });

  it("donne une etendue non nulle pour une serie constante", () => {
    const range = extent([5, 5, 5]);
    expect(range.max - range.min).toBeGreaterThan(0);
  });

  it("ignore les valeurs non finies et gere le vide", () => {
    expect(extent([])).toEqual({ min: 0, max: 1 });
    const range = extent([Number.NaN, 3, Number.POSITIVE_INFINITY]);
    expect(range.min).toBeLessThan(3);
    expect(range.max).toBeGreaterThan(3);
  });
});

describe("graduations", () => {
  it("produit des pas ronds et couvre l'etendue", () => {
    const range = { min: 0, max: 97 };
    const ticks = niceTicks(range, 5);

    expect(ticks.length).toBeGreaterThan(3);
    expect(ticks[0]).toBeGreaterThanOrEqual(range.min);
    expect(ticks[ticks.length - 1]).toBeLessThanOrEqual(range.max);
    const step = ticks[1]! - ticks[0]!;
    const magnitude = 10 ** Math.floor(Math.log10(step));
    expect([1, 2, 5, 10].some((factor) => Math.abs(step / magnitude - factor) < 1e-9)).toBe(true);
  });

  it("reste croissant", () => {
    const ticks = niceTicks({ min: -5, max: 12 }, 6);
    for (let index = 1; index < ticks.length; index += 1) {
      expect(ticks[index]!).toBeGreaterThan(ticks[index - 1]!);
    }
  });

  it("ne boucle pas sur une etendue degeneree", () => {
    expect(niceTicks({ min: 3, max: 3 })).toEqual([3]);
  });
});

describe("projection", () => {
  const box = { x: 50, y: 10, width: 200, height: 100 };

  it("place le minimum en bas et le maximum en haut", () => {
    const [low, high] = projectPoints(
      [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
      ],
      { min: 0, max: 10 },
      { min: 0, max: 10 },
      box
    );

    expect(low!.x).toBeCloseTo(box.x, 5);
    expect(low!.y).toBeCloseTo(box.y + box.height, 5);
    expect(high!.x).toBeCloseTo(box.x + box.width, 5);
    expect(high!.y).toBeCloseTo(box.y, 5);
  });

  it("ne divise jamais par zero", () => {
    const [point] = projectPoints([{ x: 4, y: 4 }], { min: 4, max: 4 }, { min: 4, max: 4 }, box);
    expect(Number.isFinite(point!.x)).toBe(true);
    expect(Number.isFinite(point!.y)).toBe(true);
  });

  it("partage une seule echelle pour toutes les series", () => {
    const spec: ChartSpec = {
      id: "x",
      kind: "line",
      title: "t",
      xLabel: "x",
      yLabel: "y",
      series: [
        { label: "a", color: "#000000", points: [{ x: 0, y: 0 }, { x: 10, y: 5 }] },
        { label: "b", color: "#ffffff", points: [{ x: 0, y: 20 }, { x: 10, y: 30 }] },
      ],
    };
    const { y } = specExtent(spec);
    expect(y.max).toBeGreaterThan(30);
    // Les deux series partagent l'echelle, et des effectifs ne descendent pas sous zero.
    expect(y.min).toBe(0);
  });
});

describe("boite et barres", () => {
  it("garde une zone de dessin positive meme sur une petite toile", () => {
    const box = plotBox(40, 30);
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
  });

  it("donne une largeur de classe a chaque barre, sans chevauchement", () => {
    const rects = barRects(
      [
        { x: 0, y: 1 },
        { x: 1, y: 3 },
        { x: 2, y: 2 },
      ],
      { min: 0, max: 2 },
      { min: 0, max: 3 },
      { x: 0, y: 0, width: 300, height: 100 }
    );

    expect(rects).toHaveLength(3);
    expect(rects[0]!.x + rects[0]!.width).toBeLessThanOrEqual(rects[1]!.x + 0.001);
    for (const rect of rects) {
      expect(rect.height).toBeGreaterThanOrEqual(0);
      expect(rect.width).toBeGreaterThan(0);
    }
  });

  it("rend une liste vide pour une serie vide", () => {
    expect(barRects([], { min: 0, max: 1 }, { min: 0, max: 1 }, { x: 0, y: 0, width: 10, height: 10 })).toEqual([]);
  });
});

describe("axes sans valeurs impossibles", () => {
  it("ne montre pas de jours ou de cas negatifs", () => {
    const range = extent([0, 0, 0], 0.05, { nonNegative: true });
    expect(range.min).toBe(0);
    expect(range.max).toBeGreaterThan(0);
  });

  it("garde les valeurs negatives quand la serie en contient", () => {
    const range = extent([-3, 0, 2], 0.05, { nonNegative: false });
    expect(range.min).toBeLessThan(-3);
  });

  it("applique la regle dans specExtent pour une serie a un seul point", () => {
    const spec: ChartSpec = {
      id: "un",
      kind: "bars",
      title: "t",
      xLabel: "jour",
      yLabel: "cas",
      series: [{ label: "cas", color: "#123456", points: [{ x: 0, y: 0 }] }],
    };
    const { x, y } = specExtent(spec);
    expect(x.min).toBe(0);
    expect(y.min).toBe(0);
  });
});
