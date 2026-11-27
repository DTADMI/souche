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
| P0-04 | Corpus des 38 videos | **information manquante** : extraction YouTube indisponible | `docs/technical/inspiration-videos.md` + registre de recherche | ☐ |
| P0-05 | Depot Forgejo `nebula-forge/souche` | **humaine** : creation d'un depot via l'interface Forgejo, aucun jeton d'API sur ce poste (`git remote` prepare) | - | ☐ |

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
| P2-01 | Coquille Vite + React 19 + Tailwind 4, charte NF | **decision** : la pile UI n'est pas encore arretee (Vite simple contre Tauri des l'ouverture) | - | ☐ |
| P2-02 | Vue « courbes » : phenotype moyen, variance, Fst par generation | **attente** : depend de P2-01 | - | ☐ |
| P2-03 | Vue « monde » : carte des demes, optimum, phenotype local | **attente** : depend de P2-01 | - | ☐ |
| P2-04 | Vue « donnees » : table sans canvas, chemin accessible | **attente** : depend de P2-01 | - | ☐ |
| P2-05 | Controles : lecture/pause, pas a pas, vitesse, reinitialiser | **attente** : depend de P2-01 | - | ☐ |
| P2-06 | Editeur de configuration avec bornes lues du registre | **attente** : depend de P2-01 | - | ☐ |
| P2-07 | Export CSV et import/export de configuration | **attente** : depend de P2-01 | - | ☐ |
| P2-08 | i18n FR/EN, aucune chaine en dur | **attente** : depend de P2-01 | - | ☐ |
| P2-09 | Mobile d'abord, valide a 320 px, une seule zone de defilement | **attente** : depend de P2-01 | - | ☐ |
| P2-10 | Accessibilite : clavier complet, `aria-live`, `prefers-reduced-motion` | **attente** : depend de P2-01 | `docs/technical/architecture.md` section 6 | ☐ |
| P2-11 | Onglet « contagion » : SIR, R0, courbes et ville de blobs | **attente** : depend de P2-01 et P4-09 | `src/engine/epidemic.ts` | ☐ |

## P3 - Fonctionnalites et personnalisation

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P3-01 | Scenarios sauvegardables et partageables par URL | **assumee** : le stockage local reste opt-in, une URL partageable suffit pour le partage | - | ☐ |
| P3-02 | Mecanismes activables a la carte (registre ferme, pas de code charge) | **attente** : depend de P2-06 (editeur de configuration) | - | ☐ |
| P3-03 | Comparaison de deux executions (meme graine, un mecanisme de plus) | **attente** : depend de P2-02 (les courbes doivent exister pour se superposer) | - | ☐ |
| P3-04 | Enregistrement d'une session en images (GIF ou WebM) | **assumee** : cout de mise en oeuvre eleve pour un benefice de demonstration | - | ☐ |
| P3-05 | Concepts composables (seuls ou combines, ordre explicite) | | `src/engine/concepts.ts`, `tests/concepts-charts.test.ts` | ✅ |
| P3-06 | Graphiques derives d'une execution (cinq series + distribution) | | `src/engine/charts.ts`, `tests/concepts-charts.test.ts` | ✅ |

## P4 - Modules scientifiques

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P4-01 | Liaison genetique (carte de recombinaison, plusieurs locus par chromosome) | **attente** : la recombinaison libre fausse la diversite, mais le module demande une refonte du genotype | - | ☐ |
| P4-02 | Dominance et epistasis | **decision** : utiles a la justesse, defavorables a l'attribution des effets | - | ☐ |
| P4-03 | Ecologie : croissance logistique, Lotka-Volterra | **assumee** : la taille de population reste fixe tant que la selection doit rester attribuable | - | ☐ |
| P4-04 | Structure familiale (pedigree), puis regle de Hamilton | **attente** : depend de P4-03 pour la taille variable | - | ☐ |
| P4-05 | Espace explicite : grille, distance, barriere | **attente** : depend de P4-01 (genotype multi-locus) | - | ☐ |
| P4-06 | Speciation : hybrides moins viables, isolement reproducteur mesure | **decision** : le mecanisme doit etre choisi avant d'etre code, sinon on code une intuition | - | ☐ |
| P4-07 | Optimum mobile (environnement qui change) | **attente** : depend de P2-02 (la courbe doit exister pour montrer le deplacement) | - | ☐ |
| P4-08 | Contagion SIR agent par agent, avec R0 et graphiques | | `src/engine/epidemic.ts`, `tests/epidemic.test.ts` | ✅ |
| P4-09 | Ville de blobs (agents places, contagion visible par contact) | **attente** : depend de P2-01 et du rendu P7-04 | - | ☐ |
| P4-10 | Pathogene qui evolue (virulence, echappement) | **decision** : mecanisme a choisir avant de coder | - | ☐ |
| P4-11 | `foraging` : nourriture, energie, survie, reproduction a deux pieces, capacite de charge emergente | **attente** : depend de P4-03 (la taille de population doit pouvoir varier) | spec : `inspiration-videos.md` section 3 | ☐ |
| P4-12 | `scatter` : nuage de points dans l'espace des traits (vitesse, taille, perception) | **attente** : depend de P2-01 pour le rendu, mais la spec de graphique peut etre ecrite avant | - | ☐ |
| P4-13 | `rps` : avantage dependant de la frequence (pierre-papier-ciseaux) | **attente** : depend d'un champ `strategie` sur l'individu | - | ☐ |
| P4-14 | `greenbeard` : appariement sur un marqueur visible, altruisme entre porteurs | **attente** : depend de P4-13 (meme champ de strategie) | - | ☐ |
| P4-15 | `senescence` : mortalite croissante avec l'age | **attente** : depend d'un champ `age` sur l'individu | - | ☐ |
| P4-16 | `games` : matrices de gains (equipe, agression), strategies hereditaires | **attente** : depend de P4-13 | - | ☐ |
| P4-17 | `brain` : reseau minimal (entrees, sorties = actions), puis cerveaux hereditaires | **attente** : depend de P4-11 (il faut un monde et des actions) | - | ☐ |
| P4-18 | `seasons` : ressources variables, cadavres, digestion (matiere morte) | **attente** : depend de P4-11 | - | ☐ |

