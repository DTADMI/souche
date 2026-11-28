# Décision : pathogène qui évolue (P4-10)

## Ce qu'il fallait décider

« Un pathogène qui évolue » peut vouloir dire trois choses très différentes, et elles ne se
mesurent pas avec le même modèle.

| Version | Ce qu'elle demande | Ce qu'elle mesure |
| --- | --- | --- |
| Échappement immunitaire | un état immunitaire par hôte et par souche | la durée d'une vague, la réinfection |
| Virulence qui évolue | une souche par infection, un compromis transmission/virulence | la **virulence moyenne** à l'équilibre |
| Hôte qui évolue | de la génétique d'hôte (résistance) | la fréquence des allèles de résistance |

## Décision

**Virulence qui évolue, avec le compromis d'Anderson-May.** Chaque infection porte une
souche caractérisée par sa virulence `μ`. La transmission suit une fonction **saturante** :

```
beta(mu) = betaMax * mu / (mu + k)
```

Une souche plus virulente transmet plus, mais **de moins en moins** : le bénéfice sature
alors que le coût (mortalité des hôtes) continue de croître.

**Ce qui est écarté, et pourquoi**

- **Échappement immunitaire** : demande un état immunitaire par souche et par hôte, donc une
  matrice d'immunité. C'est un autre modèle, pas un réglage, et il doublerait la taille du
  module pour un résultat déjà connu (vagues successives).
- **Hôte qui évolue** : c'est de la génétique d'hôte, donc le module `simulation`, pas
  `epidemic`. Le mélanger aux deux échelles de temps que le module sépare déjà aurait annulé
  sa raison d'être.

## Le mécanisme, en trois lignes

1. Une infection transmet avec `beta(μ)` de sa souche, et tue son hôte avec `μ` par jour (en
   plus de la guérison).
2. Une nouvelle infection hérite de la souche de sa source, avec une mutation gaussienne
   d'écart-type déclaré.
3. On mesure la **virulence moyenne des infectés** : elle doit converger vers un intermédiaire,
   ni zéro ni le maximum.

## Ce qui est mesuré, et ce que la mesure a corrigé

Prédiction : la virulence moyenne converge vers un **intermédiaire**, celui que le compromis
rend le plus transmissible.

Mesure (4000 hôtes, `betaMax` 0,25, `k` 0,15, mutation 0,02) :

| Souche de départ | Virulence moyenne | Morts | Durée |
| --- | --- | --- | --- |
| 0,05 (faible) | 0,056 → **0,102** | 1 708 | 66 jours |
| 0,30 (élevée) | **0,300** → 0,300 | 2 947 | 34 jours |
| 0,05 avec `k` = 0,05 (saturation forte) | 0,053 → **0,075** | 1 504 | 56 jours |

Trois lectures, dont deux corrigent la prédiction :

1. **La virulence monte quand elle part bas** (0,05 → 0,10) : le compromis pousse bien vers le
   haut tant que le bénéfice de transmission domine le coût.
2. **Elle ne baisse pas quand elle part haut.** Avec une souche déjà virulente, l'épidémie
   s'éteint en 34 jours, avant que la sélection n'ait le temps de favoriser les souches plus
   douces. Ce n'est donc pas un optimum atteint, c'est une **épidémie qui s'arrête** — et le
   modèle ne prétend pas le contraire.
3. **Une saturation plus forte abaisse la virulence d'équilibre** (0,075 contre 0,102) :
   quand le bénéfice sature vite, le coût pèse plus tôt.

La note du graphique dit la deuxième lecture, parce que c'est la différence entre un équilibre
évolutif et une contrainte épidémiologique.
