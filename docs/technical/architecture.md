# Souche : architecture, qualites et limites

> **Owner** : Nebula Forge Digital Studio
> **Derniere mise a jour** : 2026-11-26
> **Statut** : conception validee, moteur scaffolde et teste. L'interface vient apres.

---

## 1. Responsabilite du produit

**Souche fait evoluer des populations fictives sous des mecanismes explicites, et montre
les consequences.** Une phrase, une responsabilite.

Ce que cela implique, et ce que cela exclut :

- l'utilisateur choisit les mecanismes et voit leur effet, donc chaque resultat est
  **attribuable** a un mecanisme nomme ;
- le produit ne cherche pas a *predire* une espece reelle : une simulation qui predit ment
  sur sa precision ;
- ce n'est pas un jeu : pas de score, pas de recompense, pas de progression a debloquer.

---

## 2. Structure

```
souche/
  src/engine/            moteur pur, sans DOM, testable en ligne de commande
    limits.ts            registre des limites, avec la mesure qui les justifie
    types.ts             configuration, etat, statistiques
    rng.ts               generateur deterministe (mulberry32)
    genome.ts            genotype diploide additif, mutation, recombinaison
    fitness.ts           viabilite gaussienne, homogamie
    simulation.ts        le pas : selection, migration, appariement, mutation
    stats.ts             heterozygosite, Fst, fixations, phenotype moyen
    validate.ts          refus argumentes de configuration
    config-io.ts         import JSON en liste blanche, export
    fitness-cache.ts     memoisation bornee de la fonction la plus chaude
    observer.ts          durees, evenements, empreinte deterministe
    presets.ts           scenarios qui isolent un mecanisme
    concepts.ts          operateurs composables (selection, derive, mutation, migration)
    charts.ts            descriptions de graphiques, sans dessin
    epidemic.ts          deuxieme module : contagion SIR, agent par agent
    forage.ts            troisieme module : nourriture, energie, capacite de charge
    game.ts              quatrieme module : jeux, strategies, senescence, greenbeard
    lv.ts                cinquieme module : proies et predateurs (Lotka-Volterra)
    index.ts             API publique
  src/cli/run.ts         demonstration sans interface (preuve que le moteur tourne)
  src/app/               interface web (phase 2, non commencee)
  tests/                 tests unitaires du moteur
  docs/                  ce document, l'action-plan, la recherche
```

Regle de dependance, dans un seul sens : `limits -> types -> rng -> genome -> fitness ->
stats -> simulation`. Aucun module du moteur n'importe l'interface, le stockage ou React.
Consequence concrete : le meme code tourne dans un test, dans un navigateur et en ligne de
commande, et c'est ce qui permet de verifier la biologie sans interface.

---

## 3. Contrat de determinisme

Le moteur est **deterministe** : meme configuration, meme graine, meme histoire, octet pour
octet. Trois consequences tenues par des tests :

1. deux executions donnent la meme `history` ;
2. l'empreinte `stateDigest` est stable et change avec la graine ;
3. une generation ne modifie pas l'etat precedent (les fonctions renvoient un nouvel etat).

Sans ce contrat, une capture d'ecran de simulation ne prouve rien et un rapport de bogue
n'est pas reproductible.

---

## 4. Limites et strategies

Chaque limite vit dans `src/engine/limits.ts`, avec sa raison mesuree. Le tableau ci-dessous
est verifie mecaniquement : `tests/limits.test.ts` echoue si une grandeur du registre ne
correspond pas a la ligne correspondante.

| Identifiant | Valeur | Unite | Pourquoi cette valeur | Strategie au-dela |
| --- | --- | --- | --- | --- |
| `demes.max` | 32 | sous-populations | au-dela, la carte du monde devient illisible | decouper le monde en scenarios |
| `population.max` | 8000 | individus | mesure : 10 a 14 ms par generation selon le decoupage, soit une generation par image | reduire la taille avant d'augmenter les demes |
| `deme.size.max` | 2000 | individus | mesure : 3,7 ms par generation a 2000 individus et 8 locus | plafond de metapopulation |
| `deme.size.min` | 4 | individus | sous 4, la derive domine tout et la selection n'a plus de matiere | avertissement dans l'interface |
| `loci.max` | 16 | locus | au-dela, la variance expliquee n'est plus distinguable du bruit de tirage | modeles quantitatifs en phase 3 |
| `generations.max` | 100000 | generations | a 20 generations par seconde, cela fait deja 83 minutes | sauvegarde et reprise |
| `mutation.rate.max` | 0.1 | par allele et generation | au-dela, la mutation detruit l'information plus vite que la selection ne la construit | borne du curseur |
| `selection.width.min` | 0.05 | unites de phenotype | en dessous, la fitness est nulle partout et la population s'eteint en une generation | avertissement, pas blocage |
| `migration.rate.max` | 0.5 | par generation | au-dela, les sous-populations sont panmictiques : plus de structure a observer | borne du curseur |
| `chart.points.max` | 1200 | points par serie | un point par pixel utile : au-dela, la courbe devient une tache | decimation deterministe (premier, dernier, pas regulier) |
| `config.bytes` | 65536 | octets | une configuration tient en moins de 1 Ko | refus avant analyse |
| `effect.size.max` | 1 | unites de phenotype | au-dela, l'optimum et la largeur de selection perdent leur sens lisible | borne de saisie |

