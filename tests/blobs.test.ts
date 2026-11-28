import { describe, expect, it } from "vitest";

import { describeBlobs, gridColumns, layoutBlobs, layoutGrid } from "../src/app/charts/blobs";
import type { BlobInput } from "../src/app/charts/blobs";

const box = { width: 400, height: 300, padding: 20 };
const creature = (id: number, over: Partial<BlobInput> = {}): BlobInput => ({
  id,
  size: 1.5,
  speed: 1.5,
  sense: 1.5,
  energy: 0.6,
  ...over,
});

describe("mise en page des creatures", () => {
  it("place toutes les creatures dans la toile", () => {
    const creatures = Array.from({ length: 120 }, (_, index) => creature(index + 1, { size: 1 + (index % 10) / 10 }));
    for (const blob of layoutBlobs(creatures, box)) {
      expect(blob.x).toBeGreaterThanOrEqual(0);
      expect(blob.x).toBeLessThanOrEqual(box.width);
      expect(blob.y).toBeGreaterThanOrEqual(0);
      expect(blob.y).toBeLessThanOrEqual(box.height);
      expect(Number.isFinite(blob.radius)).toBe(true);
    }
  });

  it("donne un rayon borne et croissant avec la taille", () => {
    const styles = layoutBlobs([creature(1, { size: 1 }), creature(2, { size: 3 })], box);
    expect(styles[0]!.radius).toBeGreaterThanOrEqual(3);
    expect(styles[1]!.radius).toBeLessThanOrEqual(18);
    expect(styles[1]!.radius).toBeGreaterThan(styles[0]!.radius);
  });

  it("ne divise jamais par zero quand toutes les tailles sont egales", () => {
    const styles = layoutBlobs([creature(1), creature(2), creature(3)], box);
    expect(styles).toHaveLength(3);
    expect(styles.every((blob) => Number.isFinite(blob.radius))).toBe(true);
  });

  it("est deterministe", () => {
    const creatures = Array.from({ length: 40 }, (_, index) => creature(index + 1));
    expect(layoutBlobs(creatures, box)).toEqual(layoutBlobs(creatures, box));
  });

  it("rend une liste vide pour une population vide", () => {
    expect(layoutBlobs([], box)).toEqual([]);
  });

  it("utilise trois canaux, pas seulement la couleur", () => {
    const creatures = [
      creature(1, { sense: 0.5, energy: 0.2 }),
      creature(2, { sense: 1.5, energy: 0.6 }),
      creature(3, { sense: 3, energy: 1 }),
    ];
    const styles = layoutBlobs(creatures, box);

    // Motif : trois niveaux de perception donnent au moins deux motifs distincts.
    expect(new Set(styles.map((blob) => blob.pattern)).size).toBeGreaterThanOrEqual(2);
    // Remplissage : l'energie se lit dans le disque, pas dans la teinte.
    expect(new Set(styles.map((blob) => blob.fill)).size).toBe(3);
    const summary = describeBlobs(creatures);
    expect(summary.patterns).toBeGreaterThanOrEqual(2);
    expect(summary.fills).toBe(3);
  });

  it("place la contagion sur la meme grille que le modele", () => {
    const positions = layoutGrid(100, box);
    expect(positions).toHaveLength(100);
    expect(gridColumns(100)).toBe(10);
    for (const position of positions) {
      expect(position.x).toBeGreaterThanOrEqual(0);
      expect(position.x).toBeLessThanOrEqual(box.width);
      expect(position.y).toBeGreaterThanOrEqual(0);
      expect(position.y).toBeLessThanOrEqual(box.height);
    }
    // Deux hotes voisins sur la grille sont voisins dans la carte.
    const columns = gridColumns(100);
    expect(positions[1]!.y).toBeCloseTo(positions[0]!.y, 6);
    expect(positions[columns]!.x).toBeCloseTo(positions[0]!.x, 6);
  });

  it("borne le remplissage entre 0 et 1", () => {
    const styles = layoutBlobs([creature(1, { energy: -2 }), creature(2, { energy: 5 })], box);
    expect(styles[0]!.fill).toBe(0);
    expect(styles[1]!.fill).toBe(1);
  });
});
