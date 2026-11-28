# Décision : brancher le cerveau (P4-17)

## Ce qu'il fallait décider

Le composant `brain.ts` existe et il est prouvé évolvable, mais il n'était **branché nulle
part**. Brancher demande trois choix, et aucun n'est un raccordement : ce sont des choix de
modèle.

## 1. Dans quel monde

**Décision : le module de nourriture (`forage.ts`), pas le module de jeux.**

Le corpus d'inspiration montre des créatures qui **cherchent de la nourriture** avec un
cerveau : le monde y a une ressource, un coût de déplacement et une énergie. `forage` a
exactement ces trois choses. Le module de jeux n'a ni ressource ni déplacement : y brancher
un cerveau aurait produit un réseau qui décide d'une abstraction (aider ou non) sans monde
pour lui répondre.

## 2. Quelles entrées

Trois, et chacune est une information que la créature peut réellement percevoir :

| Entrée | Signification | Pourquoi elle |
| --- | --- | --- |
| réserve d'énergie / réserve maximale | « suis-je en état de me déplacer » | une créature affamée ne peut pas payer un effort élevé |
| nourriture disponible / (nourriture + demi-saturation) | « le milieu est-il riche » | c'est déjà la fonction de rendement décroissant du module |
| taille / taille initiale | « quel est mon coût de base » | le coût quadratique en vitesse dépend de la taille |

Refusé : la position des autres créatures (il n'y a pas d'espace explicite dans `forage`), et
la génération (une créature ne perçoit pas le temps qui passe).

## 3. Quelles sorties

**Trois niveaux d'effort** (0,5 / 1,0 / 1,6 fois la vitesse), et non deux. Deux sorties
forcent un choix binaire qui n'existe pas dans le monde : une créature peut moduler. Trois
suffisent à observer une réponse graduée, et le coût quadratique rend l'arbitrage réel.

## 4. Héritage

Croisement **par neurone** (déjà implémenté) plus mutation gaussienne d'écart-type déclaré
(`brainMutation`). Pas d'apprentissage en vie : le cerveau est hérité, pas ajusté par
l'expérience. C'est le choix du corpus, et il est déclaré.

## Ce qui est mesuré, et ce que la mesure a corrigé

Prédiction initiale : avec une nourriture abondante, la sélection devrait pousser vers un
effort élevé, et vers un effort **faible** quand la nourriture manque.

**Mesure** (250 jours, 120 créatures, cerveau à 4 unités cachées, voir
`tests/brain-forage.test.ts`) :

| Environnement | Effort moyen au début → à la fin | Population finale |
| --- | --- | --- |
| riche, coût faible | 1,02 → **1,42** | 230 |
| base | 1,08 → **1,59** | 95 |
| ressource rare | 1,10 → **1,48** | 35 |
| coût de déplacement élevé | 1,08 → **1,40** | 90 |

Deux corrections à la prédiction :

1. **L'effort monte partout**, y compris quand la ressource est rare : une créature qui ne
   trouve rien meurt, donc l'effort est une **assurance**, pas un luxe. La prédiction « effort
   faible quand la ressource manque » supposait qu'on puisse survivre sans manger, ce que le
   modèle interdit.
2. **L'optimum est presque le même dans les quatre environnements** (1,40 à 1,59), alors que
   la prédiction attendait un optimum qui suive l'environnement. Le coût quadratique pèse
   moins que le risque de mourir de faim, dans la plage de coûts testée.

Ce que la mesure **ne** montre pas, et qui reste ouvert : un coût assez élevé pour faire
baisser l'effort. Il faudrait un coût qui rende la recherche non rentable même quand elle
réussit, c'est-à-dire une plage de paramètres hors de ce que le module accepte aujourd'hui
(`moveCost` reste petit devant `foodEnergy`).

Les chiffres ci-dessus sont ceux de la mesure, pas d'une intuition.