Trois strategies accompagnent ces plafonds :

1. **Budget par image.** La metapopulation est plafonnee a 8000 individus : la generation
   tient dans 16 ms, donc l'animation reste honnete au lieu de sauter des images en
   silence. Au-dela, l'interface proposera « pas a pas » plutot que « temps reel ».
2. **Extinction declaree.** Une population dont aucun individu n'est viable s'eteint, et
   l'interface l'annonce. Ce n'est pas une erreur : c'est un resultat.
3. **Presets qui isolent un mecanisme.** Plutot que de pousser les bornes pour rendre un
   scenario spectaculaire, on propose quatre scenarios qui montrent chacun un mecanisme.

---

## 5. Securite

Le produit n'a ni serveur, ni compte, ni base : la surface d'attaque est donc petite, et
c'est un choix d'architecture, pas une consequence.

| Risque | Mesure | Ou |
| --- | --- | --- |
| Fichier de configuration hostile (champ inconnu, type inattendu) | liste blanche de champs, lecture nommee, puis validation | `config-io.ts` |
| Fichier enorme (memoire) | plafond de 64 Ko verifie avant `JSON.parse` | `config-io.ts` |
| Configuration absurde (10^9 generations, 10^6 individus) | bornes du registre, refus argumentes | `validate.ts` |
| Injection de code | aucun `eval`, aucune fonction envoyee dans un fichier ; les mecanismes sont un registre ferme | tout le moteur |
| Fuite de donnees personnelles | aucune telemetrie, aucun envoi reseau, aucun identifiant ; le stockage local est opt-in (voir 7) | tout le produit |
| Deni de service par boucle | rejet borne a 20 essais, arret a l'extinction, duree plafonnee | `simulation.ts` |

Ce qui n'est **pas** couvert, et qui doit le rester dans l'action-plan : l'analyse d'un
fichier fourni par un tiers reste une entree non fiable ; la CSP et les en-tetes de securite
sont a poser avec la coquille web (tache `S-01`).

---

## 6. Accessibilite

Le simulateur est un graphique anime : c'est exactement le cas ou l'accessibilite se perd.
Quatre regles, applicables des la phase 2 :

1. **La donnee existe sans le dessin.** Chaque execution produit une table et un CSV ; la
   vue « donnees » est le chemin sans canvas, et elle porte les memes nombres.
2. **Aucune information uniquement par la couleur.** Courbes avec motifs de trait differents
   et etiquettes directes ; les groupes se distinguent aussi par la position ou la forme.
3. **Mouvement maitrise.** Aucune animation ne demarre seule ; `prefers-reduced-motion`
   remplace l'animation par un pas a pas, pas par une suppression de fonction.
4. **Clavier complet.** Chaque commande a un raccourci affiche (play/pause, pas a pas,
   reinitialiser, changer de vue), et un resume textuel annonce l'etat (« generation 400,
   phenotype moyen 3,28, Fst 0,41 ») via une zone `aria-live` polie.

Critere d'acceptation de la phase 2 : aucune commande sans nom accessible, et un parcours
complet au clavier depuis le chargement de page jusqu'a l'export du CSV.

---

## 7. Efficacite, cache, observabilite

### 7.1 Mesures

| Cas | Individus | Par generation |
| --- | --- | --- |
| Demonstration `selection` | 300 | 0,25 ms |
| Demonstration `clines` | 8 x 120 = 960 | 0,70 ms |
| Plafond d'une sous-population | 2000 | 3,7 ms |
| Plafond de metapopulation | 8000 | 10 a 14 ms |
| Hors plafond, pour memoire | 64000 | 104 ms |

### 7.2 Ce qui rend ces nombres possibles

- **Tirage pondere en O(log n)** : une somme cumulative et une recherche binaire, au lieu
  d'un parcours lineaire des poids a chaque tirage.
- **Un seul cache de fitness par execution** (`fitness-cache.ts`) : la fonction la plus
  appelee est memoisee, bornee a 4096 entrees, et se vide au lieu de grandir.
- **Aucune allocation par individu au-dela du genotype** : un `Uint8Array` par enfant.
- **Arret a l'extinction** : une simulation morte ne consomme plus rien.

### 7.3 Politique de stockage local

Le stockage local est **opt-in**, jamais par defaut, parce qu'un scenario peut contenir des
notes personnelles.

| Question | Regle |
| --- | --- |
| Quoi | la configuration seule, jamais les individus ni l'historique |
| Ou | `localStorage`, cle versionnee `souche:v1:config` |
| Combien | plafond de 64 Ko, verifie avant ecriture |
| Combien de temps | expiration a 30 jours, relue et appliquee a la lecture |
| Effacement | un bouton « oublier » efface la cle, et le dit |
| Donnees personnelles | interdites dans les notes ; l'interface le rappelle a la saisie |

### 7.4 Observabilite

Trois mesures, locales, exportables, jamais envoyees :

