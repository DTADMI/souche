import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { LIMITS, limit, validateConfig } from "../src/engine/index";
import { config } from "./helpers";

/**
 * Un registre de limites sans garde de derive ne tient pas : la documentation annonce
 * une borne, le code en applique une autre, et personne ne s'en apercoit avant qu'un
 * utilisateur ne bute dessus. Ce test compare les deux, ligne par ligne.
 */
const DOC = path.join(process.cwd(), "docs", "technical", "architecture.md");

describe("registre des limites", () => {
  it("chaque limite porte une grandeur et sa raison", () => {
    for (const [id, entry] of Object.entries(LIMITS)) {
      expect(entry.value, id).toBeGreaterThan(0);
      expect(Number.isFinite(entry.value), id).toBe(true);
      expect(entry.why.length, id).toBeGreaterThan(20);
    }
  });

  it("une borne basse reste sous sa borne haute", () => {
    expect(LIMITS["deme.size.min"].value).toBeLessThan(LIMITS["deme.size.max"].value);
    expect(LIMITS["deme.size.max"].value).toBeLessThan(LIMITS["population.max"].value);
  });

  it("le plafond de metapopulation tient dans la grille maximale", () => {
    const capacity = LIMITS["demes.max"].value * LIMITS["deme.size.max"].value;
    expect(LIMITS["population.max"].value).toBeLessThanOrEqual(capacity);
  });

  it("le registre est la source appliquee par la validation", () => {
    expect(validateConfig(config({ individualsPerDeme: limit("deme.size.max") })).ok).toBe(true);
    expect(validateConfig(config({ individualsPerDeme: limit("deme.size.max") + 1 })).ok).toBe(false);
    expect(validateConfig(config({ loci: limit("loci.max") + 1 })).ok).toBe(false);
    expect(validateConfig(config({ generations: limit("generations.max") + 1 })).ok).toBe(false);
  });
});

describe("documentation des limites", () => {
  it("porte exactement les grandeurs du registre, ligne par ligne", () => {
    const doc = fs.readFileSync(DOC, "utf8");
    const rows = [...doc.matchAll(/^\| `([a-zA-Z][a-zA-Z.]*)` \| (\d+(?:\.\d+)?) \|/gm)];

    expect(rows.length).toBe(Object.keys(LIMITS).length);
    for (const [, id, value] of rows) {
      const entry = LIMITS[id as keyof typeof LIMITS];
      expect(entry, `limite inconnue dans le document : ${id}`).toBeDefined();
      expect(Number(value), `grandeur documentee de ${id}`).toBe(entry.value);
    }
  });

  it("decrit les trois strategies qui accompagnent les plafonds", () => {
    const doc = fs.readFileSync(DOC, "utf8");

    expect(doc).toContain("Budget par image");
    expect(doc).toContain("Extinction declaree");
    expect(doc).toContain("Presets qui isolent un mecanisme");
  });

  it("declare les six qualites demandees (securite, accessibilite, efficacite, cache, observabilite, limites)", () => {
    const doc = fs.readFileSync(DOC, "utf8");

    for (const section of ["Securite", "Accessibilite", "Efficacite, cache, observabilite", "Limites et strategies"]) {
      expect(doc, `section manquante : ${section}`).toContain(section);
    }
  });
});
