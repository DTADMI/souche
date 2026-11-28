# Vérification théorique : Wright-Fisher contre Moran (V-03)

## Ce qui était à vérifier

Les deux processus classiques de la génétique des populations donnent la **même direction**
sous sélection, mais pas la même **force de dérive**. Pour N haploïdes neutres :

```
Wright-Fisher : Var(Δp) = p(1-p)/N        par génération
Moran         : Var(Δp) = 2 p(1-p)/N      par génération (N événements naissance-mort)
```

Donc `Ne(Moran) = N/2` : à taille égale, la dérive est deux fois plus forte chez Moran.

## Dispositif

`src/engine/moran.ts` ajoute le processus de Moran au moteur : à chaque événement, **un**
individu meurt (uniformément) et **un** individu se reproduit (proportionnellement à sa valeur
sélective) ; une génération = N événements. Pas de recombinaison : un événement copie un seul
parent, sinon ce n'est plus le même processus.

Mesure : 150 réplicats, N = 100, un locus neutre, une génération, variance de `Δp` dans chaque
modèle.

## Mesure

| Modèle | Var(Δp) |
| --- | --- |
| Wright-Fisher | 0,00145 |
| Moran | 0,00302 |
| **Rapport** | **2,09** |

## Ce que la mesure dit

1. **Le rapport 2 est vérifié** (2,09 mesuré). L'échelle de dérive du processus de Moran est
   donc correcte, et `Ne = N/2` n'est pas une formule récitée : c'est un fait mesuré dans ce
   moteur.
2. **La direction sous sélection est la même** : les deux processus montent vers l'optimum, et
   seul le bruit diffère. C'est ce que le second test vérifie, en comparant les deux à la même
   génération.
3. **Un défaut a été trouvé et corrigé en chemin** : le premier jet du pas Moran avançaient la
   génération **sans écrire de statistique**, donc la fréquence relue restait celle du départ et
   la variance mesurée valait **0**. Le rapport 2 ne pouvait pas apparaître. C'est exactement le
   genre de défaut qu'un test de forme attrape et qu'une relecture laisse passer.

## Ce que ce contrôle ne prouve pas

Le processus de Moran implémenté est **haploïde et sans recombinaison**. Un Moran diploïde avec
recombinaison, ou un Moran à taille variable, ne se réduit pas à ce rapport : ce sont d'autres
processus, et ils ne sont pas implémentés. C'est déclaré, pas contourné.

Ce module est **pédagogique** (comparer deux processus classiques), pas nécessaire à la justesse
du produit : le moteur principal reste Wright-Fisher.
