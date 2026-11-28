import { useCallback, useEffect, useMemo, useState } from "react";

import { createEpidemic, epidemicCharts, r0, stepEpidemic, type EpidemicConfig, type EpidemicState } from "../../engine/index";

/** Meme pilotage que l'evolution, un jour a la fois : une epidemie se compte en jours. */
export const EPIDEMIC_PRESET: EpidemicConfig = {
  seed: 7,
  population: 500,
  initialInfected: 3,
  contactsPerDay: 6,
  transmission: 0.1,
  infectiousDays: 7,
  // Espace : la contagion avance de proche en proche. Mesure : pic 368 au jour 55 avec
  // voisinage 1, contre 1206 au jour 10 en melange global.
  space: { neighbourhood: 1 },
  days: 365,
};

/**
 * Jours deja parcourus a l'ouverture, pour la meme raison que l'evolution : une courbe
 * d'un seul point n'apprend rien. Trente jours suffisent a voir la montee.
 */
const PREWARM_DAYS = 30;

function warmStart(config: EpidemicConfig): EpidemicState {
  let state = createEpidemic(config);
  for (let day = 0; day < PREWARM_DAYS; day += 1) {
    const last = state.history[state.history.length - 1];
    if (!last || last.infected === 0) break;
    state = stepEpidemic(state);
  }
  return state;
}

export function useEpidemic(config: EpidemicConfig = EPIDEMIC_PRESET) {
  const [state, setState] = useState<EpidemicState>(() => warmStart(config));
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      setState((previous) => {
        const last = previous.history[previous.history.length - 1];
        if (!last || last.infected === 0) return previous;
        return stepEpidemic(previous);
      });
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [running]);

  const toggle = useCallback(() => setRunning((value) => !value), []);
  const step = useCallback(() => {
    setRunning(false);
    setState((previous) => {
      const last = previous.history[previous.history.length - 1];
      if (!last || last.infected === 0) return previous;
      return stepEpidemic(previous);
    });
  }, []);
  const reset = useCallback(() => {
    setRunning(false);
    setState(warmStart(config));
  }, [config]);

  const charts = useMemo(() => epidemicCharts(state), [state]);
  const daily = state.history[state.history.length - 1];

  return { state, running, charts, daily, r0: r0(config), toggle, step, reset };
}
