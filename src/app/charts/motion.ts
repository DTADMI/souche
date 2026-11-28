/**
 * Mouvement doux des creatures, en fonctions pures.
 *
 * POURQUOI SEPARER LE MOUVEMENT DU DESSIN
 * Une animation dont la formule vit dans le composant ne se teste pas : on ne peut que la
 * regarder. Ici, l'oscillation et la position des yeux se calculent sans canvas, donc se
 * verifient (bornes, periode, determinisme), et le composant ne fait que tracer a l'instant t.
 *
 * POURQUOI UNE AMPLITUDE SI PETITE
 * Le mouvement doit suggerer la vie, pas attirer l'oeil : au-dela de 2 px sur un disque de 18,
 * la creature « saute » et la lecture devient penible. La respiration est donc sous le seuil
 * de distraction volontaire, et elle est desactivee si le systeme demande moins de mouvement.
 */

export interface MotionSample {
  /** Decalage vertical, en pixels. */
  dy: number;
  /** Facteur de rayon, proche de 1. */
  scale: number;
}

export function bob(timeMs: number, phase: number, amplitude = 1.5, periodMs = 2600): MotionSample {
  if (!Number.isFinite(timeMs) || !Number.isFinite(phase)) return { dy: 0, scale: 1 };
  const angle = (2 * Math.PI * timeMs) / Math.max(200, periodMs) + phase;
  return { dy: Math.sin(angle) * amplitude, scale: 1 + Math.sin(angle) * 0.04 };
}

/** Deux yeux ronds, disposes symetriquement, dans la moitie haute du disque. */
export function eyeOffsets(radius: number): Array<{ dx: number; dy: number; r: number }> {
  const r = Math.max(0.6, radius * 0.16);
  const dx = radius * 0.34;
  const dy = -radius * 0.18;
  return [
    { dx: -dx, dy, r },
    { dx, dy, r },
  ];
}

/** Vrai si le systeme demande de reduire les animations. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
