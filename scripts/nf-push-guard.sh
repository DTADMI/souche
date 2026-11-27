#!/usr/bin/env bash
# ============================================================================
# nf-push-guard.sh - un push n'a lieu que sur autorisation EXPLICITE.
#
# POURQUOI CETTE GARDE EXISTE
# ---------------------------
# Un push declenche un build Vercel (et souvent une preview), donc de la depense
# en Build CPU. Dans une session de developpement a passes multiples, pousser a
# chaque passe payait des builds pour du travail encore en cours, et exposait un
# etat non valide sur les remotes. La consigne « ne pas push a chaque passe »
# etait en prose : elle s'oublie. Ce script est la garde mecanique.
#
# FONCTIONNEMENT
#   1. `scripts/nf-authorize-push.sh -m "<raison>"` ecrit un jeton horodate dans
#      `.git/nf-push-authorized` et journalise la raison.
#   2. Le hook `.githooks/pre-push` appelle ce garde.
#   3. Le garde accepte un jeton FRAIS (moins de NF_PUSH_AUTH_TTL secondes, 600
#      par defaut) puis le CONSOMME : une autorisation = un push.
#   4. NF_ALLOW_PUSH=1 force le passage (usage humain exceptionnel et trace).
#
# Usage :  nf-push-guard.sh [chemin-du-jeton] [ttl-secondes]
# Sortie : 0 = autorise, 1 = refuse.
# ============================================================================
set -uo pipefail

MARKER="${1:-.git/nf-push-authorized}"
TTL="${2:-${NF_PUSH_AUTH_TTL:-600}}"

if [ "${NF_ALLOW_PUSH:-0}" = "1" ]; then
  echo "  🔓 push autorise par NF_ALLOW_PUSH=1"
  exit 0
fi

if [ ! -f "$MARKER" ]; then
  echo ""
  echo "  🔴 push REFUSE - aucune autorisation explicite."
  echo "     Un push n'est pas une etape de developpement : il declenche un build"
  echo "     payant et publie un etat. Autorisez-le volontairement :"
  echo "       scripts/nf-authorize-push.sh -m \"raison du push\""
  echo "     (NF_ALLOW_PUSH=1 existe pour un humain, jamais pour un agent.)"
  exit 1
fi

STAMP="$(cat "$MARKER" 2>/dev/null || echo 0)"
NOW="$(date +%s)"
case "$STAMP" in (*[!0-9]*|'') STAMP=0 ;; esac

if [ "$STAMP" -le 0 ] || [ $((NOW - STAMP)) -gt "$TTL" ]; then
  echo ""
  echo "  🔴 push REFUSE - autorisation perimee (> ${TTL}s)."
  echo "     Reautorisez explicitement : scripts/nf-authorize-push.sh -m \"raison\""
  rm -f "$MARKER"
  exit 1
fi

# Une autorisation = un push. La consommer empeche un second push par inadvertance.
rm -f "$MARKER"
echo "  ✅ push autorise (jeton consomme, age $((NOW - STAMP))s)"
exit 0