- **duree par generation** (moyenne et pic) ;
- **evenements** : extinctions, fixations completes, generations executees ;
- **empreinte deterministe** (`stateDigest`, FNV-1a) qui permet de comparer deux executions
  et de dire « meme resultat » sans comparer des millions d'octets.

Un rapport de bogue peut donc s'ecrire : configuration, graine, empreinte, durees. C'est ce
qui rend un bogue reproductible sans le fichier de l'utilisateur.

---

## 8. Concepts composables, executions et graphiques

**L'intention du produit** : simuler, separement ou ensemble, differents concepts
biologiques et mathematico-biologiques, du plus simple au plus complique, avec un rendu
visuel attractif.

### 8.1 Un concept est un operateur

Chaque mecanisme est une fonction `(etat) -> etat` dans `src/engine/concepts.ts` :

| Concept | Operateur | Equation |
| --- | --- | --- |
| `selection` | tirage pondere par la viabilite, par sous-population | `w(z) = exp(-(z-theta)^2/(2 omega^2))` |
| `drift` | tirage uniforme (goulet d'etranglement) | `Var(p') = p(1-p)/(2N)` |
| `mutation` | bascule allele par allele | `p' = p(1-mu) + (1-p)mu` |
| `migration` | remplacement d'une fraction par des individus venus d'ailleurs | `p' = (1-m)p + m p_barre` |
| `reproduction` | une generation Wright-Fisher panmictique | recombinaison libre + mutation |

Trois consequences tenues par des tests :

1. **Seul** : chaque concept est verifiable isolement (`selection` pousse le phenotype,
   `drift` fait deriver, `mutation` remonte l'heterozygosite, `migration` efface le Fst).
2. **Ensemble** : la composition est l'ordre d'application ; `["selection", "drift"]` donne
   un resultat different de chacun seul, et le tout reste deterministe.
3. **Par defaut** : sans liste de concepts, on retombe sur le pas complet, donc une seule
   implementation du Wright-Fisher complet a maintenir.

Une liste de concepts inconnus est refusee en nommant ceux qui existent : un fichier de
scenario ne peut pas pretendre appliquer un mecanisme que le moteur n'a pas.

### 8.2 Une execution produit des graphiques, pas des pixels

`src/engine/charts.ts` produit des **descriptions** de graphiques (`ChartSpec`) :
titre, axes, series nommees avec leur couleur et leurs points, et une note qui dit ce que
le graphique ne dit pas. Cinq graphiques sont derives d'une histoire (phenotype moyen,
variance, heterozygosite attendue et observee, Fst, frequences alleliques) et un sixieme
de l'etat final (distribution des phenotypes). Le Fst n'apparait qu'a partir de deux
sous-populations, et les frequences alleliques au-dela de 8 locus, parce qu'une courbe
qui se confond avec les autres ne montre rien.

Decouper ainsi permet trois sorties avec un seul calcul : canvas dans l'interface, SVG dans
un rapport, CSV pour un tableur. Une serie est decimee a `chart.points.max` points par un
pas regulier (premier, dernier, pas constant) : ni une moyenne glissante ni un tirage
aleatoire, qui changeraient la courbe ou la rendraient irreproductible.

### 8.3 Troisieme module : nourriture, energie, capacite de charge

`src/engine/forage.ts` simule ce que le corpus d'inspiration met en scene : des creatures
qui doivent trouver de la nourriture chaque jour, avec des traits qui coutent.

```
cout(speed, size)  = moveCost * speed^2 * size
trouve(sense, F)   = F / (F + halfSaturation)      rendements decroissants
mort si trouve = 0 ; energie = initialEnergy + trouve*foodEnergy - cout
reproduction si trouve >= 2 et energie > 0
```

La **capacite de charge n'est pas un parametre** : elle emerge de `foodPerDay`. Deux
versions ont echoue avant celle-ci, et la mesure dit pourquoi : une energie qui s'accumule
sans plafond a produit 1977 creatures pour 40 nourritures par jour, et un plafond
proportionnel a la taille en a produit 1845, parce qu'une reserve survit encore soixante
jours sans manger. Le modele retenu est celui du corpus : **une creature qui ne trouve rien
ce jour-la meurt**. L'energie est donc un budget quotidien.

Les traits sont **quantitatifs** (trois nombres herites avec mutation gaussienne), pas
locus par locus : ce module ne fait pas de genetique des populations, et il le declare. Les
deux modules repondent a deux questions differentes.

Sorties : population/naissances/morts, traits moyens, et **nuage de points dans l'espace des
traits** (`ChartKind: "scatter"`), parce qu'une moyenne cache une population qui se scinde.

### 8.4 Pile de l'interface : la decision (P2-01)

**Vite + React 19 + TypeScript + Tailwind 4, dans le navigateur. Tauri plus tard, et
seulement si un besoin mesure apparait.**

Trois raisons, dans cet ordre :

1. **Le produit doit s'ouvrir en un lien.** Un simulateur qu'on installe avant de voir une
   courbe perd la moitie de son public, et un projet Tauri des l'ouverture double la
   surface (deux cibles, deux signatures, deux mises a jour) avant la premiere image.
2. **Le moteur ne connait pas l'interface.** Aucun fichier de `src/engine/` n'importe React :
   c'est ce qui permettra la version desktop plus tard sans reecrire la simulation.
