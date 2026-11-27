import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  PRESETS,
  chartsForRun,
  createDefaultFitnessCache,
  createSimulation,
  stepGeneration,
  type Preset,
  type SimulationState,
} from "../../engine/index";

/**
 * Pilotage d'une execution : lecture, pause, pas a pas, reinitialisation.
 *
 * POURQUOI UNE FILE D'ATTENTE PLUTOT QU'UNE BOUCLE DANS LE RENDU
 * Avancer la simulation dans le corps du rendu la ferait avancer AUSSI en mode pause
 * (chaque rendu, y compris un redimensionnement), et deux rendus concurrents
 * produiraient deux pas pour une image. Ici, un seul `requestAnimationFrame` avance
 * l'etat, et seulement quand la lecture est demandee.
 */
export interface EvolutionControls {
  state: SimulationState;
  running: boolean;
  speed: number;
  preset: Preset;
  charts: ReturnType<typeof chartsForRun>;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  step: () => void;
  reset: () => void;
  setSpeed: (value: number) => void;
  setPreset: (preset: Preset) => void;
  applyConfig: (config: Preset["config"]) => void;
}

/**
 * Generations deja parcourues a l'ouverture.
 *
 * POURQUOI PAS ZERO
 * Un graphique avec un seul point n'apprend rien : il faut une fenetre pour voir une
 * pente. L'ouverture avance donc quelques generations (mesure : environ 80 ms pour 40
 * generations a 200 individus), et l'etat affiche dit exactement ou l'on en est.
 */
const PREWARM_GENERATIONS = 40;

function warmStart(preset: Preset, cache: ReturnType<typeof createDefaultFitnessCache>): SimulationState {
  let state = createSimulation(preset.config);
  for (let index = 0; index < PREWARM_GENERATIONS; index += 1) state = stepGeneration(state, { cache });
  return state;
}

export function useEvolution(initial: Preset = PRESETS[0]!): EvolutionControls {
  const [preset, setPresetState] = useState<Preset>(initial);
  const [state, setState] = useState<SimulationState>(() => warmStart(initial, createDefaultFitnessCache()));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(2);
  const cacheRef = useRef(createDefaultFitnessCache());

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      setState((previous) => {
        if (previous.individuals.length === 0) return previous;
        let next = previous;
        for (let index = 0; index < speed; index += 1) next = stepGeneration(next, { cache: cacheRef.current });
        return next;
      });
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [running, speed]);

  const play = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);
  const toggle = useCallback(() => setRunning((value) => !value), []);
  const step = useCallback(() => {
    setRunning(false);
    setState((previous) => (previous.individuals.length === 0 ? previous : stepGeneration(previous, { cache: cacheRef.current })));
  }, []);
  const reset = useCallback(
    (next?: Preset) => {
      const target = next ?? preset;
      cacheRef.current = createDefaultFitnessCache();
      setState(warmStart(target, cacheRef.current));
    },
    [preset]
  );
  const setPreset = useCallback(
    (next: Preset) => {
      setPresetState(next);
      setRunning(false);
      reset(next);
    },
    [reset]
  );

  /**
   * Applique une configuration ecrite a la main. Le scenario affiche devient
   * « personnalise » : sans cela, l'interface pretendrait montrer un scenario du catalogue
   * alors qu'elle montre autre chose, et le select mentirait.
   */
  const applyConfig = useCallback((config: Preset["config"]) => {
    const custom: Preset = {
      id: "personnalise",
      label: "Reglages personnalises",
      description: "Configuration ecrite a la main, verifiee contre le registre de limites.",
      config,
    };
    setPresetState(custom);
    setRunning(false);
    cacheRef.current = createDefaultFitnessCache();
    setState(warmStart(custom, cacheRef.current));
  }, []);

  const charts = useMemo(() => chartsForRun(state), [state]);

  return { state, running, speed, preset, charts, play, pause, toggle, step, reset: () => reset(), setSpeed, setPreset, applyConfig };
}
