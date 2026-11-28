import { useEffect, useRef, useState } from "react";

import { worldLayout, type WorldInput } from "../charts/world";

/**
 * Carte du monde : une cellule par sous-population, sur sa grille.
 *
 * TROIS CANAUX
 * - la TEINTE dit le sens de l'ecart a l'optimum local (froid = en dessous, chaud = au-dessus) ;
 * - le MOTIF dit l'amplitude (plein = proche, hachures = intermediaire, croix = loin) ;
 * - la TAILLE du libelle dit la sous-population, pour que la carte reste nominative.
 *
 * La carte ne montre pas une moyenne : elle montre OU. C'est ce qu'aucune courbe ne peut faire.
 */
const BAND_COLOURS = ["#0e7490", "#a16207", "#c52a50"];

export function WorldMap({ input, height = 220 }: { input: WorldInput; height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(420);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(Math.max(240, Math.round(entry.contentRect.width)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const styles = getComputedStyle(document.documentElement);
    ctx.fillStyle = styles.getPropertyValue("--souche-panel").trim() || "#101a2c";
    ctx.fillRect(0, 0, width, height);

    const layout = worldLayout(input);
    if (layout.cells.length === 0) return;
    const padding = 14;
    const cellWidth = (width - padding * 2) / Math.max(1, layout.columns);
    const cellHeight = (height - padding * 2) / Math.max(1, layout.rows);
    const size = Math.min(cellWidth, cellHeight) * 0.7;

    for (const cell of layout.cells) {
      const centreX = padding + (cell.x + 0.5) * cellWidth;
      const centreY = padding + (cell.y + 0.5) * cellHeight;
      const colour = BAND_COLOURS[cell.band] ?? "#666f7a";

      ctx.strokeStyle = colour;
      ctx.fillStyle = colour;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(centreX - size / 2, centreY - size / 2, size, size);
      ctx.stroke();

      if (cell.band === 0) {
        ctx.globalAlpha = 0.35;
        ctx.fillRect(centreX - size / 2, centreY - size / 2, size, size);
        ctx.globalAlpha = 1;
      } else if (cell.band === 1) {
        for (let line = 0; line < 3; line += 1) {
          const y = centreY - size / 2 + ((line + 1) * size) / 4;
          ctx.beginPath();
          ctx.moveTo(centreX - size / 2, y);
          ctx.lineTo(centreX + size / 2, y);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(centreX - size / 2, centreY - size / 2);
        ctx.lineTo(centreX + size / 2, centreY + size / 2);
        ctx.moveTo(centreX + size / 2, centreY - size / 2);
        ctx.lineTo(centreX - size / 2, centreY + size / 2);
        ctx.stroke();
      }

      // Barre de divergence : longueur proportionnelle a l'ecart a la moyenne, orientee.
      const barWidth = (Math.abs(cell.deviation) / layout.maxDeviation) * (size * 0.9);
      if (barWidth > 0.5) {
        const startX = cell.deviation >= 0 ? centreX : centreX - barWidth;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(startX, centreY - size * 0.18, barWidth, Math.max(2, size * 0.1));
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = styles.getPropertyValue("--souche-muted").trim() || "#9aa8c4";
      ctx.font = "10px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(String(cell.deme + 1), centreX, centreY + size / 2 + 2);
    }
  }, [input, width, height]);

  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="text-sm font-medium">Carte du monde</figcaption>
      <div ref={wrapperRef} className="w-full min-w-0">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Une cellule par sous-population : motif plein = proche de son optimum, hachures = intermediaire, croix = loin"
          className="block w-full rounded-lg border"
          style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        />
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "var(--souche-muted)" }}>
        Motif = ecart a l'optimum local (plein, hachures, croix) ; barre = ecart a la moyenne de la
        metapopulation, vers la droite si au-dessus ; numero = sous-population. Deux canaux, parce que
        « loin de son optimum » et « different des autres » ne sont pas la meme information.
      </p>
    </figure>
  );
}