3. **La famille est deja en Vite + Tailwind** (dice-forge, rempart) : une pile de plus
   serait une exception a maintenir, pas une liberte.

Ce que la decision engage : le calcul reste dans l'onglet du navigateur (donc **aucun
serveur**, donc aucune donnee envoyee), et le budget de 16 ms par image devient la
contrainte de reference.

### 8.5 Quatrieme module : jeux et strategies

`src/engine/game.ts` porte quatre concepts du corpus (`rps`, `greenbeard`, `senescence`,
`games`) dans **un seul module**, parce que ce ne sont pas quatre simulations : c'est une
simulation et quatre réglages (matrice de gains, marqueur facultatif, durée de vie
facultative). Quatre modules auraient produit quatre copies du même tirage au sort.

```
1. chaque individu joue `rounds` parties contre des partenaires tires au sort
2. valeur reproductrice = 1 + max(0, gain), ponderee par la survie a l'age
3. generation suivante tiree avec remise ; strategie et marqueur herites, avec mutation
```

**Ce que la mesure a appris sur pierre-papier-ciseaux** : le cycle n'est pas automatique.
Sur cinq graines et 400 générations, à **±1** la sélection balaie et un type se fixe ; à
**±0,02** la dérive fixe au hasard ; entre les deux (**±0,3**, le réglage retenu), le cycle
tient. La force des gains est donc un paramètre à mesurer, pas un détail de mise en scène,
et le scénario le dit dans son texte.

Le troisième graphique **change selon ce que le scénario mesure** : âge quand il y a
senescence, marqueurs quand il y a altruisme, gains par stratégie sinon. Un nuage de
marqueurs sur un scénario sans marqueur serait un décor, pas une donnée.

### 8.6 Saisons, matiere morte, et le cinquieme module

**Saisons et cadavres** sont des champs **facultatifs** de `ForageConfig` (`seasonAmplitude`,
`seasonPeriod`, `carrionYield`, `carrionDelay`, `carrionDecay`) : absents, ils valent zéro et
une configuration d'avant décrit exactement la même simulation. La ressource suit un
**cosinus** (une saison est prévisible ; un tirage aléatoire interdirait de dire « la
population suit la ressource avec un retard de N jours »), et un cadavre revient comme
nourriture après un délai, amputé de sa décomposition. Mesuré : un cadavre tombé au jour 0
avec un délai de 3 devient disponible au jour 4, et le test vérifie les deux côtés
(rien avant, quelque chose après).

**`lv.ts`** porte le modèle proie-prédateur (Lotka-Volterra avec plafond logistique). Ce qui a
changé le scénario, c'est la mesure : à taux constants, l'amplitude dépend de la capacité de
charge K. À `dt = 0,05`, K = 900 amortit (ratio 1,0), K = 2400 donne un cycle soutenu
(2,4), K = 3000 monte à 3,9, K = 5000 à 26 avec des proies qui frôlent l'extinction. C'est
le **paradoxe de l'enrichissement**. Le pas de temps compte aussi : à `dt = 0,1` les mêmes
paramètres s'amortissent (diffusion numérique), à `dt = 0,02` le cycle est plus franc. Le
scénario retient K = 3000 et `dt = 0,05`, et deux tests bornent les deux régimes.

### 8.7 Optimum mobile et espace explicite

Deux champs **facultatifs** de `SoucheConfig`, qui laissent intacte toute configuration
écrite avant :

- `optimumDrift`, `optimumAmplitude`, `optimumPeriod` : l'optimum du milieu se déplace
  (linéairement, ou en oscillation). Il est calculé par une **fonction pure**
  (`optimumAt(config, deme, generation)`) plutôt que stocké : une valeur mutable rendrait le
  résultat dépendant du nombre de lectures, et rendrait impossible de tracer la cible.
- `space: { columns, falloff, barrierColumn }` : les sous-populations sont posées sur une
  grille, la migration décroît avec la distance (`exp(-distance/falloff)`), et une colonne
  barrière **annule** le poids des cibles de l'autre côté — une barrière ne rend pas la
  migration improbable, elle la rend impossible.

Le graphique `clines` (une courbe par sous-population) rend l'espace visible : sans lui, un
effet de distance resterait invisible dans une moyenne.

**Ce que la mesure a établi** : à graine et durée égales, une barrière augmente le Fst final
(test dédié) ; depuis un coin de grille, le voisin est plus probable que l'opposé ; sans
`space`, le tirage reste uniforme entre les autres sous-populations (comportement
d'origine, testé).

**Défaut corrigé en chemin** : `createSimulation` ne validait pas la configuration — seule
la lecture d'un fichier le faisait. Une configuration construite dans le code partait donc
sans contrôle. Un seul point d'entrée, un seul contrôle ; `generations: 0` reste accepté (0
= état initial, sans pas), parce que l'interface interactive en dépend.

### 8.8 Spéciation : la décision, et ce que la mesure a corrigé

