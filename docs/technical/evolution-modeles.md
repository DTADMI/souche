# Modeles d'evolution : equations et facon de les simuler

> **Owner** : Nebula Forge Digital Studio
> **Derniere mise a jour** : 2026-11-26
> **Statut** : document de recherche. Il precede le code et il le contraint.

---

## 1. Ce que ce document est, et ce qu'il n'est pas

C'est la liste des mecanismes que le simulateur **peut** representer, avec pour chacun :
la grandeur modelisee, l'equation, la forme discrete utilisable dans une boucle, et la
facon dont le code l'implemente (ou pourquoi il ne l'implemente pas encore).

Ce n'est pas un cours complet. Trois siecles de litterature tiennent mal en vingt pages,
et un simulateur n'a pas besoin de tout : il a besoin de mecanismes **attribuables**, dont
on peut dire quel effet vient de quoi. Tout ce qui rend un resultat impossible a attribuer
(epistasie forte, dominance non lineaire, environnement qui change selon la reponse) est
donc traite plus loin comme un module a part, pas comme un ingredient de base.

**Regle de lecture** : chaque section finit par « ce que le code en fait ». Une equation
qui ne se retrouve dans aucun fichier est une equation decorative, et ce document ne sert
a rien si on ne peut pas faire ce controle.

---

## 2. Le cadre minimal

| Concept | Definition operationnelle | Dans le code |
| --- | --- | --- |
| Population | ensemble d'individus qui se reproduisent entre eux | `SimulationState.individuals` |
| Sous-population (deme) | groupe entre lesquels la migration est rare | `Individual.deme` |
| Locus | position du genome dont l'etat se transmet | `config.loci` |
| Allele | etat d'un locus, ici 0 ou 1 | un octet par allele |
| Genotype | les deux alleles d'un locus (diploide) | `genotype[2*l]`, `genotype[2*l+1]` |
| Phenotype | ce que la selection voit, ici la somme des effets | `phenotypeOf` |
| Fitness | succes reproducteur relatif, entre 0 et 1 | `viabilityWeight` |
| Generation | un remplacement complet de la population | `stepGeneration` |

L'echelle de temps est **discrete** : une generation, puis une autre. C'est le choix le
plus simple a verifier, et c'est aussi celui pour lequel les equations classiques sont
ecrites (Wright-Fisher). Un modele continu (Moran, diffusion) donne des resultats voisins
avec un autre calendrier ; il est prevu comme variante, pas comme fondation.

---

## 3. Genetique des populations a un locus

### 3.1 Hardy-Weinberg : l'etat de reference

Avec `p` la frequence de l'allele 1 et `q = 1 - p` :

```
frequences genotypes : p^2  (1/1),  2pq (0/1),  q^2 (0/0)
heterozygosite attendue : H = 2pq
```

L'equilibre suppose : population grande, appariement aleatoire, pas de mutation, pas de
migration, pas de selection. Ce sont exactement les termes qu'on ajoute ensuite un par un,
donc Hardy-Weinberg n'est pas un resultat a admirer : c'est le **temoin** du simulateur.

*Ce que le code en fait* : `expectedHeterozygosity` calcule `2p(1-p)` locus par locus, et
`observedHeterozygosity` compte les heterozygotes reels. Le test `hardy-weinberg` verifie
que les deux se rejoignent dans les conditions de l'equilibre.

### 3.2 Selection de viabilite

Avec les fitness genotypiques `w11`, `w01`, `w00` et la fitness moyenne

```
w_barre = p^2 w11 + 2pq w01 + q^2 w00
```

la frequence apres selection devient

```
p' = (p^2 w11 + p q w01) / w_barre
```

*Ce que le code en fait* : il n'ecrit pas cette formule, il la **simule** : chaque individu
recoit un poids `w(z)` (voir 4.3) et les parents sont tires proportionnellement a ce poids.
C'est mathematiquement equivalent pour une generation et cela reste juste avec plusieurs
locus, ce que la formule a un locus ne permet pas. La formule sert de test : `selection`
verifie que le phenotype moyen monte vers l'optimum et que les fixations augmentent.

