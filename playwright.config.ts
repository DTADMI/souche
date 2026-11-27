import { defineConfig, devices } from "@playwright/test";

/**
 * Verification dans un vrai navigateur.
 *
 * POURQUOI UN SERVEUR DE PREVIEW ET PAS DEV
 * On verifie ce qui sera servi : le bundle construit, sans rechargement a chaud ni source
 * non minimisee. Un test qui passe en dev et echoue en production n'a rien verifie.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:5193",
    trace: "off",
    // Le telechargement est une fonctionnalite testee : elle doit etre autorisee
    // explicitement, sinon le test verifie un fichier que le navigateur refuse.
    acceptDownloads: true,
    // Langue de reference des tests : le francais, langue du studio. Un test dedie
    // verifie la version anglaise, plutot que de laisser le navigateur decider pour tous.
    locale: "fr-CA",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
    {
      // Chromium en viewport mobile : WebKit n'est pas installe sur ce poste, et le
      // moteur de rendu n'est pas ce qu'on verifie ici, c'est la mise en page a 320 px.
      name: "mobile-320",
      use: { ...devices["Desktop Chrome"], viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
  ],
  webServer: {
    command: "pnpm preview --port 5193 --strictPort --host 127.0.0.1",
    url: "http://127.0.0.1:5193",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
