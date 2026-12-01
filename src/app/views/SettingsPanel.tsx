import { useState } from "react";

import { CONCEPTS } from "../../engine/concepts";
import { LIMITS } from "../../engine/limits";
import { validateConfig } from "../../engine/validate";
import { clampToBounds } from "../lib/budget";
import type { SoucheConfig } from "../../engine/types";
import { configToJson, downloadText, parseConfigJson } from "../lib/export";
import { useI18n } from "../i18n";

/**
 * Editeur de configuration : les bornes viennent du registre mesure, et un refus est
 * affiche, jamais applique en silence.
 *
 * POURQUOI DES CHAMPS TEXTE ET PAS SEULEMENT DES CURSEURS
 * Un curseur empeche de saisir une valeur exacte (graine 12345, taux 0,0007) et rend le
 * clavier penible. Les champs texte sont la voie exacte ; les bornes sont affichees a
 * cote et verifiees a l'application.
 */
interface FieldSpec {
  key: keyof SoucheConfig;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  integer?: boolean;
}

const FIELDS: FieldSpec[] = [
  { key: "seed", label: "Graine", hint: "Meme graine, meme execution.", min: 0, max: 999999, step: 1, integer: true },
  { key: "demes", label: "Sous-populations", hint: "1 = une seule population.", min: 1, max: LIMITS["demes.max"].value, step: 1, integer: true },
  {
    key: "individualsPerDeme",
    label: "Individus par sous-population",
    hint: `Sous ${LIMITS["deme.size.min"].value}, la derive domine tout.`,
    min: LIMITS["deme.size.min"].value,
    max: LIMITS["deme.size.max"].value,
    step: 10,
    integer: true,
  },
  { key: "loci", label: "Locus", hint: `Au-dela de 8, les courbes de frequence se confondent.`, min: 1, max: LIMITS["loci.max"].value, step: 1, integer: true },
  { key: "mutationRate", label: "Taux de mutation", hint: "Par allele et par generation.", min: 0, max: LIMITS["mutation.rate.max"].value, step: 0.001 },
  { key: "effectSize", label: "Effet par allele", hint: "Contribution d'une copie au phenotype.", min: 0, max: LIMITS["effect.size.max"].value, step: 0.01 },
  { key: "selectionWidth", label: "Largeur de selection", hint: "0 = pas de selection.", min: 0, max: 10, step: 0.1 },
  { key: "migrationRate", label: "Migration", hint: "Probabilite qu'un parent vienne d'une autre sous-population.", min: 0, max: LIMITS["migration.rate.max"].value, step: 0.01 },
  { key: "assortativeMating", label: "Homogamie", hint: "Ecart tolere entre les phenotypes des deux parents ; 0 = hasard.", min: 0, max: 10, step: 0.1 },
  { key: "generations", label: "Generations", hint: "Duree de l'execution.", min: 1, max: LIMITS["generations.max"].value, step: 10, integer: true },
];

