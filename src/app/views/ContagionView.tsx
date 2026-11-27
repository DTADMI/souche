import { ChartCanvas } from "../charts/ChartCanvas";
import { useI18n } from "../i18n";
import type { useEpidemic } from "../hooks/useEpidemic";

/** Vue « contagion » : la meme demarche, une autre echelle de temps (jours, pas generations). */
export function ContagionView({ epidemic }: { epidemic: ReturnType<typeof useEpidemic> }) {
  const { t } = useI18n();
  const daily = epidemic.daily;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed" style={{ color: "var(--souche-muted)" }}>
        {t("status.r0", { r0: epidemic.r0.toFixed(2) })} — {t("status.day", { day: daily?.day ?? 0 })} ·{" "}
        {t("status.infected", { count: daily?.infected ?? 0 })}
      </p>
      <div className="grid gap-5 lg:grid-cols-2">
        {epidemic.charts.map((chart) => (
          <ChartCanvas key={chart.id} spec={chart} />
        ))}
      </div>
    </div>
  );
}
