import { expect, test } from "@playwright/test";

/**
 * Le Semis : la colonie dessinee doit etre joignable, commandable, et son etat annonce.
 *
 * On ne clique pas dans le canvas : un clic a des coordonnees casse au premier changement
 * de simulation. Ce qui est verifie : l'onglet, le nom accessible du canvas, le pas a pas,
 * et l'absence de debordement a 320 px.
 */
test("le semis se charge et annonce son etat", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Contagion" })).toBeVisible();
  await page.getByRole("button", { name: "Le Semis", exact: true }).click();
  await expect(page.getByRole("button", { name: "Le Semis", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("canvas[aria-label^='Colonie de']")).toBeVisible();
});

test("le pas a pas avance la colonie", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Contagion" })).toBeVisible();
  await page.getByRole("button", { name: "Le Semis", exact: true }).click();

  await page.getByRole("button", { name: "Pause" }).click();
  const status = page.locator('#panel-colony [role="status"]');
  const before = await status.innerText();
  await page.getByRole("button", { name: "Pas a pas" }).click();
  await expect(status).not.toHaveText(before);
});

test("le semis enregistre une video webm dans le navigateur", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Contagion" })).toBeVisible();
  await page.getByRole("button", { name: "Le Semis", exact: true }).click();

  const supported = await page.evaluate(
    () => typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype
  );
  test.skip(!supported, "MediaRecorder ou captureStream absent de ce moteur");

  const downloadPromise = page.waitForEvent("download", { timeout: 25_000 });
  await page.getByRole("button", { name: "Enregistrer 6 s" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.webm$/);
});

test("rien ne deborde a 320 px dans le semis", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Contagion" })).toBeVisible();
  await page.getByRole("button", { name: "Le Semis", exact: true }).click();
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `debordement de ${overflow} px`).toBeLessThanOrEqual(0);
});
