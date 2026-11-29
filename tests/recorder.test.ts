import { describe, expect, it } from "vitest";

import { recordCanvas, webmName, webmSupported } from "../src/app/lib/recorder";

/** Un canvas minimal : ces tests tournent en Node, sans DOM. */
function fakeCanvas(label = "Colonie de 36 semis : test"): HTMLCanvasElement {
  return { getAttribute: () => label } as unknown as HTMLCanvasElement;
}

describe("enregistrement du canvas", () => {
  it("refuse proprement quand le navigateur n'expose pas MediaRecorder", async () => {
    expect(webmSupported()).toBe(false);
    await expect(recordCanvas(fakeCanvas())).rejects.toThrow(/non disponible/);
  });

  it("nomme le fichier avec le libelle du canvas et la date", () => {
    expect(webmName(fakeCanvas(), new Date("2026-11-29T12:34:56Z"))).toBe(
      "colonie-de-36-semis-2026-11-29-12-34-56.webm"
    );
  });

  it("retombe sur un nom stable quand le canvas n'a pas de libelle", () => {
    expect(webmName(fakeCanvas(""), new Date("2026-11-29T12:34:56Z"))).toBe("souche-2026-11-29-12-34-56.webm");
  });
});
