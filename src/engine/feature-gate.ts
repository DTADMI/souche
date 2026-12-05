/**
 * Porte des briques experimentales du moteur (`simulation.ts`).
 *
 * POURQUOI UNE PORTE PLUTOT QU'UN BRANCHEMENT DIRECT
 * Brancher six briques d'un coup change la biologie produite, donc la reference de conformite
 * de `souche` (11 cas). La porte impose trois choses, dans cet ordre :
 * 1. chaque brique a un drapeau, FERME par defaut ;
 * 2. un drapeau ferme doit produire exactement les empreintes actuelles ;
 * 3. un drapeau OUVERT sans brique branchee doit ECHOUER, pas ne rien faire.
 *
 * Le point 3 est le plus important et le moins évident : un drapeau qui ne fait rien est un
 * mensonge d'interface. Il laisserait croire qu'une experience tourne, et la mesure compare-
 * rait deux executions identiques en concluant que la brique ne change rien.
 *
 * Decision : `nebula-forge/docs/technical/adr-001-ecologie-dans-le-moteur.md`.
 */
export type EngineFeature = "energy" | "biomes" | "interactions";

export type EngineFeatures = Record<EngineFeature, boolean>;

/** Toutes fermees : l'etat par defaut ne doit rien changer au moteur. */
export const DEFAULT_ENGINE_FEATURES: EngineFeatures = { energy: false, biomes: false, interactions: false };

export function resolveEngineFeatures(partial?: Partial<EngineFeatures>): EngineFeatures {
  return { ...DEFAULT_ENGINE_FEATURES, ...(partial ?? {}) };
}

/** Briques effectivement branchees dans `stepGeneration`. A completer brique par brique. */
export const WIRED_ENGINE_FEATURES: ReadonlySet<EngineFeature> = new Set<EngineFeature>([
  // Etape 2 de l'ADR-001 : la capacite de charge d'un deme depend de son adequation, donc de
  // la nourriture qu'il peut tirer de sa niche. Mesure avant/apres dans le test du pas.
  "energy",
  // Etape 3 : gradient de ressource par position. Sans `biomes` dans la configuration, la
  // qualite vaut 1 partout, donc la brique est neutre.
  "biomes",
  // Etape 3, fin : evitement de la consanguinite (preference de genotype dissimilaire).
  "interactions",
]);

export class UnwiredFeatureError extends Error {
  constructor(public readonly features: EngineFeature[]) {
    super(
      `drapeau(s) actif(s) sans brique branchee : ${features.join(", ")}. ` +
        "Une brique s'active apres avoir ete branchee et mesuree (ADR-001), jamais avant : " +
        "sinon la mesure compare deux executions identiques et conclut a tort que la brique ne change rien.",
    );
    this.name = "UnwiredFeatureError";
  }
}

/** Leve une erreur si un drapeau est ouvert alors que sa brique n'est pas branchee. */
export function assertFeaturesWired(features: EngineFeatures): void {
  const unwired = (Object.keys(features) as EngineFeature[]).filter(
    (feature) => features[feature] && !WIRED_ENGINE_FEATURES.has(feature),
  );
  if (unwired.length > 0) throw new UnwiredFeatureError(unwired);
}

/** Vrai si toutes les briques sont fermees : la seule configuration qui doit etre identique a la reference. */
export function allFeaturesClosed(features: EngineFeatures): boolean {
  return (Object.keys(features) as EngineFeature[]).every((feature) => !features[feature]);
}
