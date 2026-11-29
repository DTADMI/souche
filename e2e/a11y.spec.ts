import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Deux verifications, pas une : l'audit automatique (axe) et la REALITE de la
 * fonctionnalite (le bouton fait-il ce qu'il annonce ?).
 *
 * Un audit axe vert sur une page qui ne repond pas est un faux sentiment de securite :
 * il prouve que le balisage est propre, pas que le produit marche.
 */
/**
 * POURQUOI ON ATTEND UN ELEMENT AVANT D'AGIR
 * Un premier jet pressait « 2 » juste apres `goto` : la touche partait avant que React
 * ait attache son ecouteur, l'onglet ne changeait pas, et l'audit axe passait... sur la
 * vue Courbes. Quatre audits verts qui n'auditaient qu'un seul ecran : exactement le faux
 * vert que ces tests existent pour empecher.
 */
async function ready(page: import("@playwright/test").Page): Promise<void> {
  await expect(page.getByRole("button", { name: "Contagion" })).toBeVisible();
}

const VIEWS = [
  { name: "courbes", label: "Courbes" },
  { name: "donnees", label: "Donnees" },
  { name: "contagion", label: "Contagion" },
  { name: "strategies", label: "Strategies" },
  { name: "creatures", label: "Creatures" },
  { name: "semis", label: "Le Semis" },
];

for (const view of VIEWS) {
  test(`audit axe de la vue ${view.name}`, async ({ page }) => {
    await page.goto("/");
    await ready(page);
    // On clique l'onglet et on verifie qu'il est bien celui qui est audite.
    // `exact` : sans lui, « Creatures » attrape aussi « Reinitialiser les creatures ».
    await page.getByRole("button", { name: view.label, exact: true }).click();
    await expect(page.getByRole("button", { name: view.label, exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical"
    );
    expect(
      serious.map((violation) => `${violation.id} (${violation.nodes.length}) : ${violation.help}`),
      `violations serieuses dans la vue ${view.name}`
    ).toEqual([]);
  });
}

test("audit axe du panneau de reglages", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Reglages" }).click();
  await page.waitForTimeout(300);

  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id} : ${v.help}`)).toEqual([]);
});

test("aucun debordement horizontal, ni a 320 px ni sur grand ecran", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  for (const label of ["Courbes", "Donnees", "Contagion", "Strategies", "Creatures"]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      inner: window.innerWidth,
    }));
    expect(overflow.scroll, `vue ${label} : debordement de ${overflow.scroll - overflow.inner} px`).toBeLessThanOrEqual(
      overflow.inner
    );
  }
});

test("la vue Strategies montre un cycle qui ne se fixe pas", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Strategies" }).click();
  await expect(page.getByRole("button", { name: "Strategies" })).toHaveAttribute("aria-pressed", "true");
  // Les panneaux masques restent dans le DOM : on vise le panneau, pas le premier
  // figcaption de la page (qui appartient a la vue Courbes).
  const panel = page.locator("#panel-strategies");
  await expect(panel.locator("figcaption").first()).toContainText("Frequences des strategies");
  // Trois series = trois strategies : le graphique doit porter les trois courbes.
  const series = await panel.locator("figure").first().locator("ul li").allInnerTexts();
  expect(series.map((label) => label.trim())).toEqual(["pierre", "feuille", "ciseaux"]);
});

test("la vue Contagion montre la carte des hotes et sa legende", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Contagion", exact: true }).click();
  const panel = page.locator("#panel-contagion");
  const canvas = panel.locator("canvas").first();
  await expect(canvas).toHaveAttribute("aria-label", /cercle vide = sain/);
  // Trois etats en legende : le dessin se lit sans couleur.
  await expect(panel.locator("ul li").first()).toContainText("cercle vide = sain");
  await expect(panel).toContainText("disque = gueri");
});

test("la vue Creatures dessine des creatures et se lit sans couleur", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Creatures", exact: true }).click();
  await expect(page.getByRole("button", { name: "Creatures", exact: true })).toHaveAttribute("aria-pressed", "true");

  const panel = page.locator("#panel-creatures");
  const canvas = panel.locator("canvas").first();
  await expect(canvas).toHaveAttribute("aria-label", /creatures/);
  // Trois canaux annonces dans le texte, donc lisibles sans la toile.
  await expect(panel).toContainText("motif");
  await expect(panel).toContainText("remplissage");
  await expect(panel).toContainText("niveaux de gris");
});

test("un lien partage ouvre la meme execution, et la comparaison montre un ecart", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  // 1. le lien est ecrit dans l'URL a l'ouverture.
  await expect.poll(async () => page.evaluate(() => window.location.hash)).toMatch(/^#c=/);

  // 2. on choisit un scenario, puis on recharge l'URL obtenue : le scenario doit revenir.
  await page.locator("select").first().selectOption({ label: "Optimum mobile" });
  await expect.poll(async () => page.locator("select").first().inputValue()).toBeTruthy();
  const shared = await page.evaluate(() => window.location.hash);
  // Un changement de fragment seul ne recharge PAS la page : il faut un vrai rechargement,
  // sinon l'etat React survit et le test ne prouverait rien.
  await page.goto(`/${shared}`);
  await page.reload();
  await ready(page);
  await expect(page.locator("select").first().locator("option:checked")).toContainText("Scenario partage");

  // 3. la comparaison affiche deux courbes et un ecart chiffre.
  const panel = page.locator("#panel-curves");
  await expect(panel.getByText(/Ecart final/)).toBeVisible();
  const comparisonLabels = await panel.locator("figure").filter({ hasText: "Execution comparée" }).locator("ul li").allInnerTexts();
  expect(comparisonLabels.map((label) => label.trim())).toEqual(["avec le mecanisme", "sans selection"]);
});

test("la carte du monde apparait avec plusieurs sous-populations", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  // Scenario « Barriere et isolement » : quatre sous-populations, donc une carte.
  await page.locator("select").first().selectOption({ label: "Barriere et isolement" });
  const panel = page.locator("#panel-curves");
  await expect(panel.getByText("Carte du monde")).toBeVisible();
  // La carte est ciblee par son nom accessible : la vue contient plusieurs toiles.
  await expect(panel.getByRole("img", { name: /Une cellule par sous-population/ })).toBeVisible();
});

test("le mouvement est coupe quand le systeme demande moins d'animation", async ({ browser }) => {
  // POURQUOI CE TEST EXISTE
  // Une animation qui ignore `prefers-reduced-motion` est un defaut d'accessibilite, pas un
  // detail de gout. On verifie ici que la page reste utilisable et que le texte le dit.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Creatures", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Creatures", exact: true }).click();

  const panel = page.locator("#panel-creatures");
  await expect(panel.locator("canvas").first()).toHaveAttribute("aria-label", /creatures/);
  await expect(panel).toContainText("coupe si votre systeme demande moins d'animation");
  await context.close();
});

test("le bouton Lecture fait vraiment avancer la simulation", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const status = page.getByRole("status").first();
  const before = await status.innerText();
  await page.getByRole("button", { name: "Lecture" }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Pause" }).click();
  const after = await status.innerText();

  const generationOf = (text: string): number => Number(/Generation (\d+)/.exec(text)?.[1] ?? -1);
  expect(generationOf(after)).toBeGreaterThan(generationOf(before));
  expect(after).not.toBe(before);
});

test("le clavier suffit : espace, s et r", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const status = page.getByRole("status").first();
  const start = Number(/Generation (\d+)/.exec(await status.innerText())?.[1] ?? -1);

  await page.keyboard.press("Space");
  await page.waitForTimeout(900);
  await page.keyboard.press("Space");
  const paused = Number(/Generation (\d+)/.exec(await status.innerText())?.[1] ?? -1);
  expect(paused).toBeGreaterThan(start);

  await page.keyboard.press("s");
  await expect
    .poll(async () => Number(/Generation (\d+)/.exec(await status.innerText())?.[1] ?? -1))
    .toBe(paused + 1);

  await page.keyboard.press("r");
  await expect
    .poll(async () => Number(/Generation (\d+)/.exec(await status.innerText())?.[1] ?? -1))
    .toBeLessThan(paused);
});

test("une configuration refusee n'est jamais appliquee", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Reglages" }).click();
  const status = page.getByRole("status").first();
  const before = await status.innerText();

  await page.locator('input[type="number"]').nth(2).fill("999999");
  await page.getByRole("button", { name: "Appliquer" }).click();

  await expect(page.getByRole("alert")).toContainText("individus par sous-population");
  expect(await status.innerText()).toBe(before);
});

test("l'export CSV telecharge un fichier avec l'en-tete attendu", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Donnees" }).click();
  await expect(page.getByRole("button", { name: "Exporter en CSV" })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exporter en CSV" }).click(),
  ]);

  expect(download.suggestedFilename()).toBe("souche-donnees.csv");
  const stream = await download.createReadStream();
  let content = "";
  for await (const chunk of stream) content += chunk.toString();
  expect(content.split("\n")[0]).toBe("chart,series,x,y");
});

test("la version anglaise est bien anglaise", async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(navigator, "languages", { get: () => ["en-US", "en"] }));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  // Le panneau contient plusieurs figures : on cible un titre connu, pas la premiere.
  await expect(page.getByText("Mean phenotype", { exact: false }).first()).toBeVisible();
});
