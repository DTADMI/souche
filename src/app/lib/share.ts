import { validateConfig } from "../../engine/validate";
import type { SoucheConfig } from "../../engine/types";

/**
 * Scenario partageable par lien.
 *
 * POURQUOI UN LIEN ET PAS UN COMPTE
 * Un simulateur qu'on doit installer ou dont on doit retrouver la configuration perdue n'est
 * pas partageable. L'etat complet tient dans la configuration : elle est donc encodee dans le
 * fragment d'URL (`#c=...`), jamais envoyee a un serveur. Le fragment, et pas la requete :
 * un fragment n'est pas transmis au serveur, donc la configuration ne sort pas du navigateur.
 *
 * FORMAT : JSON compact, encode en base64url (pas de `+`, `/` ni `=`, qui cassent les liens).
 */
const PREFIX = "#c=";

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Encode la configuration dans un fragment d'URL. */
export function encodeShareLink(config: SoucheConfig): string {
  return PREFIX + toBase64Url(JSON.stringify(config));
}

export interface DecodeResult {
  ok: boolean;
  config?: SoucheConfig;
  problems: string[];
}

/**
 * Lit un fragment d'URL. Un lien abime est REFUSE avec sa raison, jamais applique a moitie :
 * une configuration est executee, donc elle se valide comme un fichier.
 */
export function decodeShareLink(hash: string): DecodeResult {
  const trimmed = hash.trim();
  const payload = trimmed.startsWith(PREFIX) ? trimmed.slice(PREFIX.length) : trimmed.startsWith("c=") ? trimmed.slice(2) : "";
  if (!payload) return { ok: false, problems: ["lien sans configuration"] };

  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(payload));
  } catch {
    return { ok: false, problems: ["lien illisible : la configuration n'a pas pu etre decodee"] };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, problems: ["le lien ne contient pas une configuration"] };
  }

  const candidate = raw as SoucheConfig;
  const validation = validateConfig(candidate);
  if (!validation.ok) return { ok: false, problems: validation.problems };
  return { ok: true, config: candidate, problems: [] };
}

/** Ecrit le lien dans la barre d'adresse sans empiler l'historique. */
export function writeShareLink(config: SoucheConfig, replace = true): void {
  if (typeof window === "undefined") return;
  const link = encodeShareLink(config);
  if (window.location.hash === link) return;
  const url = `${window.location.pathname}${window.location.search}${link}`;
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}
