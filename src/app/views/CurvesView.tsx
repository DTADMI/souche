import { ChartCanvas } from "../charts/ChartCanvas";
import { PRESETS } from "../../engine/index";
import { useI18n } from "../i18n";
import type { EvolutionControls } from "../hooks/useEvolution";

/** Vue « courbes » : ce que le mecanisme produit, un graphique par grandeur. */
export function CurvesView({ controls, onShowData }: { controls: EvolutionControls; onShowData: () => void }) {
  const { t } = useI18n();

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
              const found = PRESETS.find((preset) => preset.id === event.target.value);
              if (found) controls.setPreset(found);
            }}
            title={controls.preset.description}
          >
            {PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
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
        {controls.preset.description}
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        {controls.charts.map((chart) => (
          <ChartCanvas key={chart.id} spec={chart} />
        ))}
      </div>
    </div>
  );
}
