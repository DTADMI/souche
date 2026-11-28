/**
 * Placement et style des creatures dessinees.
 *
 * POURQUOI UNE FONCTION PURE DE MISE EN PAGE
 * Un dessin dont les positions viennent d'une boucle dans le composant ne se teste pas : on
 * ne peut que le regarder. Ici, la mise en page est calculee sans canvas (positions, rayons,
 * motifs, remplissage), donc testable, et le composant ne fait que tracer.
 *
 * POURQUOI TROIS CANAUX
 * La couleur ne doit jamais etre le seul canal (NF, WCAG 1.4.1) : une personne daltonienne
 * ne verrait pas la difference entre deux creatures de teintes proches. Chaque creature porte
 * donc sa TAILLE (le trait), son MOTIF (la perception) et son REMPLISSAGE (l'energie), et le
 * dessin reste lisible en niveaux de gris.
 */

export interface BlobInput {
  id: number;
  size: number;
  speed: number;
  sense: number;
  /** Energie relative, de 0 a 1. */
  energy: number;
}

export interface BlobStyle {
  x: number;
  y: number;
  radius: number;
  /** 0 = cercle plein, 1 = points, 2 = rayures : la perception en un coup d'oeil. */
  pattern: 0 | 1 | 2;
  /** Part du disque remplie par l'energie, de 0 a 1. */
  fill: number;
  /** Teinte derivee de la vitesse, conservee pour la palette. */
  hue: number;
}

export interface Box {
  width: number;
  height: number;
  padding: number;
}

const MIN_RADIUS = 3;
const MAX_RADIUS = 18;

/**
 * Dispose les creatures en anneaux concentriques, du centre vers l'exterieur.
 *
 * POURQUOI DES ANNEAUX ET PAS UNE GRILLE
 * Une grille laisse des trous quand la population varie, et les creatures « sautent » d'une
 * case a l'autre a chaque pas. Des anneaux remplis dans l'ordre gardent une densite lisible
 * et un ordre stable : la meme creature reste au meme endroit tant qu'elle vit.
 */
export function layoutBlobs(creatures: BlobInput[], box: Box): BlobStyle[] {
  if (creatures.length === 0) return [];
  const centreX = box.width / 2;
  const centreY = box.height / 2;
  const usable = Math.max(10, Math.min(box.width, box.height) / 2 - box.padding);

  const sizes = creatures.map((creature) => creature.size);
  const minSize = Math.min(...sizes);
  const maxSize = Math.max(...sizes);
  const span = maxSize - minSize || 1;

  const styles: BlobStyle[] = [];
  let placed = 0;
  let ring = 1;
  const perRing = (index: number): number => Math.max(6, Math.floor((2 * Math.PI * index) / 1.6));

  while (placed < creatures.length) {
    const count = Math.min(perRing(ring), creatures.length - placed);
    const radius = (usable * ring) / Math.max(2, Math.ceil(Math.sqrt(creatures.length / 2)));
    for (let slot = 0; slot < count; slot += 1) {
      const creature = creatures[placed + slot];
      if (!creature) continue;
      const angle = (2 * Math.PI * slot) / count + ring * 0.35;
      const normalised = (creature.size - minSize) / span;
      styles.push({
        x: centreX + Math.cos(angle) * radius,
        y: centreY + Math.sin(angle) * radius,
        radius: MIN_RADIUS + normalised * (MAX_RADIUS - MIN_RADIUS),
        pattern: (creature.sense >= 2 ? 2 : creature.sense >= 1.2 ? 1 : 0) as 0 | 1 | 2,
        fill: Math.max(0, Math.min(1, creature.energy)),
        hue: 210 - Math.max(0, Math.min(1, creature.speed / 4)) * 180,
      });
    }
    placed += count;
    ring += 1;
  }
  return styles;
}

/** Legende textuelle : le chemin sans canvas, et la preuve que trois canaux sont utilises. */
export function describeBlobs(creatures: BlobInput[]): { sizes: number; patterns: number; fills: number } {
  const sizes = new Set<number>();
  const patterns = new Set<number>();
  const fills = new Set<number>();
  for (const creature of creatures) {
    sizes.add(Math.round(creature.size * 10));
    patterns.add(creature.sense >= 2 ? 2 : creature.sense >= 1.2 ? 1 : 0);
    fills.add(Math.round(creature.energy * 4));
  }
  return { sizes: sizes.size, patterns: patterns.size, fills: fills.size };
}

/**
 * Positions sur la grille du module de contagion.
 *
 * POURQUOI CETTE FONCTION EXISTE
 * Dans la contagion, la position n'est pas un decor : elle determine qui rencontre qui. Le
 * dessin doit donc utiliser la MEME grille que le modele, sinon la carte montrerait une onde
 * qui ne correspond a aucune transmission.
 */
export function layoutGrid(count: number, box: Box): Array<{ x: number; y: number }> {
  if (count <= 0) return [];
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.ceil(count / columns);
  const cellWidth = (box.width - box.padding * 2) / columns;
  const cellHeight = (box.height - box.padding * 2) / rows;
  const positions: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < count; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    positions.push({
      x: box.padding + (column + 0.5) * cellWidth,
      y: box.padding + (row + 0.5) * cellHeight,
    });
  }
  return positions;
}

/** Colonnes de la grille, exportees pour que le modele et le dessin partagent la meme. */
export function gridColumns(count: number): number {
  return Math.max(1, Math.ceil(Math.sqrt(count)));
}
