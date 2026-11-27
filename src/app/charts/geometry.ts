import type { ChartPoint, ChartSpec } from "../../engine/charts";

/**
 * Geometrie des graphiques, sans canvas.
 *
 * POURQUOI ICI ET PAS DANS LE COMPOSANT
 * Un axe mal gradue ou une echelle inversee produit un graphique FAUX, pas un
 * graphique laid : « 5 » au-dessus de « 4 » se lit comme une erreur de donnee. Ces
 * calculs sont donc purs, exportes et testes sans navigateur.
 */

export interface Range {
  min: number;
  max: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Etendue avec marge ; une serie constante obtient une etendue non nulle.
 *
 * `nonNegative` empeche un axe de compter des jours ou des cas negatifs : une serie
 * constante a zero produisait un axe de -0,5 a 0,5, donc « -0,4 nouveau cas », qui est
 * une valeur impossible presentee comme une graduation.
 */
export function extent(values: number[], padding = 0.05, options: { nonNegative?: boolean } = {}): Range {
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) return { min: 0, max: 1 };
  let min = Math.min(...finite);
  let max = Math.max(...finite);
  if (min === max) {
    const delta = Math.max(Math.abs(min) * 0.1, 0.5);
    min -= delta;
    max += delta;
  }
  const span = max - min;
  const range = { min: min - span * padding, max: max + span * padding };
  return options.nonNegative ? { min: Math.max(0, range.min), max: range.max } : range;
}

/** Graduations « rondes » : 1, 2, 5 x 10^n. */
export function niceTicks(range: Range, count = 5): number[] {
  const span = range.max - range.min;
  if (!Number.isFinite(span) || span <= 0) return [range.min];
  const rawStep = span / Math.max(1, count);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const step = (normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1) * magnitude;

  const ticks: number[] = [];
  const start = Math.ceil(range.min / step) * step;
  for (let value = start; value <= range.max + step * 0.001; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }
  return ticks;
}

/** Projette des points de donnees dans une boite de dessin (y inverse). */
export function projectPoints(
  points: ChartPoint[],
  xRange: Range,
  yRange: Range,
  box: Box
): Array<{ x: number; y: number }> {
  const xSpan = xRange.max - xRange.min || 1;
  const ySpan = yRange.max - yRange.min || 1;
  return points.map((point) => ({
    x: box.x + ((point.x - xRange.min) / xSpan) * box.width,
    y: box.y + box.height - ((point.y - yRange.min) / ySpan) * box.height,
  }));
}

/** Etendue commune de toutes les series : deux courbes doivent partager la meme echelle. */
export function specExtent(spec: ChartSpec): { x: Range; y: Range } {
  const points = spec.series.flatMap((series) => series.points);
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    x: extent(xs, 0, { nonNegative: xs.every((value) => value >= 0) }),
    y: extent(ys, 0.05, { nonNegative: ys.every((value) => value >= 0) }),
  };
}

/** Boite de dessin interieure, avec la place des graduations. */
export function plotBox(width: number, height: number, options: { left?: number; bottom?: number } = {}): Box {
  const left = options.left ?? 48;
  const bottom = options.bottom ?? 28;
  return { x: left, y: 12, width: Math.max(10, width - left - 12), height: Math.max(10, height - bottom - 12) };
}

/**
 * Points d'une serie en escalier pour les barres : chaque barre occupe une largeur
 * de classe, sinon un histogramme devient une courbe, ce qui n'est pas la meme chose.
 */
export function barRects(
  points: ChartPoint[],
  xRange: Range,
  yRange: Range,
  box: Box
): Array<{ x: number; y: number; width: number; height: number }> {
  if (points.length === 0) return [];
  const projected = projectPoints(points, xRange, yRange, box);
  const slot = box.width / Math.max(1, points.length);
  const baseline = box.y + box.height;
  return projected.map((point, index) => ({
    x: box.x + index * slot + slot * 0.1,
    y: point.y,
    width: Math.max(1, slot * 0.8),
    height: Math.max(0, baseline - point.y),
  }));
}
