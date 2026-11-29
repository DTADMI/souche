"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useI18n } from "../i18n";
import { downloadBlob } from "../lib/export";
import { recordCanvas, webmName, webmSupported } from "../lib/recorder";
import {
  SEMIS_PRESETS,
  colonyStats,
  createColony,
  stepColony,
  type ColonyConfig,
  type ColonyState,
  type Semi,
  type SemisPreset,
} from "../../visual/colony";

/**
 * Le Semis : la colonie dessinee.
 *
 * POURQUOI UN CANVAS 2D, ET PAS DE LA 3D
 * Un canvas 2D tient soixante images par seconde sur un telephone, ne demande ni WebGL ni
 * dependance, et laisse le controle exact du trait. La profondeur est simulee par
 * l'echelle, l'ombre et le flou, ce qui suffit a lire une colonie. La 3D ajouterait une
 * dependance et un cout pour un gain que ce sujet ne demande pas.
 *
 * ACCESSIBILITE
 * Le canvas est une image annotee ; l'etat est aussi ecrit dans une region `role="status"`
 * (population, graines, generation). Avec `prefers-reduced-motion`, la boucle ne tourne
 * pas : on avance avec « Pas a pas », et rien ne bouge sans le consentement du lecteur.
 */

const LOGICAL_WIDTH = 720;
const LOGICAL_HEIGHT = 420;
const DT = 0.12;
const TRAIL = 240;

function makeConfig(preset: SemisPreset, foodPerDay: number, mutationSigma: number): ColonyConfig {
  const base = SEMIS_PRESETS[preset];
  return {
    ...base,
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    foodPerDay,
    mutationSigma,
  };
}

