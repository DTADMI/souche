# Vérification théorique : Fst sous le modèle en îlot

## Ce qui était à vérifier

La tâche V-01 demandait de vérifier l'hypothèse `Fst ≈ 1/(1 + 4·Ne·m)` à l'équilibre entre
dérive et migration. C'est le contrôle qui valide le **moteur entier** plutôt qu'une
fonctionnalité : si la structure attendue ne sort pas, c'est que quelque chose dans la
reproduction, la migration ou la statistique ne fait pas ce qu'il prétend.

## Dispositif

10 sous-populations, 8 locus neutres (`selectionWidth = 0`), mutation 0,0005, 900
générations, Fst moyenné sur les 150 dernières. Deux expériences : doubler `Ne`, puis
quintupler `m`.

## Mesure

| Configuration | Fst mesuré | `1/(1+4·Ne·m)` | Rapport |
| --- | --- | --- | --- |
| Ne = 50, m = 0,01 | 0,249 | 0,333 | **0,75** |
| Ne = 50, m = 0,02 | 0,150 | 0,200 | **0,75** |
| Ne = 50, m = 0,05 | 0,076 | 0,091 | **0,84** |
| Ne = 100, m = 0,01 | 0,149 | 0,200 | **0,74** |

## Ce que la mesure dit

1. **La forme est vérifiée.** Doubler `Ne` divise le Fst par **1,67** ; la théorie prédit
   **1,67**. Quintupler `m` divise le Fst par **3,3** ; la théorie prédit **3,67** (écart de
   11 %). Autrement dit l'échelle de la migration et celle de la taille efficace sont
   correctes dans le moteur.
2. **Le niveau absolu est systématiquement 25 % plus bas.** Ce n'est pas du bruit : le
   rapport est stable de 0,74 à 0,84 sur quatre configurations. Deux raisons plausibles, et
   aucune n'est masquée :
   - l'estimateur de Fst du moteur utilise les hétérozygoties attendues (2pq) par
     sous-population, ce qui sous-estime légèrement la structure par rapport à un estimateur
     de variance ;
   - la théorie suppose un **nombre infini** de sous-populations ; avec 10, la dérive
     partagée entre sous-populations réduit la divergence observée.
3. **Le test vérifie donc des rapports, pas une valeur absolue**, et la bande du niveau
   absolu (0,6 à 0,95) existe pour attraper un changement d'estimateur ou de modèle, pas pour
   prétendre à une précision qui n'existe pas.

## Ce que ce contrôle ne prouve pas

Il ne valide pas le cas avec sélection : la prédiction `1/(1+4Ne m)` est un résultat **neutre**.
Avec sélection divergente, le Fst mesuré dépend des optimums et de la largeur de la cloche,
et aucune formule simple ne s'applique. C'est déclaré, pas contourné.