`docs/technical/speciation-decision.md` porte la décision : **incompatibilité de
Dobzhansky-Muller** comme règle d'épistasie facultative (`epistasis: [{ a, b, penalty }]`),
avec une pénalité **par copie dérivée** — un hybride F1 est hétérozygote, la pénalité
entière dès le premier allèle aurait fait de tout hybride un mort.

`src/engine/isolation.ts` mesure l'isolement en formant de vrais hybrides par recombinaison.
La mesure a corrigé le dispositif : **sans aucune épistasie**, l'indice *total* vaut déjà
0,98 à la génération 40, parce qu'un hybride est mal adapté localement. Un indice unique
aurait attribué à la génétique ce qui revient à l'écologie. Le rapport expose donc
`totalIndex` et `intrinsicIndex` ; l'intrinsèque est nul sans règle (0,000) et vaut 0,06 à
0,11 avec elle, où il plafonne (hétérozygotie et pénalité par copie).

### 8.9 Liaison génétique

`linkage: { chromosomes, recombinationRate }` (facultatif) fait passer la recombinaison du
tirage **locus par locus** à une transmission **en blocs** : un haplotype de départ chez
chaque parent, puis un crossover à chaque frontière entre locus voisins avec la probabilité
donnée. Sans le champ, le comportement est celui d'avant, à l'identique.

Le déséquilibre de liaison est mesuré dans `stats.ts` par **corrélation de dosage** (0, 1 ou
2 copies), et non par un r² haplotypique : les génotypes sont non phasés, et une inférence de
phase demanderait un modèle de plus. Deux locus de chromosomes différents sont exclus du
calcul — leur corrélation nulle mélangerait « pas de liaison » et « distance grande ».

**Ce que la mesure a établi, et ce qu'elle a corrigé.** Sur 400 individus, 6 locus, 200
générations, carte serrée (0,005) contre recombinaison libre, même graine : LD à distance 1
= **0,210** contre **0,030**. Le signal est net. En revanche la **décroissance n'est pas
monotone** (0,210 / 0,153 / 0,078 / 0,217 / 0,026 : le quatrième point remonte) : sous dérive
seule, la courbe est bruitée. Le test vérifie donc l'écart entre les deux régimes, pas une
monotonie qui n'existe pas, et le graphique le dit dans sa note.

### 8.10 Pedigree et selection de parente

Dans `game.ts`, un individu peut porter `mother` et `father` ; `relatedness` en tire une
parente **mesurée** (0,5 germains, 0,25 demi-germains, 0 sinon) et non supposée. L'aide est
alors conditionnée par la **règle de Hamilton** (`r × B > C`) et par une `helpingStrategy` :
un égoïste n'aide jamais, sinon la sélection de parenté ne serait pas mesurable.

**Ce que la mesure a établi, et qui a corrigé le scénario.** Dans une population brassée, la
parenté moyenne entre deux partenaires tirés au sort est de **0,0016**, et **0,62 %** des
paires sont apparentées (l'ordre de grandeur attendu pour 2 enfants par famille dans 300
individus : 0,67 %). Conséquence mesurée : la fréquence des altruistes fluctue **sans
direction** (0,10 / 0,68 / 0,68 selon la graine, contre 0,52 → 0,37 sans parenté). Hamilton
seul ne suffit donc pas : la sélection de parenté exige de la **structure**, ce qui est
exactement la raison d'être du greenbeard (aider le signe) et de la barrière (P4-05).

La description du scénario dit ce résultat au lieu de promettre que l'altruisme se répand.

### 8.11 Cerveau minimal (composant, pas encore branché)

`src/engine/brain.ts` : réseau à **une couche cachée** (`tanh`), poids dans un `Float32Array`,
mutation gaussienne, et **héritage par neurone** — chaque bloc de poids vient d'un seul
parent. Le mélange poids par poids détruirait la fonction à chaque génération, ce qui rendrait
la sélection incapable de conserver quoi que ce soit.

Le cerveau est **séparé du monde** : il transforme des entrées en sorties, et le monde décide
ce que ces nombres signifient. Ce composant est testé sans monde (forme, propagation,
décision, mutation, croisement, refus d'un nombre d'entrées incorrect), plus une
démonstration d'évolvabilité : deux actions, une seule récompensée, sélection sur 40
générations → **plus de 80 %** des cerveaux choisissent la bonne action.