function drawBackground(ctx: CanvasRenderingContext2D, time: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  gradient.addColorStop(0, "#0a1020");
  gradient.addColorStop(0.55, "#101b2c");
  gradient.addColorStop(1, "#16233a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Halo de lumiere : la source qui fait pousser.
  const halo = ctx.createRadialGradient(LOGICAL_WIDTH * 0.72, 40, 10, LOGICAL_WIDTH * 0.72, 40, 320);
  halo.addColorStop(0, "rgba(255, 214, 138, 0.16)");
  halo.addColorStop(1, "rgba(255, 214, 138, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Sol : lignes tres douces, pour donner une profondeur sans decor.
  ctx.strokeStyle = "rgba(148, 190, 220, 0.06)";
  ctx.lineWidth = 1;
  for (let index = 1; index < 7; index += 1) {
    const y = (LOGICAL_HEIGHT / 7) * index;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_WIDTH, y);
    ctx.stroke();
  }

  // Poussiere lente : deux sinus suffisent, pas de particules a gerer.
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  for (let index = 0; index < 24; index += 1) {
    const x = (index * 97 + Math.sin(time * 0.15 + index) * 14 + LOGICAL_WIDTH) % LOGICAL_WIDTH;
    const y = (index * 53 + Math.cos(time * 0.11 + index * 2) * 10 + LOGICAL_HEIGHT) % LOGICAL_HEIGHT;
    ctx.beginPath();
    ctx.arc(x, y, 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSeed(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number, time: number): void {
  const pulse = 0.7 + Math.sin(time * 2.4 + phase) * 0.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "rgba(255, 205, 110, 0.85)";
  ctx.shadowBlur = 10 * pulse;
  ctx.fillStyle = `rgba(255, 216, 128, ${0.65 + pulse * 0.35})`;
  ctx.beginPath();
  ctx.moveTo(0, -4.5);
  ctx.lineTo(3, 0);
  ctx.lineTo(0, 4.5);
  ctx.lineTo(-3, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSemi(ctx: CanvasRenderingContext2D, semi: Semi, time: number): void {
  const { x, y, size, hue, phase } = semi;
  const bob = Math.sin(time * 1.8 + phase) * 1.6;
  const tilt = Math.sin(time * 1.2 + phase) * 0.12 + Math.max(-0.35, Math.min(0.35, semi.vy / 90));
  const flap = Math.sin(time * 5.5 + phase) * 0.32;
  const bodyW = 17 * size;
  const bodyH = 12 * size;
  const excitement = 1 + semi.eatFlash * 0.12;

  ctx.save();
  ctx.translate(x, y + bob);
  // Le corps suit le cap : une samare vole vers l'avant, elle ne glisse pas de cote.
  ctx.rotate(semi.heading);
  ctx.rotate(tilt);
  ctx.scale(excitement, excitement);

  // Ombre portee : ancre la creature au sol.
  ctx.save();
  ctx.translate(0, bodyH * 1.35);
  ctx.rotate(-tilt);
  ctx.rotate(-semi.heading);
  ctx.fillStyle = "rgba(4, 8, 16, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyW * 0.85, bodyH * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Aile membraneuse : deux lobes, comme une samare.
  ctx.save();
  ctx.rotate(flap);
  const wing = ctx.createLinearGradient(-bodyW, 0, -bodyW * 2.6, -bodyH * 1.6);
  wing.addColorStop(0, `hsla(${hue}, 62%, 74%, 0.55)`);
  wing.addColorStop(1, `hsla(${hue}, 62%, 88%, 0.08)`);
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.2, -bodyH * 0.1);
  ctx.bezierCurveTo(-bodyW * 1.1, -bodyH * 2.0, -bodyW * 2.4, -bodyH * 1.7, -bodyW * 1.95, -bodyH * 0.15);
  ctx.bezierCurveTo(-bodyW * 1.65, bodyH * 0.55, -bodyW * 0.8, bodyH * 0.45, -bodyW * 0.2, bodyH * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `hsla(${hue}, 55%, 85%, 0.25)`;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();

  // Corps : ovale incline, plus clair en haut.
  const body = ctx.createLinearGradient(0, -bodyH, 0, bodyH);
  body.addColorStop(0, `hsl(${hue}, 58%, 72%)`);
  body.addColorStop(1, `hsl(${hue}, 48%, 46%)`);
  if (semi.eatFlash > 0.05) {
    ctx.shadowColor = `hsla(${hue}, 90%, 70%, ${semi.eatFlash * 0.9})`;
    ctx.shadowBlur = 18 * semi.eatFlash;
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyW, bodyH, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Cerne de croissance : une generation = un anneau supplementaire, plafonne a quatre.
  const rings = Math.min(4, semi.generation % 5);
  for (let ring = 1; ring <= rings; ring += 1) {
    ctx.strokeStyle = `hsla(${hue}, 40%, 92%, ${0.1 + ring * 0.05})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyW - ring * 2.6, bodyH - ring * 1.8, 0.18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Deux yeux a l'avant, jamais de bouche : la creature regarde ou elle va, elle ne
  // sourit pas au lecteur.
  const eyeSize = 1.6 + semi.eye * 1.1;
  const blinking = Math.sin(time * 0.9 + phase * 3) > 0.985;
  for (const side of [-1, 1]) {
    const ex = bodyW * 0.38;
    const ey = side * bodyH * 0.3;
    if (blinking) {
      ctx.strokeStyle = "rgba(10, 16, 26, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ex - eyeSize * 0.8, ey);
      ctx.lineTo(ex + eyeSize * 0.8, ey);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = "rgba(10, 16, 26, 0.9)";
    ctx.beginPath();
    ctx.arc(ex, ey, eyeSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.arc(ex - eyeSize * 0.3, ey - eyeSize * 0.3, eyeSize * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nervure dorsale : rappelle la feuille, et donne une orientation au corps.
  ctx.strokeStyle = `hsla(${hue}, 45%, 30%, 0.35)`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-bodyW * 0.55, bodyH * 0.45);
  ctx.quadraticCurveTo(0, bodyH * 0.1, bodyW * 0.62, bodyH * 0.4);
  ctx.stroke();

  ctx.restore();
}

export function ColonyView() {
  const { t } = useI18n();
  const [preset, setPreset] = useState<SemisPreset>("meadow");
  const [foodPerDay, setFoodPerDay] = useState(SEMIS_PRESETS.meadow.foodPerDay);
  const [mutationSigma, setMutationSigma] = useState(SEMIS_PRESETS.meadow.mutationSigma);
  const [running, setRunning] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordNotice, setRecordNotice] = useState<string | null>(null);
  const canRecord = webmSupported();
  const initial = useMemo(
    () => createColony(makeConfig("meadow", SEMIS_PRESETS.meadow.foodPerDay, SEMIS_PRESETS.meadow.mutationSigma)),
    []
  );
  const [stats, setStats] = useState(() => colonyStats(initial));
  const [trail, setTrail] = useState<number[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<ColonyState>(initial);

  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const reset = useCallback(
    (nextPreset: SemisPreset, nextFood: number, nextSigma: number) => {
      const config = makeConfig(nextPreset, nextFood, nextSigma);
      stateRef.current = createColony(config);
      setStats(colonyStats(stateRef.current));
      setTrail([]);
    },
    []
  );

  const advance = useCallback(() => {
    stateRef.current = stepColony(stateRef.current, DT);
    setStats(colonyStats(stateRef.current));
    setTrail((previous) => {
      const next = previous.concat(stateRef.current.semis.length);
      return next.length > TRAIL ? next.slice(-TRAIL) : next;
    });
  }, []);

  // Dessin : une seule fonction, appelee par la boucle ou apres un pas.
  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = canvas.clientWidth || LOGICAL_WIDTH;
    const height = Math.round((width / LOGICAL_WIDTH) * LOGICAL_HEIGHT);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const time = stateRef.current.time;
    ctx.setTransform((width / LOGICAL_WIDTH) * dpr, 0, 0, (height / LOGICAL_HEIGHT) * dpr, 0, 0);
    drawBackground(ctx, time);
    for (const seed of stateRef.current.seeds) drawSeed(ctx, seed.x, seed.y, seed.phase, time);
    // Les petites creatures derriere, les grandes devant : profondeur par l'echelle.
    const ordered = stateRef.current.semis.slice().sort((a, b) => a.size - b.size);
    for (const semi of ordered) drawSemi(ctx, semi, time);
  }, []);

  useEffect(() => {
    paint();
  }, [paint]);

  useEffect(() => {
    if (!running || reducedMotion) return;
    let frame = 0;
    let previous = performance.now();
    const loop = (now: number) => {
      const elapsed = Math.min(120, now - previous);
      previous = now;
      if (elapsed > 0) advance();
      paint();
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [running, reducedMotion, advance, paint]);

  const onPreset = (value: SemisPreset) => {
    const base = SEMIS_PRESETS[value];
    setPreset(value);
    setFoodPerDay(base.foodPerDay);
    setMutationSigma(base.mutationSigma);
    reset(value, base.foodPerDay, base.mutationSigma);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border px-2 py-2"
        style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}>
        <button
          type="button"
          onClick={() => setRunning((value) => !value)}
          aria-pressed={running}
          title={running ? t("control.pause") : t("control.play")}
          className="rounded-md border px-3 py-1.5 text-sm font-medium"
          style={{ borderColor: "var(--souche-accent)", color: "var(--souche-text)" }}
        >
          {running ? t("control.pause") : t("control.play")}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            advance();
            paint();
          }}
          title={t("control.step")}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)", color: "var(--souche-text)" }}
        >
          {t("control.step")}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            reset(preset, foodPerDay, mutationSigma);
          }}
          title={t("control.reset")}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)", color: "var(--souche-text)" }}
        >
          {t("control.reset")}
        </button>
        <button
          type="button"
          disabled={recording || !canRecord}
          onClick={async () => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            setRecording(true);
            setRecordNotice(null);
            try {
              const blob = await recordCanvas(canvas, 6000);
              downloadBlob(webmName(canvas), blob);
              setRecordNotice(t("recorder.done"));
            } catch {
              setRecordNotice(t("recorder.error"));
            } finally {
              setRecording(false);
            }
          }}
          title={canRecord ? t("recorder.hint") : t("recorder.unsupported")}
          className="rounded-md border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          style={{ borderColor: "var(--souche-border)", color: "var(--souche-text)" }}
        >
          {recording ? t("recorder.recording") : t("recorder.start")}
        </button>

        <label className="flex items-center gap-2 text-sm">
          <span style={{ color: "var(--souche-muted)" }}>{t("colony.preset")}</span>
          <select
            className="rounded-md border px-2 py-1 text-sm"
              style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)", color: "var(--souche-text)" }}
            value={preset}
            onChange={(event) => onPreset(event.target.value as SemisPreset)}
            title={t("colony.presetHint")}
          >
            <option value="meadow">{t("colony.meadow")}</option>
            <option value="scarcity">{t("colony.scarcity")}</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span style={{ color: "var(--souche-muted)" }}>{t("colony.food")}</span>
          <input
            type="range"
            min={2}
            max={20}
            step={1}
            value={foodPerDay}
            onChange={(event) => setFoodPerDay(Number(event.target.value))}
            onPointerUp={() => reset(preset, foodPerDay, mutationSigma)}
            onKeyUp={() => reset(preset, foodPerDay, mutationSigma)}
            className="w-24"
            title={t("colony.foodHint")}
          />
          <span className="tabular-nums text-xs" style={{ color: "var(--souche-muted)" }}>{foodPerDay}</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span style={{ color: "var(--souche-muted)" }}>{t("colony.mutation")}</span>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={Math.round(mutationSigma * 100)}
            onChange={(event) => setMutationSigma(Number(event.target.value) / 100)}
            onPointerUp={() => reset(preset, foodPerDay, mutationSigma)}
            onKeyUp={() => reset(preset, foodPerDay, mutationSigma)}
            className="w-24"
            title={t("colony.mutationHint")}
          />
          <span className="tabular-nums text-xs" style={{ color: "var(--souche-muted)" }}>{Math.round(mutationSigma * 100)} %</span>
        </label>
      </div>

      {recordNotice ? (
        <p className="text-xs" role="status" aria-live="polite" style={{ color: "var(--souche-muted)" }}>
          {recordNotice}
        </p>
      ) : null}

      <div className="relative overflow-hidden rounded-xl border"
        style={{ borderColor: "var(--souche-border)", background: "#0a1020" }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={t("colony.canvas", {
            population: String(stats.population),
            seeds: String(stats.seeds),
          })}
          className="block w-full"
          style={{ aspectRatio: `${LOGICAL_WIDTH} / ${LOGICAL_HEIGHT}` }}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap gap-x-4 gap-y-1 bg-gradient-to-t from-black/55 to-transparent px-3 pb-2 pt-6 text-xs text-white/85">
          <span>{t("colony.population", { count: String(stats.population) })}</span>
          <span>{t("colony.seeds", { count: String(stats.seeds) })}</span>
          <span>{t("colony.generation", { generation: String(stats.generation) })}</span>
          <span>{t("colony.births", { count: String(stats.births) })}</span>
          <span>{t("colony.deaths", { count: String(stats.deaths) })}</span>
        </div>
      </div>

      {trail.length > 1 ? (
        <svg
          viewBox={`0 0 ${TRAIL} ${Math.max(1, Math.max(...trail))}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="h-10 w-full rounded-md border" style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        >
          <polyline
            points={trail.map((value, index) => `${index},${Math.max(1, Math.max(...trail)) - value}`).join(" ")}
            fill="none"
            stroke="var(--royal-blue, #3b6fe0)"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}

      <p className="text-xs leading-relaxed" role="status" aria-live="polite" style={{ color: "var(--souche-muted)" }}>
        {t("colony.caption", {
          time: stats.time.toFixed(2),
          population: String(stats.population),
          wing: stats.meanWing.toFixed(2),
          eye: stats.meanEye.toFixed(2),
          size: stats.meanSize.toFixed(2),
        })}
      </p>
      <p className="text-xs leading-relaxed" style={{ color: "var(--souche-muted)" }}>{t("colony.notice")}</p>
    </div>
  );
}