### 3.3 Mutation recurrente

```
p' = p (1 - mu) + q nu          (mu : 0 -> 1, nu : 1 -> 0)
```

A l'equilibre mutation-selection sur un allele deletere de coefficient `s` :

```
additif      : q_chapeau ~ mu / s
recessif     : q_chapeau ~ sqrt(mu / s)
```

*Ce que le code en fait* : `mutateInPlace` bascule chaque allele avec la probabilite `mu`
(`nu = mu` dans le moteur actuel). Le test `mutation deletere entretenue` verifie que la
population ne se fixe pas completement quand la mutation recree l'allele desavantage : un
phenotype moyen **sous** le maximum est le signe d'un equilibre, pas d'un bug.

### 3.4 Derive genetique

L'echantillonnage de `2N` alleles dans une generation finie est aleatoire. Avec `N`
individus diploides :

```
Var(p') = p (1 - p) / (2N)
probabilite de fixation d'un allele neutre = sa frequence initiale p
temps moyen de fixation (neutre) ~ 4N generations
```

*Ce que le code en fait* : le tirage des parents **est** la derive. Aucune formule n'est
ajoutee. Le test `derive` montre que deux graines divergent sur une petite population, et
que l'ecart se resserre quand la taille augmente : c'est l'inverse d'un bug, c'est la
signature de la derive.

### 3.5 Migration (modele en ilot)

```
p' = (1 - m) p + m p_barre          (p_barre : frequence moyenne des autres demes)
```

A l'equilibre entre derive et migration :

```
Fst ~ 1 / (1 + 4 Ne m)              (Ne : taille efficace, ~N en Wright-Fisher diploide)
```

*Ce que le code en fait* : `migrationRate` est la probabilite qu'un parent vienne d'une
autre sous-population ; `fst` est calcule par `(Ht - Hs) / Ht` avec `Hs` moyenne intra-deme
et `Ht` metapopulation. Le test `structure et migration` verifie que le Fst baisse quand `m`
monte. La formule `1/(1+4Ne m)` sert de controle d'ordre de grandeur, pas d'assertion
exacte : elle suppose l'ile unique et l'equilibre.

---

## 4. Genetique quantitative (le phenotype comme grandeur continue)

### 4.1 Decomposition de la variance

```
V_P = V_A + V_D + V_I + V_E
heritabilite au sens etroit : h^2 = V_A / V_P
```

`V_A` est la part additive (transmise), `V_D` la dominance, `V_I` les interactions,
`V_E` l'environnement.

*Ce que le code en fait* : le genome est strictement **additif**, donc `V_A = V_P` et
`h^2 = 1` en l'absence d'environnement. C'est une simplification declaree : elle rend la
reponse a la selection previsible, ce qui est l'interet pedagogique, et elle exclut les
resultats qui dependent de la dominance.

### 4.2 Reponse a la selection

```
R = h^2 S                 (S = difference de selection, Falconer)
Delta z_barre = G beta    (multivarie, Lande 1979 ; G = matrice genetique additive)
```

*Ce que le code en fait* : pas de formule appliquee, mais **verifiee** : le test
`selection directionnelle` constate la montee du phenotype moyen vers l'optimum, ce qui est
la forme simulee de `R`.

### 4.3 Paysage de fitness gaussien (selection stabilisante)

```
w(z) = exp( -(z - theta)^2 / (2 omega^2) )
```

`theta` est l'optimum du milieu, `omega` la tolerance. `omega` grand tend vers la
neutralite ; `theta` deplace par sous-population produit un **cline**.

*Ce que le code en fait* : c'est la seule fonction de fitness du moteur
(`viabilityWeight`). Elle est memoisee (`createDefaultFitnessCache`) parce que le phenotype
prend peu de grandeurs distinctes et que la fonction est appelee des milliers de fois par
generation.

