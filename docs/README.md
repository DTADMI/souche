# Documentation Souche

| Document | Contenu | Public |
| --- | --- | --- |
| `action-plan.md` | RAF : taches, raisons, artefacts, statuts | agents et humains |
| `technical/evolution-modeles.md` | theorie de l'evolution, equations, facon de les simuler, pieges numeriques mesures, sources | conception et pedagogie |
| `technical/architecture.md` | structure, concepts composables, graphiques, limites mesurees, securite, accessibilite, efficacite, cache, observabilite, direction visuelle | ingenierie |
| `technical/naming.md` | choix du nom, candidats ecartes et pourquoi | produit |
| `technical/inspiration-videos.md` | corpus de 38 videos, non consulte, methode de reprise | recherche |

## Conventions

- Un seul H1 par document, avec Owner et date de mise a jour.
- Dates ISO (`YYYY-MM-DD`), chemins en `chapeau`.
- Pas d'em-dash, pas d'URI `file://`, encodage UTF-8.
- Une grandeur chiffree vient d'une mesure, et la mesure est reproductible.
- Une recherche non aboutie s'inscrit dans `/data/git/nebula-forge/docs/technical/research-ledger.json`.

## Maintenance

- Ajouter, renommer ou retirer un document : mettre a jour ce tableau.
- Une limite chiffree change : mettre a jour `src/engine/limits.ts` **et** le tableau de
  `technical/architecture.md` (un test echoue sinon).
