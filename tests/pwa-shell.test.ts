import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/**
 * Garde de la coquille PWA (P6-06). Trois proprietes rendent l'installation
 * possible, et les trois se perdent en silence : les icones, la portee, et un
 * service worker enregistre.
 */
const read = (path: string) => readFileSync(path, "utf8");

describe("coquille PWA de souche", () => {
  it("le manifeste porte les icones installables, une portee et un mode autonome", () => {
    const manifest = JSON.parse(read("public/manifest.webmanifest")) as {
      display?: string;
      start_url?: string;
      scope?: string;
      icons: Array<{ sizes: string }>;
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  });

  it("la page lie le manifeste et le theme", () => {
    const html = read("index.html");
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('name="theme-color"');
  });

  it("le service worker ne met en cache que la meme origine", () => {
    const worker = read("public/sw.js");
    expect(worker).toContain("url.origin !== self.location.origin");
    expect(worker).toContain('request.mode === "navigate"');
  });

  it("le service worker est enregistre en production seulement", () => {
    const main = read("src/app/main.tsx");
    expect(main).toContain('"serviceWorker" in navigator');
    expect(main).toContain("import.meta.env.PROD");
  });
});