### 4.4 Equation de Price (le cadre general)

```
Delta z_barre = Cov(w, z) / w_barre  +  E[ w * Delta z ] / w_barre
                 \_____ selection _____/   \____ transmission ____/
```

C'est la decomposition la plus generale : le premier terme mesure le lien entre fitness et
trait, le second ce que la transmission deforme (mutation, recombinaison, biais
mendelien). Ecrite par Price en 1970 (Nature 227:520-521).

*Ce que le code en fait* : rien directement, et c'est un choix. Price est un **outil
d'analyse** : sur les statistiques produites par une execution, on peut calculer les deux
termes pour savoir si un changement vient de la selection ou de la transmission. C'est une
tache de la phase d'analyse (`A-03`), pas de la boucle de simulation.

---

## 5. Comportement social et choix du partenaire

### 5.1 Regle de Hamilton (altruisme entre apparentes)

```
r * B > C
```

`r` = apparentement, `B` = benefice pour le receveur, `C` = cout pour l'acteur. Un acte
couteux se repand s'il profite assez a des apparentes. Reference : Hamilton 1964,
J. Theoret. Biol. 7:1-16.

*Ce que le code en fait* : **rien pour l'instant**, et c'est declare. Implementer Hamilton
demande une structure familiale (qui est parent de qui) que le modele Wright-Fisher ne
conserve pas : les parents sont tires a chaque generation, la parente n'est pas suivie.
Un module `structure` (pedigree) est prevu (`S-04`), et Hamilton en dependra.

### 5.2 Homogamie et selection sexuelle

```
p(appariement) = exp( -(z1 - z2)^2 / (2 sigma^2) )
```

`sigma` faible : les phenotypes semblables s'apparient (homogamie) ; `sigma` grand :
panmixie. Combine a une selection disruptive, cela peut separer deux groupes.

*Ce que le code en fait* : `assortativeMating` avec rejet borne (20 essais). Un rejet non
borne boucle a l'infini quand personne n'est acceptable : la borne est une decision de
robustesse, pas de biologie.

---

## 6. Ecologie, demographie et contagion (modules)

Ces equations ne sont pas encore implementees : elles appartiennent au module `ecologie`,
parce qu'elles changent la **taille** de la population, que le modele actuel fixe.

```
croissance logistique : dN/dt = r N (1 - N/K)
proie-predateur       : dN/dt = a N - b N P ;  dP/dt = c b N P - d P   (Lotka-Volterra)
```

*Ce que le code en fait* : la taille est **fixe** par `individualsPerDeme`, ce qui isole
selection et derive de la demographie. C'est une limite assumee : sans elle, aucun des
tests de selection ne serait interpretable.

### 6.1 Contagion (modele SIR, implemente)

```
dS/dt = - beta S I / N
dI/dt =   beta S I / N - gamma I
dR/dt =                  gamma I
R0    =   beta / gamma  =  contacts x transmission x duree d'infection
```

`R0 < 1` : chaque cas en remplace moins d'un, l'epidemie s'eteint. `R0 > 1` : vague, pic,
puis epuisement des susceptibles.

*Ce que le code en fait* : `src/engine/epidemic.ts`, modele **agent par agent** (chaque
infecte rencontre `contactsPerDay` individus tires au hasard, transmet avec une
probabilite, guerit avec `1/infectiousDays`). A grande population les courbes rejoignent
les equations ; a petite population la stochasticite se voit, ce qui est l'interet.
Ordre du pas : transmissions **puis** guerisons, sinon on surestime legerement l'epidemie
(un guerit du jour ne transmet plus). Les graphiques sortent au meme format que ceux
d'evolution (`ChartSpec`).

Ce que ce module ne fait pas : ni pathogene qui evolue, ni structure spatiale, ni
super-propagation, ni vaccination. Ce sont des modules prevus, pas des approximations
cachees.

---

## 7. Structure, clines et speciation

