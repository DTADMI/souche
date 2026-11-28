import { useMemo, useState } from "react";

import { ChartCanvas } from "../charts/ChartCanvas";
import { localizeCharts } from "../charts/localize";
import { WorldMap } from "./WorldMap";
import { STRIPPABLE, compareRuns, type ComparisonInput } from "../lib/compare";
import { PRESETS } from "../../engine/index";
import { useI18n } from "../i18n";
import type { EvolutionControls } from "../hooks/useEvolution";

/** Vue « courbes » : ce que le mecanisme produit, un graphique par grandeur. */
export function CurvesView({ controls, onShowData }: { controls: EvolutionControls; onShowData: () => void }) {
  const { t, td, has } = useI18n();
  const translator = { td, has };
  const charts = useMemo(() => localizeCharts(controls.charts, translator), [controls.charts, t, has]);
  const options = controls.preset.id === "personnalise" || controls.preset.id === "partage" ? [...PRESETS, controls.preset] : PRESETS;
  const [strip, setStrip] = useState<ComparisonInput["strip"]>("selection");
  const comparison = useMemo(
    () => compareRuns({ config: controls.state.config, strip }),
    [controls.state.config, strip]
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex max-w-full flex-wrap items-center gap-2 text-sm">
          <span style={{ color: "var(--souche-muted)" }}>{t("control.preset")}</span>
          <select
            className="max-w-[65vw] min-w-0 rounded-md border px-2 py-1 text-sm sm:max-w-none"
            style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)", color: "var(--souche-text)" }}
            value={controls.preset.id}
            onChange={(event) => {
              const found = options.find((preset) => preset.id === event.target.value);
              if (found) controls.setPreset(found);
            }}
            title={has(`preset.${controls.preset.id}.description`) ? td(`preset.${controls.preset.id}.description`) : controls.preset.description}
          >
            {options.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {has(`preset.${preset.id}.label`) ? td(`preset.${preset.id}.label`) : preset.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex max-w-full flex-wrap items-center gap-2 text-sm">
          <span style={{ color: "var(--souche-muted)" }}>{t("control.speed")}</span>
          <input
            type="range"
            min={1}
            max={10}
            value={controls.speed}
            onChange={(event) => controls.setSpeed(Number(event.target.value))}
            className="w-28 accent-sky-400"
            title={`${t("control.speed")} : ${controls.speed}`}
          />
        </label>
        <button
          type="button"
          onClick={onShowData}
          className="ml-auto text-xs underline underline-offset-4"
          style={{ color: "var(--souche-muted)" }}
          title={t("data.caption")}
        >
          {t("data.title")}
        </button>
      </div>

      <p className="text-sm leading-relaxed" style={{ color: "var(--souche-muted)" }}>
        {has(`preset.${controls.preset.id}.description`) ? td(`preset.${controls.preset.id}.description`) : controls.preset.description}
      </p>


      {controls.state.config.demes > 1 ? (
        <WorldMap
          input={{
            perDeme: controls.state.history[controls.state.history.length - 1]?.perDeme ?? [],
            optimum: controls.state.config.optimum,
            columns: controls.state.config.space?.columns,
          }}
        />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        {charts.map((chart) => (
          <ChartCanvas key={chart.id} spec={chart} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2">
          <span style={{ color: "var(--souche-muted)" }}>{t("compare.title")}</span>
          <select
            className="rounded-md border px-2 py-1 text-sm"
            style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)", color: "var(--souche-text)" }}
            value={strip}
            onChange={(event) => setStrip(event.target.value as ComparisonInput["strip"])}
            title={t("compare.hint")}
          >
            {STRIPPABLE.map((mechanism) => (
              <option key={mechanism} value={mechanism}>
                {t(`compare.strip.${mechanism}`)}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs" style={{ color: "var(--souche-muted)" }}>
          {t("compare.difference", { value: comparison.difference.toFixed(2) })}
        </p>
      </div>

      <ChartCanvas spec={comparison.chart} />

    </div>
  );
}
