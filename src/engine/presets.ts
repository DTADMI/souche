import type { SoucheConfig } from "./types";

/**
 * Scenarios de depart. Chacun isole UN mecanisme : c'est ce qui rend la
 * demonstration pedagogique plutot que spectaculaire.
 */
export interface Preset {
  id: string;
  label: string;
  description: string;
  config: SoucheConfig;
}

const base: SoucheConfig = {
  seed: 42,
  demes: 1,
  individualsPerDeme: 200,
  loci: 8,
  mutationRate: 0.001,
  effectSize: 0.25,
  selectionWidth: 0,
  optimum: [0],
  migrationRate: 0,
  assortativeMating: 0,
  generations: 200,
};

export const PRESETS: Preset[] = [
  {
    id: "derive",
    label: "Derive seule",
    description:
      "Aucune selection, aucune mutation, aucune migration : les frequences alleliques marchent au hasard. Sert de temoin : toute deviation visible dans un autre scenario vient d'un mecanisme ajoute.",
    config: { ...base, seed: 7, selectionWidth: 0, mutationRate: 0, generations: 200 },
  },
  {
    id: "selection",
    label: "Selection directionnelle",
    description:
      "Un optimum eloigne du phenotype moyen tire la population vers lui : le phenotype moyen monte, la variance se reduit autour du nouvel optimum.",
    config: {
      ...base,
      seed: 11,
      selectionWidth: 1.5,
      optimum: [6],
      individualsPerDeme: 300,
      generations: 150,
    },
  },
  {
    id: "clines",
    label: "Cline et migration",
    description:
      "Huit sous-populations reliees par migration, chacune avec son optimum : la selection locale et le flux genique se disputent le phenotype, et un cline apparait.",
    config: {
      ...base,
      seed: 23,
      demes: 8,
      individualsPerDeme: 120,
      selectionWidth: 1,
      optimum: [0, 2, 4, 6, 8, 10, 12, 14],
      migrationRate: 0.02,
      generations: 400,
    },
  },
  {
    id: "disruption",
    label: "Selection disruptive et homogamie",
    description:
      "Deux optimiumes opposes et une homogamie forte : la population se scinde en deux groupes de phenotype, et le Fst monte. C'est l'amorce d'une speciation, pas une speciation demontree.",
    config: {
      ...base,
      seed: 31,
      demes: 2,
      individualsPerDeme: 250,
      selectionWidth: 0.8,
      optimum: [0, 12],
      migrationRate: 0.01,
      assortativeMating: 1.5,
      generations: 500,
    },
  },
];

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
