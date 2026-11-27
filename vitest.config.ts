import { defineConfig } from "vitest/config";

/**
 * Perimetre des tests unitaires.
 *
 * POURQUOI CE FICHIER EXISTE
 * Sans lui, vitest ramassait aussi `e2e/*.spec.ts` (Playwright) et signalait un fichier
 * en echec alors que les 114 tests passaient : un hook qui bloque sur un faux echec finit
 * par etre contourne. Deux executeurs, deux perimetres, explicitement separes.
 */
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["node_modules/**", "e2e/**", "dist/**"],
    environment: "node",
  },
});
