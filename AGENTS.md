# Souche : regles du projet

> Version courte. La constitution du portefeuille est `/data/git/nebula-forge/AGENTS.md` et
> s'applique integralement ; ce fichier n'ajoute que ce qui est propre a ce depot.

## 1. Responsabilite

Faire evoluer des populations **fictives** sous des mecanismes **explicites**, et montrer
les consequences. Un resultat doit toujours pouvoir etre attribue a un mecanisme nomme.

## 2. Regles de code

- `src/engine/` est **pur** : aucun import de React, du DOM, du stockage ou du reseau. Le
  moteur doit tourner en test, en ligne de commande et dans un onglet.
- **Determinisme obligatoire** : meme configuration et meme graine donnent la meme histoire.
  Une fonction qui fait avancer une simulation renvoie un NOUVEL etat.
- **Toute borne vit dans `src/engine/limits.ts`**, avec sa raison mesuree. Un test compare le
  registre a `docs/technical/architecture.md` : changer une borne sans le document casse la CI.
- Pas de dependance ajoutee sans justification ecrite (le moteur n'en a aucune).
- Aucun `eval`, aucun code charge depuis un fichier : les mecanismes sont un registre ferme.

## 3. Regles de preuve

- Un test fait foi, pas une relecture. `pnpm check` (typecheck + tests) avant tout commit.
- Une valeur chiffree dans un document vient d'une mesure, et la mesure est reproductible.
- Un mecanisme non implemente se declare dans la documentation, il ne se suggere pas.

## 4. Regles de produit

- Aucune population humaine reelle, aucun trait associe a un groupe humain.
- Jamais « meilleur » : le vocabulaire est « succes reproducteur relatif dans un milieu ».
- Aucun classement d'individus.
- Aucune telemetrie. Stockage local opt-in seulement, avec expiration et bouton « oublier ».
- i18n FR/EN des la premiere surface d'interface : aucune chaine en dur.
- Mobile d'abord, valide a 320 px ; une seule zone de defilement par ecran.
- `prefers-reduced-motion` remplace l'animation par un pas a pas, il ne supprime pas la fonction.

## 5. Git

- Commit par chemin explicite (`/data/git/nebula-forge/scripts/nf-commit.sh`), jamais `git add -A`.
- Aucun push sans autorisation explicite (NF-GIT-004).
- Le depot de reference est Forgejo ; GitHub n'est pas une forge de travail.
