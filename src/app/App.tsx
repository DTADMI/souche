import { useCallback, useEffect, useState } from "react";

import { decodeShareLink, writeShareLink } from "./lib/share";

import { PRESETS } from "../engine/index";
import { LIMITS } from "../engine/limits";
import { useEvolution } from "./hooks/useEvolution";
import { EPIDEMIC_PRESET, useEpidemic } from "./hooks/useEpidemic";
import { useGame } from "./hooks/useGame";
import { useI18n } from "./i18n";
import { ContagionView } from "./views/ContagionView";
import { ColonyView } from "./views/ColonyView";
import { CurvesView } from "./views/CurvesView";
import { DataView } from "./views/DataView";
import { CreaturesView } from "./views/CreaturesView";
import { StrategiesView } from "./views/StrategiesView";
import { SettingsPanel } from "./views/SettingsPanel";

type Tab = "curves" | "data" | "contagion" | "strategies" | "creatures" | "colony";

/**
 * Coquille de l'application : trois vues, une barre de commandes qui reste visible, et
 * une ligne d'etat annoncee (aria-live) pour que rien ne se passe en silence.
 */
export function App() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("curves");
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Lien partageable : le fragment d'URL porte la configuration, et il est lu AVANT la
  // premiere execution pour que la page s'ouvre deja sur le scenario partage.
  const initialPreset = (() => {
    if (typeof window === "undefined") return PRESETS[0]!;
    const decoded = decodeShareLink(window.location.hash);
    if (!decoded.ok || !decoded.config) return PRESETS[0]!;
    return { id: "partage", label: "Scenario partage", description: "", config: decoded.config };
  })();
  const evolution = useEvolution(initialPreset);
  const epidemic = useEpidemic(EPIDEMIC_PRESET);
  const game = useGame();

  const active =
    tab === "contagion" ? "contagion" : tab === "strategies" ? "strategies" : tab === "creatures" ? "creatures" : "evolution";
  const running = active === "contagion" ? epidemic.running : active === "strategies" ? game.running : evolution.running;

  const toggle = useCallback(() => {
    if (tab === "colony") return;
    if (active === "contagion") epidemic.toggle();
    else if (active === "strategies") game.toggle();
    else evolution.toggle();
  }, [active, epidemic, evolution, game, tab]);

  const step = useCallback(() => {
    if (tab === "colony") return;
    if (active === "contagion") epidemic.step();
    else if (active === "strategies") game.step();
    else evolution.step();
  }, [active, epidemic, evolution, game, tab]);

  const reset = useCallback(() => {
    if (tab === "colony") return;
    if (active === "contagion") epidemic.reset();
    else if (active === "strategies") game.reset();
    else evolution.reset();
  }, [active, epidemic, evolution, game, tab]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === " " || event.code === "Space") {
        event.preventDefault();
        toggle();
      } else if (event.key === "s" || event.key === "S") {
        step();
      } else if (event.key === "r" || event.key === "R") {
        reset();
      } else if (event.key === "?") {
        setHelpOpen((value) => !value);
      } else if (event.key === "1") setTab("curves");
      else if (event.key === "2") setTab("data");
      else if (event.key === "3") setTab("contagion");
      else if (event.key === "4") setTab("strategies");
      else if (event.key === "5") setTab("creatures");
      else if (event.key === "6") setTab("colony");
      else if (event.key === "Escape") setHelpOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reset, step, toggle]);

  // Ecriture du lien : a chaque changement de configuration, sans empiler l'historique.
  useEffect(() => {
    writeShareLink(evolution.state.config);
  }, [evolution.state.config]);

  const generation = evolution.state.generation;
  const population = evolution.state.individuals.length;
  const day = epidemic.daily?.day ?? 0;
  const infected = epidemic.daily?.infected ?? 0;
  const gameGeneration = game.state.generation;
  const gameAlive = game.state.players.length;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-4 px-3 py-4 sm:px-5 sm:py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("app.title")}</h1>
        <p className="text-sm" style={{ color: "var(--souche-muted)" }}>
          {t("app.subtitle")}
        </p>
        <p className="text-xs" style={{ color: "var(--souche-muted)" }}>
          {t("app.privacy")}
        </p>
      </header>

      <nav aria-label={t("app.title")} className="flex flex-wrap items-center gap-1 pb-1">
        {(
          [
            { id: "curves" as Tab, label: t("tab.curves"), key: "1" },
            { id: "data" as Tab, label: t("tab.data"), key: "2" },
            { id: "contagion" as Tab, label: t("tab.contagion"), key: "3" },
            { id: "strategies" as Tab, label: t("tab.strategies"), key: "4" },
            { id: "creatures" as Tab, label: t("tab.creatures"), key: "5" },
            { id: "colony" as Tab, label: t("tab.colony"), key: "6" },
          ] as const
        ).map((entry) => (
          <button
            key={entry.id}
            id={`tab-${entry.id}`}
            type="button"
            aria-pressed={tab === entry.id}
            aria-controls={`panel-${entry.id}`}
            onClick={() => setTab(entry.id)}
            title={`${entry.label} (${entry.key})`}
            className="rounded-md border px-3 py-1.5 text-sm transition-colors"
            style={{
              borderColor: tab === entry.id ? "var(--souche-accent)" : "var(--souche-border)",
              background: tab === entry.id ? "color-mix(in srgb, var(--souche-accent) 12%, transparent)" : "var(--souche-panel)",
              color: "var(--souche-text)",
            }}
          >
            {entry.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSettingsOpen((value) => !value)}
          aria-expanded={settingsOpen}
          title={t("settings.title")}
          className="rounded-md border px-2.5 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        >
          {t("settings.title")}
        </button>
        <button
          type="button"
          onClick={() => setHelpOpen((value) => !value)}
          aria-expanded={helpOpen}
          title={`${t("tab.help")} (?)`}
          className="ml-auto rounded-md border px-2.5 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        >
          {t("tab.help")}
        </button>
      </nav>

      {tab === "creatures" || tab === "colony" ? null : (
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border px-2 py-2"
        style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}>
        <button
          type="button"
          onClick={toggle}
          aria-pressed={running}
          title={`${running ? t("control.pause") : t("control.play")} (Espace)`}
          className="rounded-md border px-3 py-1.5 text-sm font-medium"
          style={{ borderColor: "var(--souche-accent)", color: "var(--souche-text)" }}
        >
          {running ? t("control.pause") : t("control.play")}
        </button>
        <button
          type="button"
          onClick={step}
          title={`${t("control.step")} (S)`}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
        >
          {t("control.step")}
        </button>
        <button
          type="button"
          onClick={reset}
          title={`${t("control.reset")} (R)`}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
        >
          {t("control.reset")}
        </button>
        <p className="text-xs" style={{ color: "var(--souche-muted)" }} aria-live="polite" role="status">
          {tab === "contagion"
            ? `${t("status.day", { day })} · ${t("status.infected", { count: infected })}`
            : tab === "strategies"
              ? `${t("status.generation", { generation: gameGeneration })} · ${t("status.alive", { count: gameAlive })}`
              : `${t("status.generation", { generation })} · ${t("status.population", { count: population })}`}
        </p>
        {evolution.budget.throttled ? (
          // Le budget n'interdit rien : il borne les pas par image et le dit. Sans cette
          // ligne, la vitesse demandee semblerait ignoree sans raison.
          <p
            className="text-xs"
            style={{ color: "var(--souche-muted)" }}
            aria-live="polite"
            role="status"
            title={t("budget.pairs", { pairs: evolution.budget.pairs, budget: 4000 })}
          >
            {t("budget.throttled", {
              steps: evolution.budget.stepsPerFrame,
              requested: evolution.budget.requested,
            })}
          </p>
        ) : null}
        <span className="ml-auto hidden text-xs sm:inline" style={{ color: "var(--souche-muted)" }}>
          {t("control.shortcuts")}
        </span>
      </div>
      )}

      {settingsOpen ? (
        <SettingsPanel
          config={evolution.state.config}
          concepts={evolution.concepts}
          onApply={(config, concepts) => {
            evolution.applyConfig(config, concepts);
            setTab("curves");
          }}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}

      <main className="flex-1">
        <section id="panel-curves" aria-labelledby="tab-curves" hidden={tab !== "curves"}>
          <CurvesView controls={evolution} onShowData={() => setTab("data")} />
        </section>
        <section id="panel-data" aria-labelledby="tab-data" hidden={tab !== "data"}>
          <DataView
            state={evolution.state}
            charts={
              tab === "contagion" ? epidemic.charts : tab === "strategies" ? game.charts : evolution.charts
            }
          />
        </section>
        <section id="panel-contagion" aria-labelledby="tab-contagion" hidden={tab !== "contagion"}>
          <ContagionView epidemic={epidemic} />
        </section>
        <section id="panel-strategies" aria-labelledby="tab-strategies" hidden={tab !== "strategies"}>
          <StrategiesView game={game} />
        </section>
        <section id="panel-creatures" aria-labelledby="tab-creatures" hidden={tab !== "creatures"}>
          <CreaturesView />
        </section>
        <section id="panel-colony" aria-labelledby="tab-colony" hidden={tab !== "colony"}>
          <ColonyView />
        </section>
      </main>

      {helpOpen ? (
        <section
          aria-label={t("help.title")}
          className="rounded-lg border p-3 text-sm"
          style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
        >
          <h2 className="text-sm font-semibold">{t("help.title")}</h2>
          <p className="mt-1 leading-relaxed" style={{ color: "var(--souche-muted)" }}>
            {t("help.body")}
          </p>
          <h3 className="mt-3 text-sm font-semibold">{t("limits.title")}</h3>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--souche-muted)" }}>
            {t("limits.body")} ({LIMITS["population.max"].value} / {LIMITS["loci.max"].value})
          </p>
        </section>
      ) : null}

      <footer className="text-xs" style={{ color: "var(--souche-muted)" }}>
        {t("app.privacy")}
      </footer>
    </div>
  );
}
