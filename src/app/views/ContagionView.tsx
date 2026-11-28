import { useMemo } from "react";

import { ChartCanvas } from "../charts/ChartCanvas";
import { EpidemicMap } from "./EpidemicMap";
import { localizeCharts } from "../charts/localize";
import { useI18n } from "../i18n";
import type { useEpidemic } from "../hooks/useEpidemic";

/** Vue « contagion » : la meme demarche, une autre echelle de temps (jours, pas generations). */
export function ContagionView({ epidemic }: { epidemic: ReturnType<typeof useEpidemic> }) {
  const { t, td, has } = useI18n();
  const daily = epidemic.daily;
  // R0 entre dans la note du graphique S-I-R : il doit suivre les parametres courants.
  const charts = useMemo(() => localizeCharts(epidemic.charts, { td, has }, { r0: epidemic.r0 }), [epidemic.charts, epidemic.r0, td, has]);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed" style={{ color: "var(--souche-muted)" }}>
        {t("status.r0", { r0: epidemic.r0.toFixed(2) })} — {t("status.day", { day: daily?.day ?? 0 })} ·{" "}
        {t("status.infected", { count: daily?.infected ?? 0 })}
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        <EpidemicMap health={epidemic.state.health} population={epidemic.state.config.population} />
        {charts.map((chart) => (
          <ChartCanvas key={chart.id} spec={chart} />
        ))}
      </div>
    </div>
  );
}