| Notion | Mesure | Implante ? |
| --- | --- | --- |
| Structure entre demes | `Fst = (Ht - Hs)/Ht` | oui |
| Cline (gradient spatial) | optimum par deme, phenotype moyen par deme | oui |
| Isolement reproducteur | echec d'appariement entre groupes | partiel (homogamie) |
| Incompatibilite de Dobzhansky-Muller | fitness de l'hybride reduite | non (module `speciation`) |

**Ce qu'il faut dire clairement** : le scenario `disruption` ne **demontre** pas une
speciation. Il montre une separation de phenotypes et une montee du Fst, ce qui est une
**condition** de speciation, pas une speciation. Un isolement reproducteur exige un
mecanisme explicite (hybrides moins viables, ou preference d'appariement qui exclut
l'autre groupe), et ce mecanisme n'est pas encore code.

---

## 8. Theorie neutre

A un locus neutre, le taux de substitution (fixations par generation) vaut le taux de
mutation : `k = mu`, independamment de la taille de population. C'est le resultat de Kimura
(1968, 1983) qui a rendu la variation moleculaire comprehensible sans selection.

*Ce que le code en fait* : verifiable dans le scenario `derive` en comptant les fixations
sur une longue execution avec mutation. C'est une mesure de validation prevue (`V-02`),
pas encore automatisee.

---

## 9. Ce que le code simule, exactement

| Mecanisme | Implementation | Test qui le prouve |
| --- | --- | --- |
| Diploidie, deux alleles, additif | `genome.ts` | `hardy-weinberg` |
| Selection de viabilite gaussienne | `fitness.ts` + `simulation.ts` | `selection` |
| Mutation ponctuelle | `genome.ts` (`mutateInPlace`) | `mutation deletere` |
| Derive (echantillonnage) | `simulation.ts` | `derive genetique` |
| Migration en ilot | `simulation.ts` | `structure et migration` |
| Recombinaison libre | `genome.ts` (`recombine`) | determinisme des histoires |
| Homogamie | `simulation.ts` | `disruption` (indirect) |
| Extinction locale | `simulation.ts` (poids nul -> pas d'enfant) | `une population condamnee s'eteint` |
| Contagion SIR agent par agent | `epidemic.ts` | `tests/epidemic.test.ts` |

---

## 10. Ce qui n'est pas simule, et pourquoi

- **Dominance et epistasis** : rendent un resultat inattribuable sans experience controlee.
- **Liaison (linkage)** : la recombinaison libre surestime la diversite ; un module `linkage`
  est prevu avec une carte genetique.
- **Structure d'age** : la generation est synchronisee, tout le monde meurt en meme temps.
- **Espace explicite** : la migration est une probabilite, pas une distance. Un module
  `espace` (grille, distance, barriere) est prevu.
- **Plasticite et epigenetique** : la transmission est strictement genetique.
- **Environnement qui change** : `theta` est constant sur une execution. Un scenario a
  optimum mobile existe comme idee, pas comme code.

---

## 11. Pieges numeriques rencontres (mesures, pas suppositions)

1. **Sous-verse de `exp`** : avec `omega = 0,05` et un ecart de 38 unites, la fitness vaut
   `exp(-288800)`, donc exactement 0 en virgule flottante. Un tirage uniforme de secours
   faisait alors survivre des individus "impossibles" : la population ne mourait jamais.
   Corrige : un poids total nul signifie **aucun parent viable**, donc extinction.
2. **Boucle de rejet non bornee** : l'homogamie rejette des partenaires ; sans borne, une
   population qui refuse tout ne rendrait plus la main. Borne a 20 essais.
3. **Cout quadratique** : 2000 individus font 3,7 ms par generation, 8000 en font 10 a 14 ms,
   64000 depassent 100 ms. D'ou le plafond `population.max` a 8000 (voir `limits.ts`).
4. **Cache non borne** : un cache de fitness qui grandit sans limite coute plus qu'il ne
   rapporte. Il se vide a 4096 entrees.

---

## 12. Ethique : ce que ce simulateur refuse de faire

Un simulateur d'evolution touche a un domaine qui a servi a justifier des politiques
d'extermination. Le produit prend donc trois engagements, verifiables dans le code et dans
les textes :

1. **Aucune population humaine reelle.** Les creatures simulees sont fictives ou abstraites.
   Aucun trait associe a un groupe humain n'est modelisable.
2. **Aucune notion d'amelioration de l'espece.** La fitness est un succes reproducteur
   **relatif dans un milieu donne**, jamais une qualite morale ou une valeur d'etre. Les
   textes de l'interface emploient « succes reproducteur », jamais « meilleur ».
3. **Aucune graduation de personnes.** Pas de classement d'individus, pas de tableau
   « meilleur genome ». L'interface montre des distributions et des frequences.

L'eugenisme est une theorie normative deguisee en biologie ; le simulateur ne lui fournit
aucune surface.

---

## 13. Sources

References primaires verifiees dans cette passe (page ou DOI ouvert) :

- Price, G. R. (1970). Selection and Covariance. *Nature*, 227, 520-521.
  DOI : 10.1038/227520a0. https://www.nature.com/articles/227520a0
- Lande, R. (1979). Quantitative genetic analysis of multivariate evolution, applied to
  brain:body size allometry. *Evolution*, 33(1), 402.
  DOI : 10.1111/j.1558-5646.1979.tb04694.x
- Hamilton, W. D. (1964). The genetical evolution of social behaviour. I.
  *Journal of Theoretical Biology*, 7, 1-16.
  DOI : 10.1016/0022-5193(64)90038-4

Ouvrages de reference, avec edition et ISBN verifies (tache `R-03`, sources en fin de
section) :

- Darwin, C. (1859). *On the Origin of Species*. London: John Murray. **Pas d'ISBN** : le
  numero normalise n'existait pas en 1859, et les reeditions modernes ont chacune le leur.
  Citer l'edition originale est donc l'usage correct.
- Fisher, R. A. (1930). *The Genetical Theory of Natural Selection*. Oxford: Clarendon Press.
  Edition de reference : *A Complete Variorum Edition*, Oxford University Press, 1999,
  ISBN **978-0-19-850440-5**.
- Wright, S. (1931, 1932). Evolution in Mendelian populations / The roles of mutation,
  inbreeding, crossbreeding and selection in evolution. *Genetics* 16, 97-159 ; *Proceedings
  of the Sixth International Congress of Genetics* 1, 356-366. Articles de revue : **pas
  d'ISBN**, DOI quand il existe.
- Kimura, M. (1983). *The Neutral Theory of Molecular Evolution*. Cambridge University Press,
  broche, ISBN **978-0-521-31793-1**.
- Falconer, D. S. & Mackay, T. F. C. (1996). *Introduction to Quantitative Genetics*, 4e
  edition. Longman, ISBN **978-0-582-24302-6**.
- Hartl, D. L. & Clark, A. G. (2007). *Principles of Population Genetics*, 4e edition.
  Sinauer, ISBN **978-0-87893-308-2** (livre) ; edition numerique chez Oxford University
  Press, ISBN 978-0-19-777873-9.
- Nowak, M. A. (2006). *Evolutionary Dynamics: Exploring the Equations of Life*. Harvard
  University Press, ISBN **978-0-674-02338-3**.

Sources verifiees le 2026-11-27 : Pearson (`9780582243026`), Cambridge University Press
(`9780521317931`), Oxford University Press (`9780198504405`), Sinauer/VitalSource
(`9780878933082`), Harvard University Press (`9780674023383`).

Les deux entrees du registre `docs/technical/research-ledger.json` liees a ce document sont
**resolues** : le corpus de videos (28 transcriptions) et l'ISBN de Kimura (978-0-521-31793-1).
Le quota du fournisseur s'etait epuise le 2026-11-26 ; il a ete repris le 2026-11-27 par des
requetes espacees, et chaque ISBN porte la source qui l'atteste.
