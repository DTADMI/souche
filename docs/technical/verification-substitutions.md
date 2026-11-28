# Vérification : taux de substitution neutre (R-04)

## Ce qui était demandé

Vérifier, sur une longue exécution, que le taux de substitution neutre égale le taux de
mutation : `k = μ` par locus et par génération. C'est un résultat classique de la théorie
neutre, et il aurait bouclé le chapitre des vérifications.

## Ce que la mesure a montré

Dispositif : populations de 100 et 200 individus, 16 locus, sélection nulle, migration nulle,
2 000 et 1 500 générations. On compte les **événements de fixation** (un locus qui passe d'un
état polymorphe à 0 ou 1).

| Population | μ | Générations | Fixations comptées | μ·T·L attendu | Rapport |
| --- | --- | --- | --- | --- | --- |
| 100 | 0,001 | 2 000 | **637** | 32 | **19,9** |
| 200 | 0,002 | 1 500 | **1** | 48 | **0,02** |

## Pourquoi ces chiffres ne mesurent pas ce qu'on croyait

Le modèle du moteur est à **deux allèles réversibles** : une mutation fait 0 → 1 **et** 1 → 0,
avec le même taux. Or `k = μ` est un résultat du modèle à **sites infinis** (ou à mutations
irréversibles), où une fixation est **absorbante** : une fois l'allèle fixé, il le reste.

Ici, une fixation n'est pas absorbante : à `2Nμ = 0,2` (100 individus, μ = 0,001), un locus
fixé reçoit une mutation nouvelle toutes les cinq générations environ, retombe en polymorphisme,
puis se re-fixe. Chaque « fixation » n'est donc pas une substitution : c'est une fluctuation, et
le compteur en voit 637 là où la théorie en attendrait 32. À `2Nμ = 0,8` (200 individus,
μ = 0,002), l'équilibre réversible est proche de `p = 0,5` et le locus ne se fixe presque
jamais : **1** événement au lieu de 48.

Le rapport entre les deux lignes (19,9 et 0,02) n'est donc pas une erreur : c'est la signature
du régime, de part et d'autre de `2Nμ ≈ 1`.

## Conclusion, et ce qui manque pour aller plus loin

**La vérification ne peut pas être faite sur ce modèle, et c'est une propriété du modèle, pas un
défaut du moteur.** Pour la faire, il faudrait un modèle à **sites infinis** : chaque mutation
crée un allèle nouveau, donc une fixation ne peut plus être défaite par une mutation de retour.
C'est un changement de représentation du génome (un allèle n'est plus un bit mais un identifiant
d'événement), et il n'est pas fait.

Ce que la mesure apporte quand même : elle **borne la validité** de tout ce que le moteur dit sur
les substitutions, et elle explique pourquoi les résultats de diversité (Fst, `q ≈ μ/s`) tiennent
alors que celui-ci ne tient pas — les premiers sont des propriétés stationnaires, le second
suppose l'absence de retour.

Un test (`tests/substitutions.test.ts`) protège cette conclusion : il vérifie qu'un locus fixé
redevient polymorphe sous mutation, c'est-à-dire que la fixation **n'est pas absorbante** dans ce
modèle. Si quelqu'un ajoutait un jour les sites infinis, ce test deviendrait faux, et le
document devrait être réécrit — ce qui est exactement le comportement voulu.
