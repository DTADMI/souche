# En-tetes de securite

**Date** : 2026-11-29.
**Garde** : `scripts/check-security-headers.mjs` (autotest 3/3).
**Test navigateur** : `e2e/security.spec.ts`.

## Pourquoi

Une politique de securite posee dans une balise `<meta>` ne couvre ni les en-tetes, ni
`frame-ancestors`, ni `X-Frame-Options`. Elle doit etre envoyee par le serveur. Comme le
produit est statique, la politique est ecrite a trois endroits, et le garde verifie qu'ils
restent alignes :

| Fichier | Usage |
| --- | --- |
| `vite.config.ts` | developpement (`DEV_CSP`) et preview (`STRICT_CSP`) |
| `public/_headers` | Netlify, Cloudflare Pages, Caddy |
| `vercel.json` | Vercel |

## Politique

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self' data:;
connect-src 'self';
object-src 'none';
base-uri 'self';
frame-ancestors 'none';
form-action 'self'
```

- `script-src 'self'` : aucun script inline ni eval en production.
- `style-src 'unsafe-inline'` : React pose des styles inline (`style={{...}}`) ; les retirer
  demanderait de deplacer tous les styles dans des classes, hors perimetre.
- `img-src data: blob:` : les exports du canvas et les images generees.
- `connect-src 'self'` : aucun appel externe ; l'application est locale.
- `frame-ancestors 'none'` et `X-Frame-Options: DENY` : pas d'iframe.
- `Strict-Transport-Security` seulement dans `_headers` et `vercel.json` : le preview est
  en HTTP, et un HSTS envoye en HTTP est ignore (ou pire, mis en cache a tort).

En developpement, Vite injecte des scripts inline et ouvre un websocket HMR : la CSP de
dev ajoute `'unsafe-inline' 'unsafe-eval'` et `ws:`. Le preview utilise la politique
stricte, et c'est elle que le test lit.

## Limite declaree

Le depot ne decide pas de l'hebergement. Les fichiers `_headers` et `vercel.json` sont
prets, et le preview est verifie ; la production doit etre confirmee sur l'hebergeur
choisi (P6-01). Un hebergeur qui ignore ces fichiers laissera la politique au defaut.
