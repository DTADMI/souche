import { useEffect, useRef, useState } from "react";

import type { ChartSpec } from "../../engine/charts";
import { useI18n } from "../i18n";
import { barRects, niceTicks, plotBox, projectPoints, specExtent } from "./geometry";

/**
 * Rendu d'une description de graphique (ChartSpec) sur une toile.
 *
 * POURQUOI LE TITRE ET LA LEGENDE SONT EN HTML, PAS DANS LA TOILE
 * Un texte dessine au canvas n'est ni selectionnable, ni lisible par un lecteur d'ecran,
 * ni traduisible par le navigateur. Seules les marques (lignes, barres, points, grille)
 * vont dans la toile ; le sens reste du texte.
 */
export function ChartCanvas({ spec, height = 220 }: { spec: ChartSpec; height?: number }) {
  const { number } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(600);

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
    // La largeur vient du CSS (w-full), jamais d'un style en ligne : une largeur en dur
    // fait grandir le conteneur, donc la mesure suivante, donc la toile - une boucle qui
    // debordait a 600 px sur un ecran de 320.
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const styles = getComputedStyle(document.documentElement);
    const border = styles.getPropertyValue("--souche-border").trim() || "#22304a";
    const muted = styles.getPropertyValue("--souche-muted").trim() || "#9aa8c4";

    const box = plotBox(width, height);
    const { x, y } = specExtent(spec);

    // Grille et graduations : elles disent l'echelle, sans quoi une courbe ne dit rien.
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const yTicks = niceTicks(y, 4);
    const yStep = yTicks.length > 1 ? Math.abs((yTicks[1] ?? 0) - (yTicks[0] ?? 0)) : Math.abs(y.max - y.min);
    const yDecimals = decimalsFor(yStep);
    for (const tick of yTicks) {
      // Une seule graduation, donc un seul point : le premier, pas le deuxieme.
      const [gridPoint] = projectPoints([{ x: x.min, y: tick }], x, y, box);
      if (!gridPoint) continue;
      const yPos = gridPoint.y;
      ctx.beginPath();
      ctx.moveTo(box.x, yPos);
      ctx.lineTo(box.x + box.width, yPos);
      ctx.stroke();
      // Un zero negatif venu d'une marge de calcul s'affichait « -0,00 » : ce n'est pas
      // une valeur, c'est un artefact d'arrondi, et il inquiete pour rien.
      ctx.fillText(number(Math.abs(tick) < 1e-9 ? 0 : tick, yDecimals), box.x - 6, yPos);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const xTicks = niceTicks(x, 4);
    const xStep = xTicks.length > 1 ? Math.abs((xTicks[1] ?? 0) - (xTicks[0] ?? 0)) : Math.abs(x.max - x.min);
    const xDecimals = decimalsFor(xStep);
    for (const tick of xTicks) {
      const [axisPoint] = projectPoints([{ x: tick, y: y.min }], x, y, box);
      if (!axisPoint) continue;
      ctx.fillText(number(Math.abs(tick) < 1e-9 ? 0 : tick, xDecimals), axisPoint.x, box.y + box.height + 6);
    }

    // Serie par serie : lignes, aires, barres ou points.
    spec.series.forEach((series) => {
      const points = series.points;
      if (points.length === 0) return;
      ctx.strokeStyle = series.color;
      ctx.fillStyle = series.color;

      if (spec.kind === "bars") {
        for (const rect of barRects(points, x, y, box)) {
          ctx.globalAlpha = 0.85;
          ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
        }
        ctx.globalAlpha = 1;
        return;
      }

      if (spec.kind === "scatter") {
        for (const point of projectPoints(points, x, y, box)) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }

      const projected = projectPoints(points, x, y, box);
      if (spec.kind === "area") {
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.moveTo(projected[0]!.x, box.y + box.height);
        for (const point of projected) ctx.lineTo(point.x, point.y);
        ctx.lineTo(projected[projected.length - 1]!.x, box.y + box.height);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      projected.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.stroke();
    });
  }, [spec, width, height, number]);

  return (
    <figure className="flex min-w-0 flex-col gap-1">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-medium">
        <span>{spec.title}</span>
        <span className="text-xs font-normal" style={{ color: "var(--souche-muted)" }}>
          {spec.xLabel} / {spec.yLabel}
        </span>
      </figcaption>
      <div ref={wrapperRef} className="w-full min-w-0">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${spec.title} : ${spec.xLabel} par ${spec.yLabel}`}
          className="block w-full rounded-lg border"
          style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        />
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Legende">
        {spec.series.map((series) => (
          <li key={series.label} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-1.5 w-4 rounded-full" style={{ backgroundColor: series.color }} />
            {series.label}
          </li>
        ))}
      </ul>
      {spec.note ? (
        <p className="text-xs leading-relaxed" style={{ color: "var(--souche-muted)" }}>
          {spec.note}
        </p>
      ) : null}
    </figure>
  );
}

/**
 * Nombre de decimales utiles pour un pas donne.
 *
 * POURQUOI PAS UNE PRECISION FIXE
 * Une premiere version affichait « 2.1 » huit fois de suite sur un axe gradue tous les
 * 0,02 : huit etiquettes identiques sur un axe n'informent pas, elles donnent l'impression
 * que la courbe est plate. La precision se deduit donc du pas, pas de l'ordre de grandeur.
 */
function decimalsFor(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 2;
  // Les pas sont 1, 2 ou 5 x 10^n : le nombre de decimales est donc exactement
  // -floor(log10(pas)). Un pas de 5 n'a pas besoin de « 5,0 ».
  return Math.min(4, Math.max(0, -Math.floor(Math.log10(step))));
}
