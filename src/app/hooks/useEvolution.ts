import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { budgetOf, type BudgetState } from "../lib/budget";
import {
  PRESETS,
  chartsForRun,
  createDefaultFitnessCache,
  createSimulation,
  stepConcepts,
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
  applyConfig: (config: Preset["config"], concepts?: string[]) => void;
  concepts: string[];
  setConcepts: (ids: string[]) => void;
  /** Etat du budget : pas par image reellement executes, et raison de la borne. */
  budget: BudgetState;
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

function warmStart(preset: Preset, cache: ReturnType<typeof createDefaultFitnessCache>, concepts: string[]): SimulationState {
  let state = createSimulation(preset.config);
  for (let index = 0; index < PREWARM_GENERATIONS; index += 1) state = stepConcepts(state, { cache, concepts });
  return state;
}

export function useEvolution(initial: Preset = PRESETS[0]!): EvolutionControls {
  const [preset, setPresetState] = useState<Preset>(initial);
  const [concepts, setConceptsState] = useState<string[]>([]);
  const [state, setState] = useState<SimulationState>(() => warmStart(initial, createDefaultFitnessCache(), []));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(2);
  const cacheRef = useRef(createDefaultFitnessCache());

  /**
   * Le budget decide combien de pas tiennent dans une image. Au-dela, la simulation
   * ralentit d'elle-meme au lieu de figer la page, et le fait est signale : la
   * vitesse demandee n'est pas silencieusement ignoree, elle est bornee et expliquee.
   */
  const budget = useMemo<BudgetState>(
    () => budgetOf(state.config, speed),
    [speed, state.config],
  );

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      setState((previous) => {
        if (previous.individuals.length === 0) return previous;
        let next = previous;
        for (let index = 0; index < budget.stepsPerFrame; index += 1) {
          next = stepConcepts(next, { cache: cacheRef.current, concepts });
        }
        return next;
      });
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [budget.stepsPerFrame, concepts, running]);

  const play = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);
  const toggle = useCallback(() => setRunning((value) => !value), []);
  const step = useCallback(() => {
    setRunning(false);
    setState((previous) =>
      previous.individuals.length === 0 ? previous : stepConcepts(previous, { cache: cacheRef.current, concepts })
    );
  }, [concepts]);
  const reset = useCallback(
    (next?: Preset) => {
      const target = next ?? preset;
      cacheRef.current = createDefaultFitnessCache();
      setState(warmStart(target, cacheRef.current, concepts));
    },
    [preset, concepts]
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
  const applyConfig = useCallback((config: Preset["config"], nextConcepts?: string[]) => {
    const custom: Preset = {
      id: "personnalise",
      label: "Reglages personnalises",
      description: "Configuration ecrite a la main, verifiee contre le registre de limites.",
      config,
    };
    const chosen = nextConcepts ?? concepts;
    setPresetState(custom);
    setRunning(false);
    setConceptsState(chosen);
    cacheRef.current = createDefaultFitnessCache();
    setState(warmStart(custom, cacheRef.current, chosen));
  }, [concepts]);

  const setConcepts = useCallback((ids: string[]) => {
    setRunning(false);
    setConceptsState(ids);
    cacheRef.current = createDefaultFitnessCache();
    setState((previous) => warmStart({ ...preset, config: previous.config }, cacheRef.current, ids));
  }, [preset]);

  const charts = useMemo(() => chartsForRun(state), [state]);

  return {
    state,
    running,
    speed,
    preset,
    charts,
    play,
    pause,
    toggle,
    step,
    reset: () => reset(),
    setSpeed,
    setPreset,
    applyConfig,
    concepts,
    setConcepts,
    budget,
  };
}
