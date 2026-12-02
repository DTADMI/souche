import { useMemo } from "react";

import type { ChartSpec } from "../../engine/charts";
import { localizeCharts } from "../charts/localize";
import { useI18n } from "../i18n";
import { StructurePanel } from "./StructurePanel";
import type { SimulationState } from "../../engine/index";
import { chartsToCsv, downloadText } from "../lib/export";

/**
 * Chemin sans canvas : les memes grandeurs en table.
 *
 * POURQUOI CE N'EST PAS UN DOUBLON
 * Une toile est invisible pour un lecteur d'ecran, non copiable et non exportable. Cette
 * vue porte les memes nombres, ce qui en fait le chemin d'accessibilite ET la sortie
 * qu'on peut relire apres coup. On n'y montre que les 20 dernieres valeurs : la table
 * complete est exportable en CSV (tache P2-07).
 */
export function DataView({ charts: source, state }: { charts: ChartSpec[]; state: SimulationState }) {
  const { t, td, has, number } = useI18n();
  const charts = useMemo(() => localizeCharts(source, { td, has }), [source, td, has]);

  return (
    <div className="flex flex-col gap-5">
      <StructurePanel state={state} />
      <div>
        <h2 className="text-base font-semibold">{t("data.title")}</h2>
        <p className="text-sm" style={{ color: "var(--souche-muted)" }}>
          {t("data.caption")}
        </p>
        <button
          type="button"
          className="mt-2 rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
          title={t("export.csv")}
          onClick={() => downloadText("souche-donnees.csv", chartsToCsv(charts), "text/csv")}
        >
          {t("export.csv")}
        </button>
      </div>

      {charts.length === 0 ? <p className="text-sm">{t("data.empty")}</p> : null}

      {charts.map((chart) => {
        const series = chart.series.map((item) => item.label);
        const points = chart.series[0]?.points ?? [];
        const tail = points.slice(-20);

        return (
          <section key={chart.id} aria-labelledby={`data-${chart.id}`} className="flex flex-col gap-2">
            <h3 id={`data-${chart.id}`} className="text-sm font-medium">
              {chart.title}
            </h3>
            {/*
              La zone est focalisable : axe (mobile, 320 px) a signale « scrollable-region-focusable ».
              Une region qui defile sans pouvoir etre atteinte au clavier est un contenu invisible
              pour qui n'utilise pas la souris. Les en-tetes se coupent aussi, pour que le tableau
              tienne a 320 px sans defiler du tout.
            */}
            <div
              className="overflow-x-auto rounded-lg border"
              style={{ borderColor: "var(--souche-border)" }}
              tabIndex={0}
              role="region"
              aria-label={chart.title}
            >
              <table className="w-full text-xs">
                <caption className="sr-only">{chart.title}</caption>
                <thead>
                  <tr style={{ color: "var(--souche-muted)" }}>
                    <th scope="col" className="px-1 py-1 text-left break-words sm:px-2">
                      {chart.xLabel}
                    </th>
                    {series.map((label) => (
                      <th key={label} scope="col" className="px-1 py-1 text-right break-words sm:px-2">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tail.map((point, index) => (
                    <tr key={`${chart.id}-${index}`} className="border-t" style={{ borderColor: "var(--souche-border)" }}>
                      <th scope="row" className="px-1 py-1 text-left font-normal sm:px-2">
                        {formatNumber(point.x, number)}
                      </th>
                      {chart.series.map((item) => (
                        <td key={item.label} className="px-1 py-1 text-right tabular-nums sm:px-2">
                          {formatNumber(item.points[index]?.y ?? Number.NaN, number)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function formatNumber(value: number, format: (value: number, decimals: number) => string): string {
  if (!Number.isFinite(value)) return "-";
  return format(value, Math.abs(value) >= 100 ? 0 : 2);
}
