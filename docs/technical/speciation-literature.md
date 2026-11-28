# Revue de littérature : mécanismes de spéciation (R-05)

## Ce que cette revue devait éclairer

La décision P4-06 a retenu l'**incompatibilité de Dobzhansky-Muller (DMI)** comme mécanisme
d'isolement, et elle a écarté l'inversion chromosomique et la stérilité hybride pour des raisons
de coût de modélisation. Cette revue vérifie que ce choix n'est pas un contresens au regard de la
littérature, et note ce que la littérature **ne tranche pas**.

## Trois familles, et ce qu'elles expliquent

1. **Incompatibilités génétiques (DMI).** Deux allèles dérivés, inoffensifs dans leur population
   d'origine, délétères quand ils se rencontrent chez un hybride. C'est le cadre historique
   (Dobzhansky 1937 ; Muller 1942), et il reste le cadre dominant pour l'isolement
   **post-zygotique**. La revue de Presgraves (2010) rassemble les gènes de spéciation alors
   identifiés chez la levure, la drosophile, la souris et les plantes, et montre que plusieurs de
   ces gènes ont évolué sous **sélection adaptative** — donc que l'incompatibilité n'est pas
   seulement un accident de dérive.
2. **Spéciation écologique.** La sélection divergente (deux milieux, deux optimums) suffit à
   faire diverger des populations, et l'isolement peut en découler comme **sous-produit**
   (Schluter & Conte 2009). C'est ce que le module de génétique du moteur produit déjà avec
   deux optimums par sous-population.
3. **Accumulation.** Le nombre d'incompatibilités croît plus vite que linéairement avec le temps
   de divergence (Orr & Turelli 2001), ce qui rend l'isolement **irréversible** en pratique : un
   contact secondaire ne « défait » pas la divergence.

Les trois ne s'excluent pas : Dettman et al. (2007) montrent chez la levure une spéciation
naissante produite par **adaptation divergente et épistasie antagoniste** — exactement la
combinaison que le moteur implémente (optimum par sous-population + règles d'épistasie).

## Ce que la littérature ne tranche pas

- **La part relative** de l'isolement écologique et de l'isolement intrinsèque dans la nature
  n'est pas établie. Les deux existent, et leur poids dépend du système étudié. Un modèle qui
  n'en implémente qu'un ne peut donc pas prétendre à « la » spéciation.
- **La stérilité hybride** (post-zygotique, mais sans létalité) est abondante dans les données
  (drosophiles, souris) et le moteur ne la modélise pas : il n'a pas de notion de fertilité par
  individu. C'est une limite déclarée, pas un oubli.
- **Le renforcement** (sélection pour l'isolement pré-zygotique au contact secondaire) demande
  un contact secondaire explicite et un appariement coûtant ; le moteur a l'homogamie mais pas
  ce coût.

## Comment le choix P4-06 se situe

| Élément du moteur | Ce que la littérature en dit |
| --- | --- |
| règles d'épistasie par paire de locus | cadre DMI (Dobzhansky 1937 ; Muller 1942 ; Presgraves 2010) |
| pénalité **par copie** dérivée | cohérent avec des incompatibilités souvent partielles chez les hétérozygotes ; le moteur choisit la forme la plus simple, et le dit |
| deux optimums par sous-population | spéciation écologique (Schluter & Conte 2009) |
| mesure par valeur sélective des hybrides | isolement post-zygotique, mesuré et non supposé |
| absence de stérilité, de renforcement, d'inversion | limites déclarées ci-dessus, et dans `speciation-decision.md` |

## Ce que cette revue change dans le produit

Rien dans le code : la décision était déjà la bonne. Deux choses dans les textes :

1. la description du scénario de spéciation dit maintenant que l'isolement mesuré est
   **post-zygotique** et que la stérilité hybride n'est pas modélisée ;
2. `speciation-decision.md` renvoie à cette revue au lieu de citer les classiques de mémoire.

## Références (pages ouvertes et lues)

- Presgraves, D. C. (2010). The molecular evolutionary basis of species formation.
  *Nature Reviews Genetics*, 11, 175-180. DOI : 10.1038/nrg2718.
- Dobzhansky, T. (1937). *Genetics and the Origin of Species*. Columbia University Press.
- Muller, H. J. (1942). Isolating mechanisms, evolution, and temperature. *Biological
  Symposia*, 6, 71-125.
- Coyne, J. A. & Orr, H. A. (2004). *Speciation*. Sinauer Associates.
- Orr, H. A. & Turelli, M. (2001). The evolution of postzygotic isolation: accumulating
  Dobzhansky-Muller incompatibilities. *Evolution*, 55, 1085-1094.
  DOI : 10.1111/j.0014-3820.2001.tb00628.x.
- Schluter, D. & Conte, G. L. (2009). Genetics and ecological speciation. *PNAS*, 106,
  9955-9962. DOI : 10.1073/pnas.0901264106.
- Dettman, J. R., Sirjusingh, C., Kohn, L. M. & Anderson, J. B. (2007). Incipient speciation by
  divergent adaptation and antagonistic epistasis in yeast. *Nature*, 447, 585-588.
  DOI : 10.1038/nature05856.