## P7 - Rendu visuel

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P7-01 | Direction « cute » : formes, palette sur le phenotype, mouvement doux | **attente** : depend de P2-01 (la coquille web) | `architecture.md` section 9 | ☐ |
| P7-02 | Controle automatise du contraste (WCAG AA) sur la palette | **attente** : depend de P7-01 | - | ☐ |
| P7-03 | Rendu canvas des graphiques a partir des `ChartSpec` | **attente** : depend de P2-01 | - | ☐ |
| P7-04 | Creatures dessinees (formes rondes, yeux, respiration) | **attente** : depend de P2-01 | - | ☐ |
| P7-05 | Verifier que la couleur n'est jamais le seul canal (niveaux de gris, motifs) | **attente** : depend de P7-04 | - | ☐ |

## P5 - Demonstration dans nebula-forge-web

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P5-01 | Copie du noyau dans `nebula-forge-web/lib/souche/` | **attente** : la copie se fait quand le moteur est stable, sinon on resynchronise pour rien | - | ☐ |
| P5-02 | Garde de derive source/copie | **attente** : depend de P5-01 | motif : `scripts/check-narration-core-sync.mjs` | ☐ |
| P5-03 | Onglet `/souche` : un mecanisme par onglet, quatre presets | **attente** : depend de P5-01 | - | ☐ |
| P5-04 | Budget de demonstration : 16 ms par image, 2000 individus au plus | **attente** : depend de P5-01 | `limits.ts` (NFW) | ☐ |

## P6 - Qualite et exploitation

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| P6-01 | En-tetes de securite et CSP avec la coquille web | **attente** : depend de P2-01 | - | ☐ |
| P6-02 | Audit d'accessibilite automatise (axe) dans la CI | **attente** : depend de P2-01 | - | ☐ |
| P6-03 | Mesure de performance versionnee (budget de 16 ms) | **attente** : depend de P2-01 | - | ☐ |
| P6-04 | Journal de versions et licence ecrite | **humaine** : la licence du projet est une decision de direction | - | ☐ |
| P6-05 | Installation desktop (Tauri) si le besoin est confirme | **decision** : inutile tant que le produit vit dans le navigateur | - | ☐ |

## R - Recherche

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| R-01 | Traiter le corpus de 37 videos (transcriptions, fiches, index) | | `scripts/nf-youtube-corpus.mjs`, `docs/reference/youtube-corpus.md` (28 transcriptions) | ✅ |
| R-02 | Resoudre les entrees ouvertes du registre de recherche | **attente** : depend de R-01 et du quota du fournisseur | `docs/technical/research-ledger.json` | ☐ |
| R-03 | Completer les ISBN des ouvrages cites | **information manquante** : quota de recherche epuise dans cette passe | `evolution-modeles.md` section 13 | ☐ |
| R-04 | Verifier le taux de substitution neutre sur une longue execution | **assumee** : verification de la theorie neutre, sans effet sur le produit | - | ☐ |
| R-05 | Revue de litterature sur les mecanismes de speciation | **attente** : depend de la decision P4-06 | - | ☐ |
| R-06 | Deux videos du corpus sans piste ni description (`oiRWFP8rvIU`, `vYqLXlkG2i0`) | **bloquee** : `yt-dlp` ne rend ni sous-titres ni description (video retiree, privee ou bloquee par region) ; a reprendre depuis un poste ou une session permettant de verifier | `docs/reference/youtube-corpus.md` | ☐ |

## V - Validation scientifique

| ID | Tache | Raison si ouvert | Artefact | Statut |
| --- | --- | --- | --- | --- |
| V-01 | Verifier l'hypothese `Fst ~ 1/(1+4Ne m)` a l'equilibre | **assumee** : controle d'ordre de grandeur, l'ile unique n'etant qu'une approximation | - | ☐ |
| V-02 | Verifier l'equilibre mutation-selection `q ~ mu/s` sur un locus | **attente** : coute une execution longue et gagne a etre faite avec le module liaison | - | ☐ |
| V-03 | Comparer Wright-Fisher a Moran sur 1000 generations | **assumee** : utile pour la pedagogie, pas pour la justesse du modele courant | - | ☐ |