Il n'est **pas encore branché** au module de jeux : brancher demande de définir les entrées
(ce que la créature perçoit) et les sorties (ce qu'elle fait), ce qui est une décision de
modèle, pas un raccordement. La tâche reste donc ouverte, avec ce composant comme base.

### 8.12 Le cerveau est branché (P4-17 clos)

La décision est écrite dans `docs/technical/brain-decision.md` : le cerveau est branché dans
**`forage`** (un monde avec ressource, coût et énergie), avec **trois entrées** (réserve
d'énergie relative, richesse du milieu, taille relative) et **trois sorties** (effort 0,5 /
1,0 / 1,6). L'effort multiplie **la recherche et le coût** : s'il ne multipliait que le coût,
la sélection pousserait toujours vers le minimum et le cerveau n'aurait rien à décider.

**Ce que la mesure a montré** (250 jours, 120 créatures, 4 unités cachées) : l'effort moyen
monte de ~1,05 à **1,40 – 1,59** dans les quatre environnements testés (riche, base, rare,
coût élevé). Deux corrections à la prédiction : l'effort monte **même quand la ressource est
rare** (ne rien trouver tue : l'effort est une assurance), et l'optimum est **presque le même
partout** dans la plage de coûts permise. Un coût capable de faire baisser l'effort
demanderait une plage de paramètres que le module n'accepte pas encore : c'est déclaré comme
limite, pas contourné.

### 8.13 Pathogène qui évolue (P4-10)

Décision dans `docs/technical/pathogen-decision.md` : **virulence qui évolue** avec le
compromis d'Anderson-May (`beta(μ) = betaMax · μ / (μ + k)`), une souche par infection,
mortalité ajoutée à la guérison, mutation à chaque transmission. Écartés avec leur raison :
l'échappement immunitaire (matrice d'immunité, autre modèle) et l'hôte qui évolue (c'est de la
génétique d'hôte, donc `simulation`).

**Mesuré** (4000 hôtes) : partant de 0,05, la virulence moyenne monte à **0,102** en 66 jours ;
partant de 0,30, elle **ne baisse pas** parce que l'épidémie s'éteint en 34 jours — c'est une
**contrainte épidémiologique**, pas un optimum. Une saturation plus forte (`k` 0,05) abaisse
l'équilibre à 0,075. La note du graphique dit cette asymétrie.

### 8.14 Dominance (P4-02)

`dominance` (facultatif) ajoute une **déviation par locus hétérozygote** :

```
valeur = Σ (copies x a + d x (heterozygote ? 1 : 0))
```

C'est la paramétrisation classique de la génétique quantitative. Elle garde le génome en
0/1 — donc les fichiers de configuration et les tests antérieurs — et `d = 0` est
**strictement** identique au modèle additif précédent, ce qu'un test vérifie.

| d | Effet |
| --- | --- |
| 0 | additif pur (comportement d'avant) |
| d = a | dominance complète de l'allèle 1 |
| d < 0 | allèle 1 récessif |
| d > a | surdominance |

**Ce que la mesure a montré** (4 locus, 300 individus, sélection vers l'optimum 4, 120
générations) : la dominance agit sur la **fréquence** de l'allèle autant que sur le
phénotype, et l'effet n'est **pas monotone**. Mesuré sur deux graines à 200 générations :
`d = 0` → 0,994 ; `d = 0,5` → 0,954 ; `d = 0,75` → 0,960–0,969 ; `d = 1` → 0,986–0,988 ;
`d = -0,75` → 0,995–0,999 ; `d = -1` → 0,996–0,997. Autrement dit, une dominance modérée
retarde la fixation, une dominance complète ou une récessivité ne la retarde pas dans ce
dispositif, parce que la sélection porte sur le **phénotype** et que les hétérozygotes
atteignent déjà l'optimum.

Le test vérifie donc le cas mesuré (dominance modérée contre additif), pas une loi générale
qui n'existe pas.

### 8.15 Vérification théorique : Fst en îlot (V-01)

`docs/technical/verification-fst.md` porte la mesure. Résumé : sur 10 sous-populations
neutres, doubler `Ne` divise le Fst par **1,67** (théorie : 1,67) et quintupler `m` le divise
par **3,3** (théorie : 3,67). La **forme** est donc vérifiée ; le **niveau absolu** sort
systématiquement **25 % plus bas** (rapport 0,74 à 0,84 sur quatre configurations), ce qui
s'explique par l'estimateur (hétérozygoties attendues) et par le nombre fini de
sous-populations. Le test vérifie les rapports, et la bande du niveau absolu sert à attraper
un changement d'estimateur — pas à prétendre à une précision qui n'existe pas.

### 8.16 Vérification théorique : mutation-sélection (V-02)

`docs/technical/verification-mutation-selection.md` porte la mesure. Résumé : les **formes**
sont vérifiées — diviser par 1/s : passer de s = 0,177 à 0,542 divise q par **2,74** (théorie
3,05) ; multiplier μ par 4 multiplie q par **4,02** (théorie 4). Le **niveau absolu** est 20 à
30 % plus bas que `μ/s` aux taux élevés, et un peu plus haut au taux le plus faible, parce que
le modèle mute **dans les deux sens** alors que la prédiction suppose une mutation
unidirectionnelle. Le test vérifie une bande et deux formes, jamais une égalité : le modèle
n'est pas l'hypothèse.

### 8.17 Créatures dessinées, et la couleur n'est jamais seule (P7-04, P7-05)

`src/app/charts/blobs.ts` (pur, testé) place les créatures en **anneaux concentriques** — une
grille laisserait des trous quand la population varie et ferait « sauter » les créatures d'une
case à l'autre — et leur donne **trois canaux** :

| Canal | Ce qu'il code |
| --- | --- |
| taille du disque | le trait `size` |
| motif (plein, points, rayures) | la perception |
| remplissage partiel du disque | l'énergie |

La teinte vient en **quatrième**, jamais seule : le dessin se lit en niveaux de gris, et un
test vérifie que les trois canaux varient effectivement (pas seulement la couleur).

`BlobCanvas` ne fait que tracer : positions, rayons, motifs et remplissages sont calculés par
la fonction pure. Le nom accessible et la légende sont en HTML — un canvas est muet pour un
lecteur d'écran.

### 8.18 Contagion dans l'espace (P4-09)

`space: { neighbourhood }` (facultatif) place les hôtes sur une **grille carrée** et borne les
rencontres au voisinage : chaque infecté tire ses contacts parmi ses voisins, pas parmi toute
la population. Sans le champ, le mélange reste global — le comportement d'avant.

Pourquoi une grille régulière et pas des positions continues : le module ne modélise pas de
déplacement, une position continue n'ajouterait qu'un tirage de plus, alors que la grille
produit ce qu'on veut mesurer (une onde de proche en proche) et rend la distance lisible en
cases.

**Mesuré** (1600 hôtes, 1 infecté au départ, 6 contacts/jour, transmission 0,25) :

| Régime | Pic d'infectés | Jour du pic | Durée |
| --- | --- | --- | --- |
| mélange global | **1206** | **10** | 84 j |
| voisinage 3 | 664 | 27 | 118 j |
| voisinage 1 | **368** | **55** | 129 j |

La structure spatiale **aplatit** la courbe et la retarde : c'est le résultat classique, et il
est visible à l'œil dans la carte (`views/EpidemicMap.tsx`), qui utilise **la même grille** que
le modèle — sinon la carte montrerait une onde qui ne correspond à aucune transmission.

Défaut corrigé en chemin : le premier test mesurait la distance **moyenne** des infectés au
foyer, et elle **diminue** quand l'onde remplit l'espace (48 puis 35) — les cas anciens
guérissent, il ne reste que le front. Le bon indicateur est la distance **maximale**, qui ne
peut que croître ; c'est ce que le test vérifie maintenant, et la raison est écrite dedans.

### 8.19 Vérification théorique : Wright-Fisher contre Moran (V-03)

`moran.ts` ajoute le processus de Moran (un mort, un né par événement, N événements par
génération, sans recombinaison) et `docs/technical/verification-moran.md` porte la mesure :
**Var(Δp) Moran / Var(Δp) Wright-Fisher = 2,09** sur 150 réplicats, contre 2 attendu — donc
`Ne(Moran) = N/2` est mesuré, pas récité. Le module est pédagogique : le moteur principal reste
Wright-Fisher.

**Défaut trouvé par le test** : le premier jet du pas Moran avançait la génération sans écrire
de statistique, donc la fréquence relue restait celle du départ et la variance valait **0** — le
rapport 2 ne pouvait pas apparaître. C'est le type de défaut qu'un test de forme attrape et
qu'une relecture laisse passer.

### 8.20 Mouvement doux : mesuré avant d'être ajouté (P7-01)

La direction « cute » demandait du mouvement. Avant de l'ajouter, la règle était de **mesurer**
son coût, parce qu'une animation par créature peut coûter une image par créature.

**Mesure** (72 créatures à l'écran, 1280 px, 180 images) : intervalle médian **16,70 ms**, p95
**16,70 ms** — c'est-à-dire **60 images par seconde sans image perdue** (< 5 % au-delà d'une
période). Le budget d'une image est tenu ; l'animation est donc ajoutée, avec trois limites :

1. **amplitude sous le seuil de distraction** : 1,5 px et ± 4 % de rayon, une respiration, pas un
   saut (au-delà de 2 px sur un disque de 18, la créature « saute » et la lecture devient
   pénible) ;
2. **une seule boucle** `requestAnimationFrame` pour toutes les créatures, jamais une par
   créature ;
3. **coupée** si `prefers-reduced-motion: reduce` — vérifié par un test navigateur dédié, parce
   qu'une animation qui ignore ce réglage est un défaut d'accessibilité, pas un détail de goût.

Le mouvement et les yeux sont des **fonctions pures** (`charts/motion.ts`, 5 tests) : oscillation
bornée, retour au point de départ après une période, yeux symétriques et contenus dans le disque.

### 8.21 Le taux de substitution neutre ne s'applique pas à ce modèle (R-04)

`docs/technical/verification-substitutions.md` porte la mesure et sa conclusion. Résumé : le
résultat classique `k = μ` suppose des mutations **irréversibles** (ou des sites infinis), où une
fixation est **absorbante**. Le modèle du moteur est à **deux allèles réversibles** : un locus
fixé reçoit une mutation de retour, retombe en polymorphisme, puis se re-fixe.

Mesuré : à `2Nμ = 0,2`, **637** événements de fixation là où la théorie en attendrait 32 ; à
`2Nμ = 0,8`, **1** au lieu de 48. Les deux chiffres encadrent `2Nμ ≈ 1` et disent la même chose :
ces « fixations » ne sont pas des substitutions.

Ce n'est **pas un défaut du moteur**, c'est une propriété du modèle. Ce qu'il faudrait : un modèle
à **sites infinis** (chaque mutation crée un allèle nouveau), donc un changement de représentation
du génome. Ce n'est pas fait, et c'est déclaré.

Un test protège la conclusion : il vérifie qu'un locus fixé **redevient polymorphe** sous
mutation. Si les sites infinis arrivaient un jour, ce test deviendrait faux — comportement voulu.

### 8.22 Revue de littérature sur la spéciation (R-05)

`docs/technical/speciation-literature.md` replace la décision P4-06 dans la littérature : cadre
Dobzhansky-Muller (Dobzhansky 1937, Muller 1942, revue Presgraves 2010, DOI 10.1038/nrg2718),
spéciation écologique (Schluter & Conte 2009), accumulation d'incompatibilités (Orr & Turelli
2001), et la combinaison des deux (Dettman et al. 2007). Trois limites sont énoncées : la part
relative des deux isolements n'est pas établie, la **stérilité hybride** n'est pas modélisée, et
le **renforcement** non plus.

### 8.24 Lien partageable et comparaison à un témoin (P3-01, P3-03)

**Lien partageable** (`lib/share.ts`, pur et testé) : la configuration est encodée en base64url
dans le **fragment** d'URL (`#c=…`), jamais dans la requête — un fragment n'est pas transmis au
serveur, donc un scénario partagé ne sort pas du navigateur. Un lien abîmé est **refusé** avec sa
raison (la configuration est exécutée, donc validée comme un fichier), jamais appliqué à moitié.

**Comparaison à un témoin** (`lib/compare.ts`, pur et testé) : même graine, même durée, **un
mécanisme retiré** (sélection, mutation ou migration). L'écart entre les deux courbes est l'effet
du mécanisme, pas un effet du hasard. Quand le mécanisme retiré n'était pas actif, l'écart est
exactement nul — un test le vérifie, et c'est ce qui distingue une comparaison d'une décoration.

**Deux défauts corrigés par les tests** :

1. le graphique de comparaison, placé **avant** les courbes principales, devenait la première
   toile du panneau : deux tests existants (carte du monde, version anglaise) ont échoué, parce
   qu'ils ciblaient « la première figure ». Le graphique est passé **après** la grille (meilleur
   ordre de lecture), et les tests ciblent désormais des noms accessibles, pas des positions ;
