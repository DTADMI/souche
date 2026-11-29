import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * En-tetes de securite, appliques par le serveur de developpement et de preview.
 *
 * POURQUOI UN PLUGIN, ET PAS UNE META
 * Une balise `<meta http-equiv="Content-Security-Policy">` ne couvre ni les en-tetes,
 * ni `frame-ancestors`, ni `X-Frame-Options`. La politique reelle se pose donc a
 * l'hebergement ; ce plugin garantit que le preview servi par `pnpm preview` porte la
 * meme politique que la production, pour que le test navigateur verifie ce qui sort.
 *
 * La production fournit aussi `public/_headers` (Netlify, Cloudflare Pages, Caddy) et
 * `vercel.json` (Vercel). Les trois fichiers doivent rester alignes : le test e2e lit
 * les en-tetes du preview, et `scripts/check-security-headers.mjs` compare les valeurs.
 */
const STRICT_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join("; ");

/** En developpement, Vite injecte des scripts inline et ouvre un websocket HMR. */
const DEV_CSP = STRICT_CSP.replace("script-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval'").replace(
  "connect-src 'self'",
  "connect-src 'self' ws:"
);

const BASE_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

function applyHeaders(): Plugin {
  const middleware = (csp: string) => (res: import("node:http").ServerResponse, next: () => void) => {
    res.setHeader("Content-Security-Policy", csp);
    for (const [name, value] of Object.entries(BASE_HEADERS)) res.setHeader(name, value);
    next();
  };
  return {
    name: "souche-security-headers",
    configureServer(server) {
      const dev = middleware(DEV_CSP);
      server.middlewares.use((_req, res, next) => dev(res, next));
    },
    configurePreviewServer(server) {
      const strict = middleware(STRICT_CSP);
      server.middlewares.use((_req, res, next) => strict(res, next));
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), applyHeaders()],
  server: { port: 5180 },
  build: { target: "es2022", sourcemap: false },
});
