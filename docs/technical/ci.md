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

## Pourquoi deux endroits et pas un

`.forgejo/workflows/ci.yml` décrit la suite complète, mais **aucun runner n'est encore
enregistré** sur la forge : le fichier est donc, pour l'instant, une intention écrite et
non une garantie. Le dire évite la confusion la plus coûteuse en vérification : croire que
la CI vérifie alors qu'elle n'a jamais tourné.

L'ordre de mise en route est donc : la suite locale d'abord (elle tourne, elle bloque les
commits), le runner ensuite (`P0-06`), et la CI n'ajoute alors que l'exécution sur une
machine neuve.

## Les deux gardes de performance

- **Budget absolu** : 16 ms par génération à 2000 individus. Au-delà, une image ne tient
  plus dans une frame à 60 Hz, et l'interface saccade pour une raison mesurable.
- **Référence versionnée** : une régression de plus de 20 % par rapport à
  `perf-baseline.json` échoue, même si le budget absolu est respecté. Une machine plus
  lente donne un autre temps ; la comparaison sur la même machine attrape la régression.

`node scripts/measure-perf.mjs --update` réécrit la référence : c'est une décision, à
prendre en connaissance de cause et à mentionner dans le message de commit.

## Ce que l'audit automatique ne prouve pas

Un audit `axe` vert prouve que le balisage respecte les règles testables. Il ne prouve pas
que le bouton fait ce qu'il annonce. C'est pourquoi chaque vue est auditée **et** chaque
fonctionnalité est exercée : lecture qui avance vraiment, refus qui n'applique rien, export
qui produit un fichier avec son en-tête, version anglaise qui est anglaise.
