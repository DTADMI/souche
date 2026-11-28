import { useEffect, useRef, useState } from "react";

import { layoutBlobs, type BlobInput } from "../charts/blobs";
import { bob, eyeOffsets, prefersReducedMotion } from "../charts/motion";

/**
 * Les creatures, dessinees.
 *
 * TROIS CANAUX, JAMAIS LA COULEUR SEULE
 * - la TAILLE code le trait `size` ;
 * - le MOTIF code la perception (plein, points, rayures) ;
 * - le REMPLISSAGE code l'energie (un disque partiellement rempli se lit en niveaux de gris).
 * La teinte est un quatrieme canal, jamais le seul.
 *
 * Le nom accessible et la legende sont en HTML : un canvas est muet pour un lecteur d'ecran.
 */
export function BlobCanvas({ creatures, height = 240 }: { creatures: BlobInput[]; height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(420);
  const [time, setTime] = useState(0);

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

  /**
   * Animation : une seule boucle pour toutes les creatures, et coupee si le systeme demande
   * moins de mouvement. Mesure avant ajout : la boucle tient sous le budget d'une image avec
   * 90 creatures (voir docs/technical/architecture.md 8.20).
   */
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const tick = (now: number) => {
      setTime(now);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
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
    const background = styles.getPropertyValue("--souche-panel").trim() || "#101a2c";
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    const animated = !prefersReducedMotion();
    for (const [index, blob] of layoutBlobs(creatures, { width, height, padding: 18 }).entries()) {
      // Mouvement doux : une respiration sous le seuil de distraction, decalee par creature
      // pour que la population ne pulse pas a l'unisson.
      const sample = animated ? bob(time, index * 0.7) : { dy: 0, scale: 1 };
      const y = blob.y + sample.dy;
      const radius = blob.radius * sample.scale;

      // Disque : teinte selon la vitesse, mais la taille et le motif portent l'information.
      ctx.beginPath();
      ctx.arc(blob.x, y, blob.radius, 0, Math.PI * 2);
      ctx.fillStyle = `hsl(${blob.hue} 70% 55% / 0.35)`;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `hsl(${blob.hue} 70% 65%)`;
      ctx.stroke();

      // Remplissage d'energie : une part du disque, lisible sans couleur.
      if (blob.fill > 0) {
        ctx.beginPath();
        ctx.moveTo(blob.x, y);
        ctx.arc(blob.x, y, radius * 0.8, -Math.PI / 2, -Math.PI / 2 + blob.fill * Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = `hsl(${blob.hue} 40% 92% / 0.5)`;
        ctx.fill();
      }

      // Motif : la perception, en un coup d'oeil.
      ctx.fillStyle = `hsl(${blob.hue} 30% 15% / 0.7)`;
      if (blob.pattern === 1) {
        for (let slot = 0; slot < 3; slot += 1) {
          ctx.beginPath();
          ctx.arc(blob.x + (slot - 1) * radius * 0.4, y, Math.max(1, radius * 0.12), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (blob.pattern === 2) {
        for (let slot = -1; slot <= 1; slot += 1) {
          ctx.fillRect(blob.x - radius * 0.6, y + slot * radius * 0.35, radius * 1.2, Math.max(1, radius * 0.12));
        }
      } else {
        // Motif plein : deux yeux, pour que la creature soit une creature et pas un disque.
        for (const eye of eyeOffsets(radius)) {
          ctx.beginPath();
          ctx.arc(blob.x + eye.dx, y + eye.dy, eye.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }, [creatures, width, height, time]);

  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="text-sm font-medium">Creatures</figcaption>
      <div ref={wrapperRef} className="w-full min-w-0">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${creatures.length} creatures : la taille est le trait, le motif la perception, le remplissage l'energie`}
          className="block w-full rounded-lg border"
          style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        />
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "var(--souche-muted)" }}>
        Taille = trait, motif = perception (plein avec yeux, points, rayures), remplissage = energie. La couleur
        vient en quatrieme, jamais seule : le dessin se lit en niveaux de gris. Le mouvement est une respiration
        sous le seuil de distraction, et il est coupe si votre systeme demande moins d'animation.
      </p>
    </figure>
  );
}
