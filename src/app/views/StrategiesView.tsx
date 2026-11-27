import { useMemo } from "react";

import { ChartCanvas } from "../charts/ChartCanvas";
import { localizeCharts } from "../charts/localize";
import { GAME_PRESETS } from "../../engine/index";
import { useI18n } from "../i18n";
import type { useGame } from "../hooks/useGame";

/** Vue « strategies » : qui gagne depend de la frequence, pas d'une force intrinseque. */
export function StrategiesView({ game }: { game: ReturnType<typeof useGame> }) {
  const { t, td, has } = useI18n();
  const charts = useMemo(() => localizeCharts(game.charts, { td, has }), [game.charts, td, has]);
  const preset = GAME_PRESETS.find((candidate) => candidate.id === (game.state.config.seed === 11 ? "rps" : ""));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex max-w-full flex-wrap items-center gap-2 text-sm">
          <span style={{ color: "var(--souche-muted)" }}>{t("control.scenario")}</span>
          <select
            className="max-w-[65vw] min-w-0 rounded-md border px-2 py-1 text-sm sm:max-w-none"
            style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)", color: "var(--souche-text)" }}
            value={game.config.seed}
            onChange={(event) => {
              const found = GAME_PRESETS.find((candidate) => String(candidate.config.seed) === event.target.value);
              if (found) game.applyConfig(found.config);
            }}
            title={has("game.rps.description") ? td("game.rps.description") : ""}
          >
            {GAME_PRESETS.map((candidate) => (
              <option key={candidate.id} value={candidate.config.seed}>
                {has(`game.${candidate.id}.label`) ? td(`game.${candidate.id}.label`) : candidate.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm leading-relaxed" style={{ color: "var(--souche-muted)" }}>
        {(preset && has(`game.${preset.id}.description`) ? td(`game.${preset.id}.description`) : null) ??
          GAME_PRESETS.find((candidate) => candidate.config.seed === game.config.seed)?.description}
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        {charts.map((chart) => (
          <ChartCanvas key={chart.id} spec={chart} />
        ))}
      </div>
    </div>
  );
}
