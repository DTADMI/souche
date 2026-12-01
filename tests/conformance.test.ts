import { describe, expect, it } from "vitest";
import cases from "../src/conformance/cases.json";
import golden from "../src/conformance/golden.json";
import { runAll, type ConformanceCase } from "../src/conformance/runner";
import type { stepGeneration } from "../src/engine";

/**
 * Conformite du moteur, cote SOURCE.
 *
 * La meme suite tourne dans `nebula-forge-web` sur la copie : c'est ce qui remplace
 * l'egalite au byte comme garantie. Ce qui doit rester identique est le resultat,
 * pas le fichier, et la reference (golden.json) est partagee et identique des deux
 * cotes, verifiee par scripts/nf-check-souche-parity.mjs dans le depot racine.
 */
const corpus = cases as ConformanceCase[];

describe("conformite du moteur", () => {
  it("reproduit la reference, cas par cas", () => {
    const observed = runAll(corpus);
    for (const testCase of corpus) {
      expect(observed[testCase.id], `cas ${testCase.id}`).toEqual(
        (golden as Record<string, unknown>)[testCase.id],
      );
    }
  });

  it("couvre chaque mecanisme du moteur", () => {
    const ids = corpus.map((testCase) => testCase.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "derive",
        "selection",
        "clines",
        "disruption",
        "optimum-mouvant",
        "espace-grille",
        "speciation-epistasis",
        "liaison",
        "dominance",
        "optimum-oscillant",
      ]),
    );
  });

  it("un pas qui ne calcule rien ne passe pas", () => {
    // Meme garde que cote demonstration : la suite compare un resultat, pas une forme.
    const noop = ((state: unknown) => state) as unknown as typeof stepGeneration;
    const observed = runAll(corpus, noop);
    for (const testCase of corpus) {
      expect(observed[testCase.id], `cas ${testCase.id}`).not.toEqual(
        (golden as Record<string, unknown>)[testCase.id],
      );
    }
  });
});
