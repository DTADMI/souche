# Verification continue de Souche

## Ce qui fait foi aujourd'hui

`pnpm verify` sur une station de développement, dans cet ordre :

1. `tsc --noEmit` : le compilateur refuse un lot d'édition incomplet.
2. `vitest run` : 114 tests, dont la géométrie des graphiques, les modules du moteur, les
   sorties CSV et la couverture des traductions.
3. `node scripts/measure-perf.mjs` : le budget de 16 ms par génération, comparé à une
   référence versionnée (`docs/technical/perf-baseline.json`).
4. `vite build` : ce qui sera réellement servi.
5. `playwright test` : 20 vérifications dans un vrai navigateur, en 1280 px et en 320 px.

## Où la suite tourne réellement

| Endroit | Ce que cela prouve | État |
| --- | --- | --- |
| `pnpm verify` sur le poste | le code compile, passe ses tests, tient son budget | actif |
| `.forgejo/workflows/ci.yml` sur `popos-runner` | le code tourne **ailleurs que sur ce poste** | actif depuis le 2026-11-28 |

Le runner est un service systemd **utilisateur** (`forgejo-runner.service`), borné par le noyau
(`MemoryMax=4G`, `CPUQuota=400%`) et limité à `capacity: 1` : la première borne est une
convention du runner, la seconde une garantie (NF-RES-001, NF-RES-005). Détail d'installation :
`docs/technical/forgejo.md`.

## Trois mensonges de la même journée, et la garde qui les empêche

La CI a « réussi » trois fois sans rien vérifier. Les trois formes méritent d'être connues, parce
qu'aucune ne produit d'erreur visible.

| Symptôme | Cause réelle | Correctif |
| --- | --- | --- |
| `success` en **12 s** | `container:` déclaré en plus du libellé du runner : Forgejo ignore le champ et marque le run réussi sans exécuter les étapes | champ retiré, image prise dans le libellé du runner |
| **aucun run** créé | YAML invalide (un `:` dans une valeur `run:` non quotée) : Forgejo n'enregistre rien, sans message | valeur quotée + **garde de validation des workflows** |
| `success` en **68 s** (crédible ?) | incertitude levée par une **expérience contrôlée** : une étape qui échoue volontairement | run 5 = `failure` en 62 s → les étapes tournent ; run 6 = `success` |

La garde `scripts/check-workflow-yaml.mjs` valide chaque workflow avant le commit (YAML, section
`on`, `runs-on`, `steps`, `uses` ou `run` par étape). Elle est câblée dans le hook pre-commit et
dans `pnpm verify`, et son échec a été vérifié sur un fichier cassé (code 1 avec la ligne fautive).

**La leçon de méthode** : une durée absurde est un soupçon, pas une réussite. Et « la CI est
configurée » n'a jamais voulu dire « la CI vérifie » : il a fallu une expérience qui doit échouer
pour le prouver.

## Les trois gardes de performance

- **Budget absolu** : 16 ms par génération à 2000 individus. Au-delà, une image ne tient
  plus dans une frame à 60 Hz, et l'interface saccade pour une raison mesurable.
- **Référence versionnée** : une régression de plus de 20 % par rapport à
  `perf-baseline.json` échoue, même si le budget absolu est respecté. Une machine plus
  lente donne un autre temps ; la comparaison sur la même machine attrape la régression.
- **Étalon de charge** : chaque mesure inclut un travail CPU fixe (suite congruentielle de
  4 M d'itérations), et la comparaison porte sur `ms/génération / étalon`. Pourquoi : le
  2026-11-28, la CI Forgejo a échoué sur une « régression ×1,99 » — mesure en conteneur
  (3,3 ms) contre référence de poste (1,6 ms) — et la même journée, sur le poste chargé
  (navigateur, IDE, runner), le code **inchangé** (A/B sans écart mesurable) mesurait 3,4 ms.
  Sans étalon, cette garde aurait été désactivée par ceux qu'elle gêne ; avec lui, elle reste
  stricte. Sans étalon en référence (ancien format), le brut est comparé et c'est dit.

`node scripts/measure-perf.mjs --update` réécrit la référence : c'est une décision, à
prendre en connaissance de cause et à mentionner dans le message de commit.

## Ce que l'audit automatique ne prouve pas

Un audit `axe` vert prouve que le balisage respecte les règles testables. Il ne prouve pas
que le bouton fait ce qu'il annonce. C'est pourquoi chaque vue est auditée **et** chaque
fonctionnalité est exercée : lecture qui avance vraiment, refus qui n'applique rien, export
qui produit un fichier avec son en-tête, version anglaise qui est anglaise.
