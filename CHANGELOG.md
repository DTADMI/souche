# Journal de versions

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Le projet suit
une version par jalon, pas par correction.

## [0.1.0] - 2026-11-30

Première version complète du moteur et de ses surfaces. Les jalons sont ceux du
plan d'action (`docs/action-plan.md`).

### Moteur (P1)

- Génome diploïde additif, mutation, recombinaison libre ou liée.
- Pas de simulation : sélection, migration, dérive, homogamie, optimum mobile.
- Statistiques calculées, jamais déduites : hétérozygotie attendue et observée,
  Fst, fixations, déséquilibre de liaison.
- Déterminisme par graine et empreinte : deux exécutions identiques donnent la
  même histoire.
- Registre des limites avec validation argumentée, import JSON en liste blanche,
  cache de fitness borné.
- Quatre scénarios qui isolent un mécanisme (dérive, sélection directionnelle,
  cline et migration, sélection disruptive), plus optimum mouvant, espace en
  grille, spéciation et liaison.

### Interface autonome (P2)

- Coquille Vite + React 19 + Tailwind 4, quatre vues (courbes, monde, données,
  créatures), éditeur de configuration borné par le registre, export CSV et
  import/export de configuration.
- Parité FR/EN vérifiée par le typage, cibles tactiles à 320 px, clavier complet
  et `prefers-reduced-motion`.

### Modules (P4) et rendu (P7)

- Modules scientifiques (contagion, écologie, isolement, cerveau), rendu canvas
  des graphiques, contraste vérifié, canaux redondants (taille, motif,
  remplissage), colonie animée « Le Semis », enregistrement d'une session.

### Qualité (P6)

- En-têtes de sécurité et CSP, audit d'accessibilité axe dans la CI, mesure de
  performance versionnée (budget de 16 ms).
- **Licence AGPL-3.0-or-later** et journal de versions (ce fichier).

### Démonstration (P5)

- Copie du moteur dans `nebula-forge-web/lib/souche` sous garde de dérive, onglet
  `/souche` avec un mécanisme par onglet.
