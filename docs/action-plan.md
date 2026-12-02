# Souche : plan d'action

> **Owner** : Nebula Forge Digital Studio
> **Derniere mise a jour** : 2026-11-26
> **Legende** : ✅ fait et verifie - ◐ en cours - ☐ ouvert
> **Regle** : toute ligne ouverte porte sa RAISON. Le garde `scripts/check-raf-open.mjs`
> echoue sur une tache ouverte sans raison, et sur une ligne a la fois faite et ouverte.

## P0 - Cadrage (cette passe)

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P0-01 | Nom du projet et du depot | | `docs/technical/naming.md` (Vivarium ecarte : collision DeepMind) | ✅ |
| P0-02 | Recherche : mecanismes et equations | | `docs/technical/evolution-modeles.md` | ✅ |
| P0-03 | Architecture, qualites, limites | | `docs/technical/architecture.md` | ✅ |
| P0-04 | Corpus des videos : methodes d'extraction, traitement, synthese | | `inspiration-videos.md`, `reference/youtube-corpus.md`, `scripts/nf-youtube-*.mjs` | ✅ |
| P0-06 | Enregistrer un runner Forgejo pour executer `.forgejo/workflows/ci.yml` | | `popos-runner` (forgejo-runner v13.2.2, service systemd borne) ; runs 4 a 6 verts, run 5 = echec controle ; garde `check-workflow-yaml.mjs` | ✅ |
| P0-05 | Depot Forgejo `nebula-forge/souche` | | cree par API (201), remote `forgejo:nebula-forge/souche.git`, push autorise puis effectue ; `docs/technical/forgejo.md` | ✅ |

## P1 - Moteur v0.1

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P1-01 | Genotype diploide additif, mutation, recombinaison | | `src/engine/genome.ts` | ✅ |
| P1-02 | Pas de simulation : selection, migration, homogamie | | `src/engine/simulation.ts` | ✅ |
| P1-03 | Statistiques : heterozygosite, Fst, fixations | | `src/engine/stats.ts` | ✅ |
| P1-04 | Determinisme (graine, empreinte) | | `src/engine/observer.ts`, `tests/determinism.test.ts` | ✅ |
| P1-05 | Registre des limites + validation argumentee | | `src/engine/limits.ts`, `src/engine/validate.ts` | ✅ |
| P1-06 | Import JSON en liste blanche, plafonds | | `src/engine/config-io.ts`, `tests/infrastructure.test.ts` | ✅ |
| P1-07 | Cache de fitness borne | | `src/engine/fitness-cache.ts` | ✅ |
| P1-08 | Observabilite locale (durees, evenements, empreinte) | | `src/engine/observer.ts` | ✅ |
| P1-09 | Demonstration en ligne de commande | | `src/cli/run.ts`, `pnpm demo` | ✅ |
| P1-10 | Quatre scenarios qui isolent un mecanisme | | `src/engine/presets.ts` | ✅ |

## P2 - Interface web autonome

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P2-01 | Coquille Vite + React 19 + Tailwind 4, charte NF | | `vite.config.ts`, `src/app/main.tsx` ; decision en `architecture.md` 8.4 | ✅ |
| P2-02 | Vue « courbes » : phenotype moyen, variance, Fst par generation | | `views/CurvesView.tsx` | ✅ |
| P2-03 | Vue « monde » : carte des demes, optimum, phenotype local | | `charts/world.ts` (pur, 4 tests) + `views/WorldMap.tsx` ; motifs = ecart a l'optimum local | ✅ |
| P2-04 | Vue « donnees » : table sans canvas, chemin accessible | | `views/DataView.tsx` | ✅ |
| P2-05 | Controles : lecture/pause, pas a pas, vitesse, reinitialiser | | `hooks/useEvolution.ts`, `App.tsx` | ✅ |
| P2-06 | Editeur de configuration avec bornes lues du registre | | `views/SettingsPanel.tsx` ; refus nomme verifie a l'ecran (5000 individus refuse) | ✅ |
| P2-07 | Export CSV et import/export de configuration | | `lib/export.ts` (9 tests) ; CSV au format long, configuration JSON | ✅ |
| P2-08 | i18n FR/EN, aucune chaine en dur | | `i18n.tsx` (parite verifiee par le typage), `charts/localize.ts`, test de couverture EN | ✅ |
| P2-09 | Mobile d'abord, valide a 320 px, une seule zone de defilement | | mesure : `scrollWidth == innerWidth` a 320 et 375 px | ✅ |
| P2-10 | Accessibilite : clavier complet, `aria-live`, `prefers-reduced-motion` | | raccourcis Espace, S, R, 1-3 et ?, `role=status`, CSS de mouvement reduit | ✅ |
| P2-11 | Onglet « contagion » : SIR, R0 et courbes | | `views/ContagionView.tsx` ; la ville de blobs est en P4-09 et P7-04 | ✅ |
| P2-12 | Sortir les libelles des graphiques du moteur vers l'interface | | `charts/localize.ts`, `tests/localize.test.ts` (5 tests) ; traduction par identifiant stable, repli sur le moteur | ✅ |

