import { useMemo } from "react";

import { useI18n } from "../i18n";
import { buildStructure } from "../lib/structure";
import type { SimulationState } from "../../engine/index";

/**
 * Panneau de structure : ou est la variation, et quel deme s'ecarte.
 *
 * Pourquoi il existe : les courbes donnent des moyennes dans le temps, jamais la
 * repartition dans l'espace. Ici chaque deme porte son effectif, sa moyenne, son
 * ecart-type et son ecart a la moyenne generale, et la decomposition de variance dit
 * quelle part de la variation est geographique.
 *
 * Deux noms, deux quantites : la « part entre demes » vient d'une ANOVA, le Fst est la
 * differenciation des frequences alleliques calculee par le moteur. Les confondre serait
 * une faute de vocabulaire et une erreur de lecture.
 */
export function StructurePanel({ state }: { state: SimulationState }) {
  const { t, number } = useI18n();
  const structure = useMemo(() => buildStructure(state), [state]);
  const percent = (value: number) => `${(value * 100).toFixed(1)} %`;

  if (structure.people === 0) {
    return <p className="text-sm" style={{ color: "var(--souche-muted)" }}>{t("structure.empty")}</p>;
  }

  return (
    <section aria-label={t("structure.title")} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("structure.title")}</h3>
      <p className="text-xs" style={{ color: "var(--souche-muted)" }}>{t("structure.caption")}</p>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
        <div>
          <dt style={{ color: "var(--souche-muted)" }}>{t("structure.between")}</dt>
          <dd className="font-mono">{percent(structure.betweenShare)}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--souche-muted)" }}>{t("structure.within")}</dt>
          <dd className="font-mono">{percent(structure.withinShare)}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--souche-muted)" }}>{t("structure.fst")}</dt>
          <dd className="font-mono">{structure.fst.toFixed(3)}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--souche-muted)" }}>{t("structure.emptyDemes")}</dt>
          <dd className="font-mono">{structure.emptyDemes}</dd>
        </div>
      </dl>

      <table className="w-full border-collapse text-xs">
        <caption className="sr-only">{t("structure.tableCaption")}</caption>
        <thead>
          <tr style={{ color: "var(--souche-muted)" }}>
            <th scope="col" className="px-1 py-1 text-left">{t("structure.deme")}</th>
            <th scope="col" className="px-1 py-1 text-right">{t("structure.people")}</th>
            <th scope="col" className="px-1 py-1 text-right">{t("structure.mean")}</th>
            <th scope="col" className="px-1 py-1 text-right">{t("structure.sd")}</th>
            <th scope="col" className="px-1 py-1 text-right">{t("structure.shift")}</th>
          </tr>
        </thead>
        <tbody>
          {structure.demes.map((deme) => (
            <tr key={deme.deme} className="border-t" style={{ borderColor: "var(--souche-border)" }}>
              <th scope="row" className="px-1 py-1 text-left font-medium">
                {t("structure.demeLabel", { n: deme.deme + 1 })}
                {deme.empty ? ` (${t("structure.dead")})` : ""}
              </th>
              <td className="px-1 py-1 text-right font-mono">{deme.people}</td>
              <td className="px-1 py-1 text-right font-mono">{number(deme.mean, 2)}</td>
              <td className="px-1 py-1 text-right font-mono">{number(deme.sd, 2)}</td>
              <td className="px-1 py-1 text-right font-mono">{deme.shift.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {structure.mostDivergent ? (
        <p className="text-xs" style={{ color: "var(--souche-muted)" }}>
          {t("structure.mostDivergent", {
            deme: structure.mostDivergent.deme + 1,
            shift: structure.mostDivergent.shift.toFixed(2),
          })}
        </p>
      ) : null}
    </section>
  );
}
