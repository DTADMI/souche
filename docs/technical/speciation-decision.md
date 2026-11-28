# Décision : mécanisme de spéciation (P4-06)

## Le problème

La tâche était marquée « décision à prendre » pour une raison précise : coder une
spéciation sans choisir le mécanisme revient à coder une intuition. Trois mécanismes sont
classiques, et ils ne mesurent pas la même chose.

| Mécanisme | Ce qu'il modélise | Ce qu'il exige |
| --- | --- | --- |
| Isolement géographique (allopatrie) | deux populations séparées divergent par dérive et sélection | une barrière et du temps — **déjà en place** (P4-05) |
| Spéciation écologique | la sélection divergente et l'homogamie suffisent | deux optimums + homogamie — **déjà en place** |
| Incompatibilité génétique (Dobzhansky-Muller) | deux allèles dérivés, inoffensifs séparément, délétères ensemble | une **épistasie** entre locus |

Les deux premiers sont des **conditions**, pas des mécanismes : ils produisent de la
divergence, pas encore de l'isolement reproducteur. Le troisième est le mécanisme qui rend
la divergence **irréversible** : au contact secondaire, les hybrides paient.

## Décision

**Implémenter l'incompatibilité de Dobzhansky-Muller comme règle d'épistasie facultative**
(`epistasis` dans `SoucheConfig`), et mesurer l'isolement reproducteur par un **indice**
calculé, pas par une impression.

```
regle = { a, b, penalty }        // deux locus, une penalite dans [0, 1)
w_epistasie = (1 - penalty) ^ min(copies(a), copies(b))     copies = 0, 1 ou 2
```

La pénalité est appliquée **par copie** (porteur simple = demi-pénalité, homozygote =
pénalité entière) parce qu'un hybride F1 est hétérozygote aux deux locus : la pénalité
complète dès la première génération aurait fait de tout hybride un mort, ce qui n'est pas
un modèle, c'est une conclusion.

## La mesure

`isolationIndex(state)` échantillonne des couples **dans** une sous-population et **entre**
sous-populations, forme les hybrides par recombinaison, et compare la valeur sélective
moyenne :

```
I = 1 - w(entre) / w(dans)
```

I = 0 : les hybrides ne paient rien, il n'y a pas d'isolement. I proche de 1 : les hybrides
sont presque inviables. L'échantillonnage utilise une graine fixe, donc le résultat est
reproductible et comparable entre deux exécutions.

La position de ce choix dans la littérature est vérifiée dans
`docs/technical/speciation-literature.md` (7 références avec DOI, page de revue ouverte). Ce qui
en ressort pour le produit : l'isolement mesuré ici est **post-zygotique**, et la **stérilité
hybride** n'est pas modélisée (le moteur n'a pas de fertilité par individu). C'est une limite
déclarée, pas un oubli.

## Ce que la décision écarte, et pourquoi

- **Suppression de recombinaison (inversion)** : demanderait la liaison génétique (P4-01),
  qui n'existe pas encore. Le mécanisme est bon, mais il aurait fallu deux chantiers pour un
  seul résultat.
- **Isolement post-zygotique par stérilité** : exige un sex-ratio et une notion de fertilité
  par individu ; le moteur n'en a pas, et l'ajouter aurait changé le modèle de reproduction.
- **Spéciation « par seuil »** : déclarer une espèce quand Fst dépasse 0,3 serait une
  convention d'affichage, pas un mécanisme. Refusé : un seuil ne crée pas un isolement.

## Ce qu'on attendait, et ce que la mesure a corrigé

Prédiction initiale : avec une pénalité non nulle et deux optimums éloignés, l'indice
d'isolement augmente avec le temps de divergence, et il reste proche de zéro sans épistasie.

**La mesure a contredit la seconde moitié de la prédiction, et c'est elle qui a changé le
dispositif.** Deux sous-populations à optimums 0 et 4, `selectionWidth` 0,5, même sans aucune
épistasie : l'indice **total** vaut déjà **0,981** à la génération 40 et **0,999** à la
génération 200. Un indice unique aurait donc attribué à la génétique ce qui revient à
l'écologie : un hybride est mal adapté *localement*, indépendamment de son génotype.

D'où **deux indices** dans le rapport :

| Générations | Total, avec DMI | Intrinsèque, avec DMI | Total, sans DMI | Intrinsèque, sans DMI |
| --- | --- | --- | --- | --- |
| 40 | 0,968 | 0,058 | 0,981 | 0,000 |
| 100 | 0,990 | 0,113 | 0,993 | 0,000 |
| 200 | 0,995 | 0,101 | 0,999 | 0,000 |
| 400 | 0,992 | 0,097 | 0,998 | 0,000 |

Lecture : l'isolement **intrinsèque** est nul sans incompatibilité (0,000 partout) et non nul
avec elle (0,06 à 0,11) ; il **plafonne** autour de 0,10, parce que la pénalité par copie
(0,6) et l'hétérozygotie des hybrides bornent ce qu'un F1 peut payer. L'isolement **total**
est presque entièrement écologique, et il sature à 0,99 dès que les milieux sont assez
éloignés.

C'est cette mesure, et pas une intuition, qui justifie le scénario : deux populations
adaptées à des milieux différents sont **déjà** isolées ; l'incompatibilité génétique ajoute
une barrière qui ne dépend pas du milieu, et c'est celle-là qui rend la divergence
irréversible.
