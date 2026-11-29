# Souche

> Simulateur d'evolution : des populations fictives, des mecanismes explicites, des
> consequences observables.

**Souche fait evoluer des populations sous des mecanismes nommes (selection, derive,
mutation, migration, homogamie) et montre ce que chaque mecanisme produit.** Chaque
resultat est attribuable a un mecanisme : c'est la difference entre une simulation et une
animation.

## Etat

| Partie | Etat |
| --- | --- |
| Moteur (`src/engine`) | v0.1, 276 tests, deterministe ; cinq modules scientifiques, plus Le Semis (visuel) |
| Demonstration en ligne de commande (`src/cli`) | fonctionnelle |
| Interface web (`src/app`) | six vues : courbes, donnees, contagion, strategies, creatures, Le Semis |
| Onglet de demonstration dans nebula-forge-web | cinq mecanismes, dont Le Semis (ordre 258) |

Le plan complet, avec les taches ouvertes et leur raison, est dans
[`docs/action-plan.md`](docs/action-plan.md).

## Demarrer

```bash
pnpm install
pnpm demo            # scenario "derive" (temoin)
pnpm demo selection  # selection directionnelle
pnpm demo clines     # cline et migration
pnpm demo disruption # selection disruptive et homogamie
pnpm demo selection selection,drift   # concepts combines, dans cet ordre
pnpm test            # 47 tests
pnpm typecheck
```

`pnpm demo` ecrit un CSV dans `out/` et affiche le cout par generation ainsi qu'une
empreinte d'etat : deux executions de la meme configuration donnent la meme empreinte.

## Ce que le moteur fait, et ne fait pas

Fait : genotype diploide additif, selection de viabilite gaussienne, mutation ponctuelle,
derive par echantillonnage, migration en ilot, homogamie, statistiques (heterozygosite,
Fst, fixations), extinction locale, **concepts composables** (chaque mecanisme peut etre
lance seul ou combine aux autres, dans l'ordre choisi) **activables dans les reglages** (registre
ferme : un concept inconnu est refuse par le moteur, pas ignore par l'interface) et **graphiques** derives d'une
execution (phenotype, variance, heterozygosite, Fst, frequences alleliques, distribution).
Les vues animees (Creatures, Le Semis) peuvent etre **enregistrees en WebM** : le canvas est
capture dans le navigateur, sans audio et sans envoi.

Quatrieme module, independant : **jeux et strategies** (`src/engine/game.ts`) : matrice de
gains, avantage dependant de la frequence, marqueur visible, senescence.

Troisieme module, independant : **nourriture** (`src/engine/forage.ts`), avec energie,
couts de traits, capacite de charge emergente et nuage de l'espace des traits.

Deuxieme module, independant : **contagion** (SIR agent par agent, `src/engine/epidemic.ts`),
avec `R0`, courbes des compartiments et nouveaux cas par jour. Il partage le meme format de
graphiques, donc le meme rendu, sans melanger deux echelles de temps.

Ne fait pas (declare, et planifie) : dominance, epistasis, liaison genetique, structure
d'age, espace explicite, ecologie, structure familiale (donc pas encore de regle de
Hamilton), speciation demontree. Les raisons sont dans
[`docs/technical/evolution-modeles.md`](docs/technical/evolution-modeles.md).

## Documentation

| Document | Contenu |
| --- | --- |
| [`docs/technical/evolution-modeles.md`](docs/technical/evolution-modeles.md) | theorie, equations, comment les simuler, pieges numeriques, sources |
| [`docs/technical/architecture.md`](docs/technical/architecture.md) | structure, limites mesurees, securite, accessibilite, efficacite, cache, observabilite |
| [`docs/technical/naming.md`](docs/technical/naming.md) | choix du nom, candidats ecartes |
| [`docs/technical/inspiration-videos.md`](docs/technical/inspiration-videos.md) | corpus de 38 videos, 28 transcriptions (R-01 clos) |
| [`docs/action-plan.md`](docs/action-plan.md) | RAF : taches, raisons, artefacts |

## Valeurs

Pas de populations humaines reelles, pas de notion d'amelioration de l'espece, pas de
classement de personnes, aucune telemetrie, aucun stockage par defaut. Ces engagements sont
dans `docs/technical/evolution-modeles.md` (section 12) et dans `AGENTS.md`.
