import { useState } from "react";

import { BlobCanvas } from "./BlobCanvas";
import { ChartCanvas } from "../charts/ChartCanvas";
import { useI18n } from "../i18n";
import { runForage, type ForageConfig } from "../../engine/index";

/**
 * Vue « creatures » : la population de nourriture, dessinee, avec son cerveau.
 *
 * POURQUOI CETTE VUE EXISTE
 * Les courbes disent ce qui arrive a une moyenne ; elles ne montrent jamais qui est la. Un
 * dessin par creature avec trois canaux (taille, motif, remplissage) montre la diversite que
 * la moyenne cache, et se lit sans couleur.
 */
const CONFIG: ForageConfig = {
  seed: 5,
  initialPopulation: 90,
  foodPerDay: 130,
  foodEnergy: 6,
  moveCost: 0.04,
  halfSaturation: 5,
  mutationSigma: 0.05,
  initialEnergy: 12,
  initialTraitMean: 1.5,
  seasonAmplitude: 0.5,
  seasonPeriod: 40,
  carrionYield: 4,
  carrionDelay: 2,
  carrionDecay: 0.2,
  days: 120,
  brainHidden: 4,
  brainMutation: 0.08,
};

export function CreaturesView() {
  const { t } = useI18n();
  const [state, setState] = useState(() => runForage(CONFIG));
  const [running, setRunning] = useState(false);

  const advance = (days: number): void => {
    setState((previous) => runForage({ ...previous.config, days: previous.day + days }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setRunning((value) => !value);
            if (!running) advance(5);
          }}
          aria-pressed={running}
          title={running ? t("control.pause") : t("control.play")}
          className="rounded-md border px-3 py-1.5 text-sm font-medium"
          style={{ borderColor: "var(--souche-accent)", color: "var(--souche-text)" }}
        >
          {running ? t("control.pause") : t("control.play")}
        </button>
        <button
          type="button"
          onClick={() => advance(5)}
          title={t("control.advance")}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
        >
          {t("control.advance")}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setState(runForage(CONFIG));
          }}
          title={t("control.resetCreatures")}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
        >
          {t("control.resetCreatures")}
        </button>
        <p className="text-xs" role="status" aria-live="polite" style={{ color: "var(--souche-muted)" }}>
          {t("status.day", { day: state.day })} · {t("status.creatures", { count: state.foragers.length })}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <BlobCanvas
          creatures={state.foragers.map((forager) => ({
            id: forager.id,
            size: forager.size,
            speed: forager.speed,
            sense: forager.sense,
            energy: Math.max(0, Math.min(1, forager.energy / (state.config.initialEnergy * Math.max(1, forager.size)))),
          }))}
        />
        <ChartCanvas
          spec={{
            id: "brain-effort-view",
            kind: "line",
            title: "Effort moyen decide",
            xLabel: "jour",
            yLabel: "effort",
            series: [
              {
                label: "effort moyen",
                color: "#7c3aed",
                // Le jour 0 n'a pas encore d'effort (aucune creature n'a decide) : le tracer
                // donnerait une fausse chute verticale a l'ouverture.
                points: state.history.slice(1).map((day) => ({ x: day.day, y: day.meanEffort })),
              },
            ],
            note: "L'effort multiplie la recherche ET le cout : le cerveau arbitre, la selection tranche.",
          }}
        />
      </div>
    </div>
  );
}
