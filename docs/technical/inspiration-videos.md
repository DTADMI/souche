# Corpus d'inspiration : ce qu'il dit, et ce qu'on en fait

> **Owner** : Nebula Forge Digital Studio
> **Derniere mise a jour** : 2026-11-27
> **Statut** : corpus **traite** (28 transcriptions lues, 7 descriptions, 2 clips visuels sans parole).

## 1. Methode, et la correction d'une erreur de methode

Deux essais d'extraction par le fournisseur de recherche ont echoue, et j'ai ecrit
« extraction impossible » alors que `yt-dlp` et `whisper-cli` etaient installes sur ce poste.
C'etait faux, et la correction est un outil, pas une intention :

| Outil | Role |
| --- | --- |
| `scripts/nf-youtube-transcript.mjs` | sous-titres via `yt-dlp` ; repli audio + `whisper-cli` (local) ; autotest de 8 cas |
| `scripts/nf-youtube-corpus.mjs` | traite une liste : metadonnees, transcription, fiche compacte, index ; **resumable** (`--index-only`) |

Resultat sur les 37 liens : **28 transcriptions**, 7 descriptions publiques (aucune piste de
sous-titres), et **2 clips accessibles mais sans parole** (`oiRWFP8rvIU`, `vYqLXlkG2i0`).
L'index genere est `docs/reference/youtube-corpus.md` ; les transcriptions completes restent
hors depot.

**Correction du 2026-11-27** : ces deux clips avaient ete notes « indisponibles ». C'etait
faux. `yt-dlp` rend leur titre, leur chaine et leur duree, et whisper ne trouve que 4 et 8
caracteres de parole sur 51 s et 264 s : ce sont des **clips visuels**, sans narration. Le
diagnostic exact est « accessible, sans parole », et il change ce qu'on peut en attendre : on
ne peut pas citer un contenu parle qui n'existe pas, mais on peut dire ce que la video
**montre** (un troupeau, une vie numerique) sans inventer de commentaire.

## 2. Ce qu'est ce corpus

Deux familles, tres differentes, et c'est utile de les distinguer :

| Famille | Exemples | Ce qu'elle apporte |
| --- | --- | --- |
| **Primer** (simulations minimales, un mecanisme a la fois) | *Simulating Natural Selection*, *Simulating Green Beard Altruism*, *How To Catch A Cheater With Math*, *Simulating the Evolution of Rock, Paper, Scissors*, *Simulating the Evolution of Aggression*, *Simulating the Evolution of Teamwork*, *Simulating the Evolution of Aging*, *Simulating Competition and Logistic Growth*, *Simulating a single brain cell* | la pedagogie : un parametre change, une consequence montree, aucune conclusion morale |
| **The Bibites** (vie numerique emergente) | *The Bibites: Digital Life*, *brain tutorial*, *Is Digestion necessary for the Evolution of Predation?*, *Corpses and Seasons*, *20 Hours Of Microscopic Evolution* | l'ambition : cerveaux, ecosystemes, predateurs, saisons, cadavres ; ce qu'un moteur doit porter pour que l'emergence soit possible |
| Hors sujet biologique | *Simulating Supply and Demand*, *alternate voting systems*, *Overexplaining the binomial distribution* | la forme (distribution, systemes de vote) ; le fond n'est pas notre sujet |

## 3. Ce que la video la mieux documentee dit exactement

*Simulating Natural Selection* (Primer) pose un modele complet, et c'est celui qui manque
encore au moteur :

- les creatures vivent sur un plan ; **la nourriture apparait chaque matin** ;
- une creature qui ne trouve rien avant d'epuiser son **energie** meurt ;
- une piece de nourriture et un retour au nid : elle survit ; **deux pieces : elle survit et
  se reproduit** ;
- la population monte jusqu'a environ **95 creatures**, puis la competition pour la
  nourriture commence : la **capacite de charge** emerge, elle n'est pas fixee ;
- trois traits varient : **vitesse, taille, perception**, chacun avec un **cout** (aller vite
  coute de l'energie et reduit le terrain couvert) ;
- le suivi se fait sur un **nuage de points en trois dimensions** (une creature = un point
  dans l'espace vitesse/taille/perception) ;
- passer de 100 a 10 pieces de nourriture ne reduit pas seulement le nombre de creatures :
  **cela change quelles creatures existent** ;
- deux phrases a garder telles quelles : « *the population evolved* », pas l'individu ; et
  « *natural selection doesn't care what I or anyone else thinks is best* ».

Ce sont des resultats **de la simulation de l'auteur**, pas des lois : le document les cite
comme choix de conception, jamais comme mesures du vivant.

## 4. Traduction en concepts du moteur

| Theme du corpus | Concept a implementer | Etat | Tache |
| --- | --- | --- | --- |
| Nourriture, energie, survie, reproduction a deux pieces | `foraging` : budget d'energie et capacite de charge emergente | a faire | `P4-11` |
| Traits avec couts, nuage de points 3D | `scatter` : graphique d'espace des traits | a faire | `P4-12` |
| Pierre-papier-ciseaux | `rps` : avantage dependant de la frequence | a faire | `P4-13` |
| Altruisme a barbe verte | `greenbeard` : appariement sur un marqueur visible | a faire | `P4-14` |
| Vieillissement | `senescence` : mortalite qui augmente avec l'age | a faire | `P4-15` |
| Equipe et agression (jeu a deux) | `games` : matrices de gains, strategies hereditaires | a faire | `P4-16` |
| Cerveau d'une cellule, puis cerveaux | `brain` : reseau minimal, sorties = actions | a faire | `P4-17` |
| Ecosysteme, predateurs, proies | `ecology` : Lotka-Volterra agent par agent | a faire | `P4-03` |
| Saisons, cadavres, digestion | `seasons` : ressources qui varient, matiere morte | a faire | `P4-18` |
| Selection, derive, mutation, migration | deja implemente | fait | - |
| Contagion SIR | deja implemente | fait | `P4-08` |

Deux consequences de methode, deja tenues par le code :

1. **Un mecanisme a la fois** : c'est la regle d'attribution du produit, et c'est la forme de
   tout le corpus. Les concepts sont des operateurs composables (`src/engine/concepts.ts`).
2. **Aucune conclusion morale** : le corpus montre des populations qui changent, jamais des
   creatures « meilleures ». Le produit suit : pas de score, pas de classement.

## 5. Ce que ce corpus ne donne pas

- **Aucune donnee empirique** : ce sont des simulations commentees, pas des articles. Les
  references savantes du produit sont dans `evolution-modeles.md`.
- **Aucune mesure de performance** : les videos ne disent pas combien d'agents elles
  simulent. Nos plafonds viennent de nos mesures (`limits.ts`).
- **Rien sur les deux clips sans parole** : ils restent listes, sans contenu parle suppose ;
  seul leur sujet visuel est decrit par leur titre et leur miniatures.
