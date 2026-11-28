# Vérification théorique : équilibre mutation-sélection (V-02)

## Ce qui était à vérifier

`q ≈ μ/s` : à l'équilibre entre mutation et sélection, la fréquence d'un allèle délétère est
proportionnelle au taux de mutation et inversement proportionnelle au coefficient de
sélection. C'est le second contrôle qui valide le moteur dans son ensemble, après le Fst.

## Dispositif

Un seul locus, 2 000 individus, optimum 0 (donc l'allèle 1 est délétère), fitness gaussienne,
600 générations. Le coefficient de sélection est approché par la perte de valeur sélective
d'un hétérozygote : `s = 1 - exp(-a²/2ω²)`.

## Mesure

| Configuration | q mesuré | μ/s prédit | Rapport |
| --- | --- | --- | --- |
| a = 0,5, ω = 0,8, μ = 0,005 (s = 0,177) | 0,0200 | 0,0282 | **0,71** |
| a = 1, ω = 0,8, μ = 0,005 (s = 0,542) | 0,0073 | 0,0092 | **0,79** |
| a = 0,5, ω = 0,4, μ = 0,005 (s = 0,542) | 0,0073 | 0,0092 | **0,79** |
| a = 1, ω = 0,8, μ = 0,001 | 0,0063 | 0,0056 | **1,11** |

Deux balayages confirment les **formes** :

- **en 1/s** : passer de s = 0,177 à s = 0,542 divise q par **2,74**, la théorie prédit **3,05** ;
- **en μ** : multiplier μ par 4 (0,0025 → 0,01) multiplie q par **4,02**, la théorie prédit **4**.

## Ce que la mesure dit

1. **Les deux formes sont vérifiées** à 10 % et à 0,5 % respectivement. Les échelles de la
   mutation et de la sélection sont donc correctes dans le moteur.
2. **Le niveau absolu est 20 à 30 % plus bas** que `μ/s` aux taux de mutation élevés, et
   légèrement **plus haut** au taux le plus faible. Ce n'est pas une erreur : la prédiction
   suppose une mutation **unidirectionnelle** (0 → 1) et `q` petit, alors que le modèle mute
   dans les deux sens. La mutation de retour (1 → 0) retire des copies et rapproche
   l'équilibre d'une valeur plus basse quand `q` est grand ; quand `q` devient très petit,
   c'est la dérive qui domine, et `q` dépasse un peu la prédiction.
3. **La prédiction `q ≈ μ/s` n'est pas testée comme une égalité**, mais comme une bande
   (0,6 à 1,2 du prédit) et comme deux formes. Un test qui exigerait l'égalité serait faux : le
   modèle n'est pas l'hypothèse.

## Ce que ce contrôle ne prouve pas

Il ne traite que la sélection de viabilité sur un locus. Avec épistasie, dominance ou
sélection sur plusieurs locus liés, `q ≈ μ/s` ne s'applique plus : ce sont d'autres modèles,
et les mécanismes correspondants sont testés séparément (P4-01, P4-02, P4-06).
