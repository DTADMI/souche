/**
 * Contraste WCAG, calcule et non estime.
 *
 * POURQUOI CE FICHIER EXISTE
 * Une palette « qui a l'air lisible » n'est pas une palette lisible. Le seuil WCAG pour un
 * element graphique (une courbe, une barre, un point) est de **3:1** contre le fond ; pour du
 * texte, 4,5:1. Ces seuils se calculent a partir de la luminance relative, et un test peut
 * donc les verifier a chaque commit plutot qu'a l'oeil.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Convertit `#rrggbb` en composantes. Leve une erreur sur un format inattendu. */
export function parseHex(colour: string): Rgb {
  const match = /^#?([0-9a-f]{6})$/i.exec(colour.trim());
  if (!match) throw new Error(`Couleur attendue au format #rrggbb : ${colour}`);
  const value = Number.parseInt(match[1]!, 16);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff };
}

/** Luminance relative WCAG (sRGB, gamma corrige). */
export function relativeLuminance(colour: string | Rgb): number {
  const rgb = typeof colour === "string" ? parseHex(colour) : colour;
  const channel = (value: number): number => {
    const normalised = value / 255;
    return normalised <= 0.03928 ? normalised / 12.92 : ((normalised + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/** Rapport de contraste entre deux couleurs, de 1 a 21. */
export function contrastRatio(first: string | Rgb, second: string | Rgb): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Verdict pour un usage donne : graphique (3:1) ou texte (4,5:1). */
export function meetsWcag(ratio: number, usage: "graphic" | "text"): boolean {
  return ratio >= (usage === "graphic" ? 3 : 4.5);
}
