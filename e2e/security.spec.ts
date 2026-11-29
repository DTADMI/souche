import { expect, test } from "@playwright/test";

/**
 * Les en-tetes de securite sont une propriete du serveur, pas du HTML.
 * Le test lit la reponse du preview : une meta dans le document ne le ferait pas passer.
 */
test("le preview envoie la politique de securite stricte", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);

  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["permissions-policy"]).toContain("camera=()");
});
