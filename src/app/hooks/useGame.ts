import { useCallback, useEffect, useMemo, useState } from "react";

import { GAME_PRESETS, createGame, gameCharts, runGame, stepGame, type GameConfig, type GameState } from "../../engine/index";

/**
 * Pilotage du module de jeux : meme contrat que l'evolution et la contagion, pour que
 * l'interface n'ait qu'une seule facon de commander une simulation.
 *
 * POURQUOI UN PRE-ECHAUFFEMENT ICI AUSSI
 * Les frequences de depart sont proches de 1/3 : un graphique sans histoire ne montre
 * aucun cycle. Vingt generations suffisent a voir la premiere onde.
 */
const PREWARM_GENERATIONS = 20;

function warmStart(config: GameConfig): GameState {
  const warm = runGame({ ...config, generations: PREWARM_GENERATIONS });
  return warm;
}

export function useGame(initial: GameConfig = GAME_PRESETS[0]!.config) {
  const [config, setConfig] = useState<GameConfig>(initial);
  const [state, setState] = useState<GameState>(() => warmStart(initial));
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      setState((previous) => (previous.players.length === 0 ? previous : stepGame(previous)));
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [running]);

  const toggle = useCallback(() => setRunning((value) => !value), []);
  const step = useCallback(() => {
    setRunning(false);
    setState((previous) => (previous.players.length === 0 ? previous : stepGame(previous)));
  }, []);
  const reset = useCallback(() => {
    setRunning(false);
    setState(warmStart(config));
  }, [config]);
  const applyConfig = useCallback((next: GameConfig) => {
    setRunning(false);
    setConfig(next);
    setState(warmStart(next));
  }, []);

  const charts = useMemo(() => gameCharts(state), [state]);
  return { config, state, running, charts, toggle, step, reset, applyConfig };
}
