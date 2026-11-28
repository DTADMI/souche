import { useEffect, useRef, useState } from "react";

import { layoutGrid } from "../charts/blobs";

/**
 * Carte de contagion : les hotes sur la grille du modele, avec leur etat.
 *
 * TROIS CANAUX POUR L'ETAT, PAS SEULEMENT LA COULEUR
 * sain = cercle vide, infecte = croix, gueri = disque plein. La teinte (vert, rouge, violet)
 * vient en second : la carte se lit en niveaux de gris, comme les creatures.
 *
 * POURQUOI LA MEME GRILLE QUE LE MODELE
 * La position determine qui contamine qui dans `epidemic.ts`. Dessiner une autre disposition
 * montrerait une onde qui ne correspond a aucune transmission : le dessin deviendrait une
 * illustration, pas une preuve.
 */
const HEALTH_COLOURS = ["#047857", "#be123c", "#7c3aed"];

export function EpidemicMap({
  health,
  population,
  height = 240,
}: {
  health: Uint8Array;
  population: number;
  height?: number;
}) {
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

    const positions = layoutGrid(population, { width, height, padding: 12 });
    const radius = Math.max(1.5, Math.min(4, Math.sqrt((width * height) / Math.max(1, population)) / 3));

    for (let index = 0; index < population; index += 1) {
      const position = positions[index];
      if (!position) continue;
      const state = health[index] ?? 0;
      ctx.strokeStyle = HEALTH_COLOURS[state] ?? "#888";
      ctx.fillStyle = HEALTH_COLOURS[state] ?? "#888";
      ctx.lineWidth = 1;

      if (state === 0) {
        // Sain : cercle vide (lisible sans couleur).
        ctx.beginPath();
        ctx.arc(position.x, position.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (state === 1) {
        // Infecte : croix.
        ctx.beginPath();
        ctx.moveTo(position.x - radius, position.y - radius);
        ctx.lineTo(position.x + radius, position.y + radius);
        ctx.moveTo(position.x + radius, position.y - radius);
        ctx.lineTo(position.x - radius, position.y + radius);
        ctx.stroke();
      } else {
        // Gueri : disque plein.
        ctx.beginPath();
        ctx.arc(position.x, position.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [health, population, width, height]);

  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="text-sm font-medium">Carte de contagion</figcaption>
      <div ref={wrapperRef} className="w-full min-w-0">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${population} hotes sur une grille : cercle vide = sain, croix = infecte, disque = gueri`}
          className="block w-full rounded-lg border"
          style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        />
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Legende">
        <li>cercle vide = sain</li>
        <li>croix = infecte</li>
        <li>disque = gueri</li>
      </ul>
    </figure>
  );
}
