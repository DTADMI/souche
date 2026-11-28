# Dépôt Forgejo et runner d'intégration continue

## Ce qui existe maintenant (P0-05, P0-06)

| Élément | Valeur |
| --- | --- |
| Dépôt | `nebula-forge/souche` (privé, branche par défaut `main`) |
| Remote local | `forgejo:nebula-forge/souche.git` (SSH, clé `popos-build`, utilisateur `nfadmin`) |
| Runner | `popos-runner`, binaire `forgejo-runner` v13.2.2, `~/.local/bin/forgejo-runner` |
| Service | `forgejo-runner.service` (systemd **utilisateur**), `Restart=always` |
| Bornes | `capacity: 1`, `MemoryMax=4G`, `MemoryHigh=3G`, `CPUQuota=400%` |
| Libellé | `docker` → image `node:22-bookworm` (tirée localement) |
| Jeton d'enregistrement | `GET /api/v1/admin/runners/registration-token` (Forgejo 9.0.3) |

## Comment le dépôt a été créé, sans interface web

Le jeton est lu dans `~/.config/nf/forgejo.env` (`FORGEJO_URL`, `FORGEJO_TOKEN`) et n'est jamais
écrit dans un fichier du dépôt.

```bash
curl -X POST -H "Authorization: token $FORGEJO_TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"souche","private":true,"default_branch":"main","auto_init":false}' \
  "$FORGEJO_URL/api/v1/orgs/nebula-forge/repos"          # -> 201, ssh_url renvoyee

git remote add forgejo forgejo:nebula-forge/souche.git
scripts/nf-authorize-push.sh -m "P0-05 : publication initiale"
git push -u forgejo main
```

Le push exige une **autorisation explicite** (`nf-authorize-push.sh`) : la règle NF-GIT-004 n'a
pas été contournée, elle a été appliquée.

## Comment le runner a été installé

```bash
# 1. binaire (vérifié, 22 Mo)
curl -sSLo /tmp/forgejo-runner \
  https://code.forgejo.org/forgejo/runner/releases/download/v13.2.2/forgejo-runner-13.2.2-linux-amd64
install -m 0755 /tmp/forgejo-runner ~/.local/bin/forgejo-runner

# 2. enregistrement (jeton d'administration, une fois)
TOKEN=$(curl -s -H "Authorization: token $FORGEJO_TOKEN" \
  "$FORGEJO_URL/api/v1/admin/runners/registration-token" | python3 -c 'import json,sys;print(json.load(sys.stdin)["token"])')
forgejo-runner register --no-interactive --instance "$FORGEJO_URL" --token "$TOKEN" \
  --name popos-runner --labels "docker:docker://node:22-bookworm"

# 3. service borne
systemctl --user enable --now forgejo-runner.service
```

**Pourquoi les bornes** : un runner qui prend toute la station viole NF-RES-001 (le fan-out d'un
travail lourd est borné) et NF-RES-005 (une fuite ou une dérive mémoire doit être plafonnée par
le noyau, pas surveillée). `capacity: 1` est la borne du runner lui-même ; `MemoryMax` et
`CPUQuota` sont la borne du noyau. Les deux, parce que la première est une convention et la
seconde une garantie.

## Journal des runs (preuve que ça tourne)

| Run | Durée | Statut | Ce qu'il prouve |
| --- | --- | --- | --- |
| 1 | pris puis démon arrêté | `cancelled` | ne jamais tester avec un démon lancé à la main |
| 2 | 17 s | `failure` | première exécution réelle : la garde de performance échouait à tort (mesure de conteneur) |
| 3 | 63 s | `success` | **faux** : `container:` faisait ignorer les étapes |
| 4 | 68 s | `success` | workflow corrigé, durée crédible mais non prouvée |
| 5 | 62 s | `failure` | **expérience contrôlée** : une étape qui échoue → les étapes tournent |
| 6 | 62 s | `success` | étape restaurée, tout est vert |

## Un incident, et ce qu'il apprend

Le premier run (n° 1) a été **pris** par un démon lancé à la main, puis ce démon a été arrêté : le
run est resté `running` côté serveur, assigné à un runner qui n'existe plus. Le démon relancé ne
le reprend pas, et Forgejo 9.0.3 **n'expose pas** d'endpoint d'annulation
(`/actions/runs/{id}/cancel` → 404).

Trois leçons :

1. **Ne jamais lancer un runner « à la main » pour un test** : un démon de service d'abord, un
   test ensuite. Le premier run perdu l'a été pour cette raison.
2. **Un run orphelin ne bloque pas la file** : les nouveaux push sont attribués au runner
   suivant. Il faut donc vérifier les nouveaux runs, pas l'ancien.
3. La trace reste : le run 1 est visible dans l'interface comme bloqué, et il faut le supprimer
   par l'interface web (action humaine, faute d'API).

## Vérifications

```bash
systemctl --user status forgejo-runner.service        # actif, borné
journalctl --user -u forgejo-runner.service -n 20    # « declared successfully »
curl -s -H "Authorization: token $FORGEJO_TOKEN" \
  "$FORGEJO_URL/api/v1/repos/nebula-forge/souche/actions/tasks?limit=5"
```