## P3 - Fonctionnalites et personnalisation

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P3-01 | Scenarios sauvegardables et partageables par URL | | `lib/share.ts` (4 tests) ; configuration dans le FRAGMENT (#c=), jamais envoyee au serveur | ✅ |
| P3-02 | Mecanismes activables a la carte (registre ferme, pas de code charge) | | `stepConcepts` (`concepts.ts`), cases a cocher dans `SettingsPanel`, `tests/concepts-step.test.ts` (4 tests) ; un concept inconnu est refuse par le moteur, avec la liste des disponibles | ✅ |
| P3-03 | Comparaison de deux executions (meme graine, un mecanisme de plus) | | `lib/compare.ts` (6 tests) ; temoin sans selection, mutation ou migration ; ecart nul quand le mecanisme retire etait inactif | ✅ |
| P3-04 | Enregistrement d'une session en images (GIF ou WebM) | | `src/app/lib/recorder.ts` (canvas.captureStream + MediaRecorder, refus nomme), bouton dans `ColonyView`, 3 tests unitaires, 1 verification navigateur de telechargement | ✅ |
| P3-05 | Concepts composables (seuls ou combines, ordre explicite) | | `src/engine/concepts.ts`, `tests/concepts-charts.test.ts` | ✅ |
| P3-06 | Graphiques derives d'une execution (cinq series + distribution) | | `src/engine/charts.ts`, `tests/concepts-charts.test.ts` | ✅ |

## P4 - Modules scientifiques

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P4-01 | Liaison genetique (carte de recombinaison, plusieurs locus par chromosome) | | `linkage` + transmission en blocs ; LD par correlation de dosage ; mesure 0,210 contre 0,030 | ✅ |
| P4-02 | Dominance et epistasis | | `dominance` (deviation par locus heterozygote), `epistasis` (P4-06) ; 6 tests ; effet mesure sur la frequence (0,994 -> 0,954 a d = 0,5) | ✅ |
| P4-03 | Ecologie : croissance logistique, Lotka-Volterra, predateurs et proies | | `lv.ts` (11 tests) ; paradoxe de l'enrichissement mesure ; portrait de phase | ✅ |
| P4-04 | Structure familiale (pedigree), puis regle de Hamilton | | `relatedness` (pedigree), `kinship` + `helpingStrategy` ; 10 tests ; mesure : parente moyenne 0,0016 en population brassee | ✅ |
| P4-05 | Espace explicite : grille, distance, barriere | | `space` dans `SoucheConfig` ; migration ponderee par la distance, barriere infranchissable ; graphique `clines` | ✅ |
| P4-06 | Speciation : hybrides moins viables, isolement reproducteur mesure | | `docs/technical/speciation-decision.md` (decision), `isolation.ts` + `tests/speciation.test.ts` (9 tests) ; indice intrinseque mesure | ✅ |
| P4-07 | Optimum mobile (environnement qui change) | | `optimumAt` (fonction pure), derive et oscillation, scenario « Optimum mobile » | ✅ |
| P4-08 | Contagion SIR agent par agent, avec R0 et graphiques | | `src/engine/epidemic.ts`, `tests/epidemic.test.ts` | ✅ |
| P4-09 | Ville de blobs (agents places, contagion visible par contact) | | `space` dans `epidemic.ts` + `views/EpidemicMap.tsx` ; pic mesure 368 (voisinage 1) contre 1206 (global) | ✅ |
| P4-10 | Pathogene qui evolue (virulence, echappement) | | `docs/technical/pathogen-decision.md`, `evolution` dans `epidemic.ts` ; 8 tests ; virulence mesuree 0,056 -> 0,102 | ✅ |
| P4-11 | `foraging` : nourriture, energie, survie, reproduction a deux pieces, capacite de charge emergente | | `src/engine/forage.ts`, `tests/forage.test.ts` (10 tests) | ✅ |
| P4-12 | `scatter` : nuage de points dans l'espace des traits | | `charts.ts` (`scatterChart`, `scatterOf`), `tests/concepts-charts.test.ts` | ✅ |
| P4-13 | `rps` : avantage dependant de la frequence (pierre-papier-ciseaux) | | `game.ts` + `GAME_PRESETS.rps` ; fenetre de selection mesuree a +-0,3 | ✅ |
| P4-14 | `greenbeard` : appariement sur un marqueur visible, altruisme entre porteurs | | `game.ts` (marqueur + cout/benefice), test du mecanisme a deux individus | ✅ |
| P4-15 | `senescence` : mortalite croissante avec l'age | | `game.ts` (survie = 1 - age/maxAge), scenario et histogramme d'age | ✅ |
| P4-16 | `games` : matrices de gains, strategies hereditaires | | `game.ts` (matrice arbitraire 2..9 strategies), scenario « strategie dominante » | ✅ |
| P4-17 | `brain` : reseau minimal, puis cerveaux hereditaires branches dans le monde | | `docs/technical/brain-decision.md` (decision), `brain.ts` + branchement dans `forage.ts` ; 17 tests ; effort mesure 1,05 -> 1,40-1,59 | ✅ |
| P4-18 | `seasons` : ressources variables, cadavres, digestion (matiere morte) | | `forage.ts` (saisons, cadavres, decomposition ; 15 tests) | ✅ |

## P7 - Rendu visuel

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P7-01 | Direction « cute » : formes, palette sur le phenotype, mouvement doux | | `charts/motion.ts` (5 tests) + respiration dans `BlobCanvas` ; mesure 16,70 ms median a 72 creatures ; coupe par `prefers-reduced-motion` | ✅ |
| P7-02 | Controle automatise du contraste (WCAG AA) sur la palette | | `charts/contrast.ts` (pur, 5 tests) ; 2 couleurs sur 16 sous le seuil, corrigees | ✅ |
| P7-03 | Rendu canvas des graphiques a partir des `ChartSpec` | | `charts/ChartCanvas.tsx`, `charts/geometry.ts` (12 tests) | ✅ |
| P7-04 | Creatures dessinees (formes rondes, yeux, respiration) | | `charts/blobs.ts` (7 tests) + `views/BlobCanvas.tsx` ; vue Creatures avec cerveau | ✅ |
| P7-05 | Verifier que la couleur n'est jamais le seul canal (niveaux de gris, motifs) | | 3 canaux : taille, motif, remplissage ; test dedie | ✅ |
| P7-06 | Le Semis : colonie animee, traits hereditaires, teinte neutre visible | | `src/visual/colony.ts`, `src/app/views/ColonyView.tsx`, `tests/colony.test.ts` (5 tests), `e2e/colony.spec.ts` (6 verifications) ; modele visuel declare | ✅ |

## P5 - Demonstration dans nebula-forge-web

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P5-01 | Copie du noyau dans `nebula-forge-web/lib/souche/` | | 20 fichiers copies, `lib/souche/MANIFEST.json` porte l'empreinte de la source | ✅ |
| P5-02 | Garde de derive source/copie | | `nebula-forge-web/scripts/check-souche-drift.mjs` (autotest 5/5, hook pre-commit) ; deux derives attrapees, pas une | ✅ |
| P5-03 | Onglet `/souche` : un mecanisme par onglet, quatre presets | | `app/souche`, `components/souche` ; cinq mecanismes, 40 verifications navigateur | ✅ |
| P5-04 | Budget de demonstration : 16 ms par image, 2000 individus au plus | | mesure 1,6 ms a 2000 individus (`scripts/measure-perf.mjs`) ; la demonstration reste sous 300 individus | ✅ |
| P5-05 | Onglet « ecologie » (proies et predateurs, portrait de phase) et scenarios recents exposes | | `nebula-forge-web/components/souche/simulator-panel.tsx` ; 40 verifications navigateur | ✅ |

| P7-07 | Mode d'objectif « structure » : repartition par deme, part de variance entre demes, Fst, isolement | | `src/app/lib/structure.ts` (ANOVA a un facteur, ecart a la moyenne, demes vides ; 5 tests), panneau `StructurePanel.tsx` dans l'onglet Donnees (sans canvas) | ✅ |
| P7-08 | Mode grande population : ramener dans les bornes et borner les pas par image, au lieu de refuser | | `src/app/lib/budget.ts` (budget de paires, clamp nomme, 7 tests), notice de cadence dans `App.tsx`, ajustement annonce dans `SettingsPanel` | ✅ |
| P7-09 | Agregation visuelle du Semis : unites configurables (zones, classes de traits, densite), mode individuel retire au-dela de son seuil | **planifiee** : la brique pure et ses tests sont livres (unites, seuil calcule depuis la surface des corps, agregations exactes) ; reste le branchement dans la vue (selecteur et dessin) | `src/visual/semis-modes.ts`, `tests/semis-modes.test.ts`, `docs/technical/modes-objectif.md` | ◐ |

## P6 - Qualite et exploitation

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P6-01 | En-tetes de securite et CSP avec la coquille web | | `vite.config.ts` (dev/preview), `public/_headers`, `vercel.json`, garde `check-security-headers.mjs` (autotest 3/3), e2e `security.spec.ts` ; la production reste a confirmer sur l'hebergeur choisi | ✅ |
| P6-02 | Audit d'accessibilite automatise (axe) dans la CI | | `e2e/a11y.spec.ts` (axe sur 3 vues + reglages, 320 px et 1280 px) ; une violation reelle corrigee | ✅ |
| P6-03 | Mesure de performance versionnee (budget de 16 ms) | | `scripts/measure-perf.mjs` (budget + reference + autotest 4/4), `docs/technical/perf-baseline.json` | ✅ |
| P6-04 | Journal de versions et licence ecrite | | `LICENSE` (AGPL-3.0-or-later), `CHANGELOG.md`, `package.json` (`license`), raisonnement dans `docs/technical/licence.md` ; garde `nebula-forge-web/tests/unit/licence-pwa.test.ts` | ✅ |
| P6-05 | Installation desktop (Tauri) si le besoin est confirme | | **decision du 2026-11-30** : ni Tauri ni Electron, une **PWA** installable et hors ligne ; l'argument du produit reste le lien, et une PWA coute une coquille au lieu de deux cibles a signer | ✅ |
| P6-06 | PWA installable et hors ligne | | `public/manifest.webmanifest` (icones 192 et 512), `public/sw.js` (reseau d'abord pour les navigations, meme origine seulement), enregistrement en production uniquement dans `src/app/main.tsx` ; garde `tests/pwa-shell.test.ts` (4 cas) | ✅ |

## R - Recherche

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| R-01 | Traiter le corpus de 37 videos (transcriptions, fiches, index) | | `scripts/nf-youtube-corpus.mjs`, `docs/reference/youtube-corpus.md` (28 transcriptions) | ✅ |
| R-02 | Resoudre l'entree du registre sur le corpus de videos | | `docs/technical/research-ledger.json` (resolue le 2026-11-27) | ✅ |
| R-03 | Completer les ISBN des ouvrages cites | | `evolution-modeles.md` section 13 : 4 ISBN verifies (Kimura 978-0-521-31793-1, Falconer 978-0-582-24302-6, Hartl 978-0-87893-308-2, Nowak 978-0-674-02338-3, Fisher variorum 978-0-19-850440-5) ; Darwin et Wright cites sans ISBN (l'ISBN n'existait pas) | ✅ |
| R-04 | Verifier le taux de substitution neutre sur une longue execution | | `docs/technical/verification-substitutions.md` + `tests/substitutions.test.ts` ; resultat NEGATIF documente : le modele a deux alleles reversibles n'a pas de fixation absorbante | ✅ |
| R-05 | Revue de litterature sur les mecanismes de speciation | | `docs/technical/speciation-literature.md` ; 7 references avec DOI, dont Presgraves 2010 (page ouverte) ; limites declarees (sterilite, renforcement, inversion) | ✅ |
| R-06 | Deux videos du corpus sans piste ni description (`oiRWFP8rvIU`, `vYqLXlkG2i0`) | | **diagnostic corrige** : les deux sont publiques, sans sous-titres et sans parole (whisper ne rend que 4 et 8 caracteres) ; fiches marquees « accessible, sans parole » | ✅ |

## V - Validation scientifique

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| V-01 | Verifier l'hypothese `Fst ~ 1/(1+4Ne m)` a l'equilibre | | `docs/technical/verification-fst.md` + `tests/fst-theory.test.ts` ; forme verifiee (1,67 attendu, 1,67 mesure), niveau absolu 25 % plus bas, explique | ✅ |
| V-02 | Verifier l'equilibre mutation-selection `q ~ mu/s` sur un locus | | `docs/technical/verification-mutation-selection.md` + `tests/mutation-selection.test.ts` ; formes verifiees (1/s a 10 %, mu a 0,5 %) | ✅ |
| V-03 | Comparer Wright-Fisher a Moran sur 1000 generations | | `moran.ts` + `docs/technical/verification-moran.md` ; rapport des variances mesure 2,09 (theorie 2) | ✅ |
