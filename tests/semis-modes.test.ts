import { describe, expect, it } from "vitest";
import {
  SEMIS_AREA,
  availableSemisModes,
  bodyArea,
  byTraitClasses,
  byZones,
  individualLimit,
} from "../src/visual/semis-modes";
import type { Semi } from "../src/visual/colony";

/**
 * L'unite d'agregation est un PARAMETRE, pas une decision cachee. Ces tests fixent les
 * trois proprietes qui comptent : le seuil se calcule depuis la taille des corps, une
 * agregation ne perd personne, et les classes couvrent toute la gamme presente.
 */
function makeSemis(count: number, size = 1, energy = 10): Semi[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    x: (index * 37) % 720,
    y: (index * 53) % 420,
    vx: 0,
    vy: 0,
    energy,
    size,
    wing: 1,
    eye: 1,
    hue: 0.3,
    generation: 1,
    age: 1,
    phase: 0,
    heading: 0,
    meals: 0,
    eatFlash: 0,
  }));
}

describe("modes du Semis", () => {
  it("le seuil se calcule depuis la surface occupee par un corps", () => {
    const limit = individualLimit(1);
    expect(limit).toBe(Math.floor((0.2 * SEMIS_AREA) / bodyArea(1)));
    // des corps plus gros laissent moins de place
    expect(individualLimit(2)).toBeLessThan(limit);
  });

  it("au-dela du seuil, le mode individuel est retire et les trois autres restent", () => {
    const big = availableSemisModes(individualLimit(1) + 50, 1);
    expect(big.modes).not.toContain("individual");
    expect(big.modes).toEqual(["zones", "traits", "density"]);
    expect(big.removedReason).toBe("population");
  });

  it("sous le seuil, les quatre modes sont disponibles", () => {
    expect(availableSemisModes(60, 1).modes).toContain("individual");
    expect(availableSemisModes(60, 1).removedReason).toBeNull();
  });

  it("l'agregation par zones ne perd aucune graine", () => {
    const semis = makeSemis(137);
    const total = byZones(semis).reduce((sum, cell) => sum + cell.count, 0);
    expect(total).toBe(137);
    expect(byZones(semis)).toHaveLength(24);
  });

  it("les zones calculent la taille et l'energie moyennes, et une zone vide vaut zero", () => {
    const cells = byZones([...makeSemis(3, 1, 10), ...makeSemis(2, 2, 20)]);
    const filled = cells.filter((cell) => cell.count > 0);
    expect(filled.length).toBeGreaterThan(0);
    for (const cell of filled) {
      expect(cell.meanSize).toBeGreaterThan(0);
      expect(cell.meanEnergy).toBeGreaterThan(0);
    }
    expect(cells.every((cell) => cell.count > 0 || (cell.meanSize === 0 && cell.meanEnergy === 0))).toBe(true);
  });

  it("les classes de taille couvrent toute la gamme presente", () => {
    const semis = [
      ...makeSemis(10, 0.6, 5),
      ...makeSemis(10, 1.4, 15),
      ...makeSemis(5, 1, 10),
    ];
    const classes = byTraitClasses(semis, 4);
    expect(classes).toHaveLength(4);
    expect(classes.reduce((sum, entry) => sum + entry.count, 0)).toBe(25);
    expect(classes[0]!.from).toBeCloseTo(0.6);
    expect(classes[3]!.to).toBeCloseTo(1.4);
  });

  it("un Semis vide ne produit aucune classe", () => {
    expect(byTraitClasses([])).toEqual([]);
  });
});