2. une navigation par **fragment seul ne recharge pas la page** : le test du lien partagé passait
   à côté du vrai comportement (l'état React survivait). Il force maintenant un rechargement.

## 9. Direction visuelle : attractif, et « cute » sans devenir un jeu

Le rendu doit donner envie de regarder. Trois regles pour que « cute » ne contredise ni la
science ni les valeurs du studio :

1. **Attachant, pas recompense.** Les creatures sont des formes rondes, une palette douce,
   des yeux. Aucun score, aucun niveau, aucun bouton « ameliorer », aucun classement : le
   produit ne fait pas elever un animal de compagnie, il montre des populations.
2. **La couleur dit le phenotype, pas la qualite.** La couleur vient d'une palette discrete
   indexee sur le phenotype (et non d'un degrade vert-rouge, qui se lit comme bon-mauvais).
   Deux groupes visuellement distincts restent distinguables en niveaux de gris.
3. **Le mouvement explique, il ne capte pas.** Respiration lente, transitions douces, aucun
   clignotement ; sous `prefers-reduced-motion`, l'animation est remplacee par un pas a pas,
   pas supprimee.

Regles de lisibilite qui s'appliquent en meme temps : contraste WCAG AA (4,5:1) pour tout
texte, aucune information portee par la seule couleur, et une vue « donnees » qui porte les
memes nombres que le dessin. Un controle de contraste automatise est prevu (tache `P7-01`).

## 10. Demonstration dans nebula-forge-web

La vitrine NFW aura un onglet de demonstration. Deux options etaient possibles :

| Option | Cout | Risque |
| --- | --- | --- |
| Paquet partage entre depots | un `pnpm add` croise | deux depots qui doivent deployer ensemble ; contraire a la regle NF « copier, jamais dependre » |
| **Copie du noyau avec garde de derive** | une copie a resynchroniser | derive silencieuse, **traitee par un garde** |

Choix : la copie, avec un garde. C'est le motif deja utilise pour le moteur de narration
(`nebula-forge-web/lib/audio/` copie dans deux autres hotes, verifie par
`scripts/check-narration-core-sync.mjs`). Ici : `souche/src/engine/` est la source
canonique, `nebula-forge-web/lib/souche/` en est la copie, et un script echoue si les deux
divergent.

La demonstration ne montre que ce qui tient en un ecran et en 16 ms : un mecanisme par
onglet, les quatre presets, une courbe et un resume textuel. Elle n'expose ni editeur de
genome, ni import de fichier (surface d'attaque inutile pour une demonstration).

---

## 11. Ce que ce document ne resout pas

- **La speciation complete** : le moteur montre une separation de phenotypes et une montee
  du Fst, pas un isolement reproducteur (module `speciation`).
- **La performance au-dela de 8000 individus** : une structure spatiale ou un calcul
  vectoriel serait necessaire. Ce n'est pas un objectif : une simulation de 100 000
  individus ne se regarde pas.
- **Le rendu 3D** : la vue prevue est 2D (courbes, carte de demes, distribution du
  phenotype). Un rendu 3D serait un cout de comprehension sans gain.
- **La validation scientifique par un tiers** : les tests verifient la coherence interne et
  des consequences analytiques connues, pas l'adequation a une population reelle.