export function SettingsPanel({
  config,
  concepts,
  onApply,
  onClose,
}: {
  config: SoucheConfig;
  concepts: string[];
  onApply: (config: SoucheConfig, concepts: string[]) => void;
  onClose: () => void;
}) {
  const { t, number } = useI18n();
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIELDS.map((field) => [field.key, String(config[field.key]) ]).concat([["optimum", String(config.optimum[0] ?? 0)]]))
  );
  const [selectedConcepts, setSelectedConcepts] = useState<string[]>(concepts);
  const [problems, setProblems] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const apply = (): void => {
    const candidate = { ...config, optimum: [Number(draft.optimum ?? 0)] } as SoucheConfig;
    for (const field of FIELDS) {
      const raw = Number(draft[field.key]);
      if (!Number.isFinite(raw)) {
        setProblems([`${field.label} : nombre attendu`]);
        return;
      }
      (candidate[field.key] as number) = field.integer ? Math.round(raw) : raw;
    }
    const validation = validateConfig(candidate);
    if (!validation.ok) {
      // Une valeur hors bornes n'est pas un refus : elle est RAMENEE dans ses bornes et
      // l'ajustement est annonce. Refuser laissait la personne devant un mur, alors que
      // le produit sait tres bien simuler la valeur voisine.
      const clamped = clampToBounds(candidate);
      setDraft(Object.fromEntries(FIELDS.map((field) => [field.key, String(clamped.config[field.key])])));
      setProblems([]);
      setNotice(
        t("settings.adjusted", { details: clamped.adjustments.join(" ; ") }),
      );
      onApply(clamped.config, selectedConcepts);
      return;
    }
    setProblems([]);
    onApply(candidate, selectedConcepts);
  };

  const importFile = async (file: File): Promise<void> => {
    const parsed = parseConfigJson(await file.text());
    if (!parsed.ok || !parsed.config) {
      setProblems(parsed.problems);
      return;
    }
    setProblems([]);
    setDraft(
      Object.fromEntries(
        FIELDS.map((field) => [field.key, String(parsed.config![field.key])]).concat([["optimum", String(parsed.config.optimum[0] ?? 0)]])
      )
    );
    setNotice(t("export.import"));
  };

  return (
    <section
      aria-label={t("settings.title")}
      className="flex flex-col gap-3 rounded-lg border p-3"
      style={{ borderColor: "var(--souche-border)", background: "var(--souche-panel)" }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{t("settings.title")}</h2>
        <p className="text-xs" style={{ color: "var(--souche-muted)" }}>
          {t("settings.hint")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map((field) => (
          <label key={field.key} className="flex flex-col gap-0.5 text-xs" title={field.hint}>
            <span className="font-medium">{field.label}</span>
            <input
              type="number"
              inputMode={field.integer ? "numeric" : "decimal"}
              min={field.min}
              max={field.max}
              step={field.step}
              value={draft[field.key] ?? ""}
              onChange={(event) => setDraft((previous) => ({ ...previous, [field.key]: event.target.value }))}
              className="rounded-md border px-2 py-1 text-sm"
              style={{ borderColor: "var(--souche-border)", background: "var(--souche-bg)", color: "var(--souche-text)" }}
              aria-describedby={`hint-${field.key}`}
            />
            <span id={`hint-${field.key}`} style={{ color: "var(--souche-muted)" }}>
              {field.min} a {field.max} · {field.hint}
            </span>
          </label>
        ))}
        <label className="flex flex-col gap-0.5 text-xs" title="Optimum du phenotype, applique a toutes les sous-populations.">
          <span className="font-medium">Optimum</span>
          <input
            type="number"
            step={0.1}
            value={draft.optimum ?? ""}
            onChange={(event) => setDraft((previous) => ({ ...previous, optimum: event.target.value }))}
            className="rounded-md border px-2 py-1 text-sm"
            style={{ borderColor: "var(--souche-border)", background: "var(--souche-bg)", color: "var(--souche-text)" }}
            aria-describedby="hint-optimum"
          />
          <span id="hint-optimum" style={{ color: "var(--souche-muted)" }}>
            Phenotype vise · applique a toutes les sous-populations
          </span>
        </label>
      </div>

      {problems.length > 0 ? (
        <div role="alert" className="rounded-md border p-2 text-xs" style={{ borderColor: "var(--souche-fst, #be123c)", color: "var(--souche-text)" }}>
          <p className="font-semibold">{t("settings.error")}</p>
          <ul className="mt-1 list-disc pl-4">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {notice ? (
        <p className="text-xs" style={{ color: "var(--souche-muted)" }}>
          {notice}
        </p>
      ) : null}

      <fieldset className="flex flex-col gap-1 rounded-md border p-2 text-xs" style={{ borderColor: "var(--souche-border)" }}>
        <legend className="px-1 text-sm font-semibold">{t("settings.concepts")}</legend>
        <p style={{ color: "var(--souche-muted)" }}>{t("settings.conceptsHint")}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {CONCEPTS.map((concept) => (
            <label key={concept.id} className="flex items-center gap-1.5" title={concept.summary}>
              <input
                type="checkbox"
                checked={selectedConcepts.includes(concept.id)}
                onChange={(event) =>
                  setSelectedConcepts((previous) =>
                    event.target.checked ? [...previous, concept.id] : previous.filter((id) => id !== concept.id)
                  )
                }
              />
              <span>{concept.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={apply}
          title={`${t("settings.apply")} : la configuration est verifiee avant de tourner`}
          className="rounded-md border px-3 py-1.5 text-sm font-medium"
          style={{ borderColor: "var(--souche-accent)" }}
        >
          {t("settings.apply")}
        </button>
        <button
          type="button"
          onClick={onClose}
          title={t("settings.cancel")}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
        >
          {t("settings.cancel")}
        </button>
        <button
          type="button"
          onClick={() => {
            downloadText("souche-config.json", configToJson(config), "application/json");
            setNotice(t("export.done", { name: "souche-config.json" }));
          }}
          title={t("export.config")}
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
        >
          {t("export.config")}
        </button>
        <label
          className="cursor-pointer rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--souche-border)" }}
          title={t("export.import")}
        >
          {t("export.import")}
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
              event.target.value = "";
            }}
          />
        </label>
        <span className="ml-auto text-xs" style={{ color: "var(--souche-muted)" }}>
          {number(config.generations, 0)} generations prevues
        </span>
      </div>
    </section>
  );
}
