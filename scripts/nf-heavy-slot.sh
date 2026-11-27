#!/usr/bin/env bash
# ============================================================================
# nf-heavy-slot.sh - creneaux de travail lourd a l'echelle de la MACHINE.
#
# POURQUOI (incident 2026-10-21)
#   Chaque projet lance ses tests et son build dans un hook pre-commit qui prend
#   un worker par coeur logique. Sur cette station de 32 coeurs, UN commit
#   saturait donc les 32 coeurs pendant ~14 s (vitest 99,7 % de pic, build
#   98,9 %). Avec huit sessions d'agent qui travaillent en parallele et Ollama
#   qui repond au bureau, plusieurs projets pouvaient lancer leur CI locale en
#   meme temps : chacun revendiquait la machine entiere, ce qui produit de la
#   pagination, du thermal throttling et une machine inutilisable pendant que
#   les jobs se ralentissent mutuellement.
#
# RESPONSABILITE (une seule, enoncee sans nommer d'outil)
#   Repartir une ressource finie, la machine, entre des travaux lourds concurrents
#   qui ne se connaissent pas.
#
# CE QUE CE N'EST PAS
#   Ce n'est pas un ordonnanceur de tests, ni un garde de verification : il ne
#   remplace aucune etape du hook et n'enleve aucun controle. Un travail refuse
#   faute de creneau attend par defaut (900 s) : il finit par passer, plus tard.
#
# COMMENT
#   1. ADMISSION : au plus NF_HEAVY_SLOTS travaux lourds a la fois (defaut
#      `max(1, coeurs/8)`, soit 4 ici). Verrou `flock` par creneau : le noyau
#      libere le creneau a la mort du processus, donc AUCUN creneau perime, donc
#      aucune recuperation a coder ni a craindre.
#   2. ENVELOPPE : le travail tourne dans un cgroup `systemd-run --user --scope`
#      borne par CPUQuota et MemoryMax, calcules d'apres le nombre de creneaux
#      ACTIFS. Seul, un travail prend 75 % de la machine ; a quatre, chacun en
#      prend un quart. Sans systemd-run, repli sur `taskset` avec des coeurs
#      disjoints ; sans taskset non plus, il reste l'admission.
#   3. PROPAGATION : l'enveloppe est aussi annoncee aux outils qui savent lire
#      une variable d'environnement, pour qu'ils ne CREENT pas plus de workers
#      que le cgroup ne peut en nourrir : `VITEST_MAX_WORKERS` (lu par vitest,
#      donc AUCUNE modification de configuration par projet n'est necessaire) et
#      `NF_MAX_WORKERS` (lu par l'artefact portable nf-worker-budget.mjs, et par
#      les configs vitest/next qui s'y branchent).
#   4. ATTRIBUTION : chaque prise et chaque fin de creneau est journalisee
#      (horodatage, projet, commande, creneau, duree) dans
#      ${XDG_STATE_HOME:-~/.local/state}/nf-heavy-slots.log. C'est ce qui permet
#      de repondre a « qui a mis le CPU a 100 % a 10h20 ? » par une lecture, au
#      lieu d'une reconstitution apres coup.
#
# USAGE
#   nf-heavy-slot.sh --run <commande...>        # acquiert, borne, execute
#   nf-heavy-slot.sh --run --max-wait 60 -- cmd # abandonne apres 60 s d'attente
#   nf-heavy-slot.sh --run --no-wait -- cmd     # echoue (code 3) si la machine est pleine
#   nf-heavy-slot.sh --budget [--cores N --active M]   # affiche l'enveloppe calculee
#   nf-heavy-slot.sh --status                   # creneaux occupes, par qui
#   nf-heavy-slot.sh --explain                  # la politique, en clair
#   nf-heavy-slot.sh --self-test                # prouve que les calculs et
#                                               # l'admission se comportent comme dit
#
# INTEGRATION DANS UN HOOK (bloc insere par nf-distribute-heavy-slot.mjs) :
#   le hook se re-execute lui-meme SOUS le garde, une seule fois. La variable
#   `NF_HEAVY_SLOT_HELD` empeche la recursion, et `exec` garantit qu'il n'y a
#   pas deux executions du hook.
#
#   if [ -z "${NF_HEAVY_SLOT_HELD:-}" ] && [ -x "$PWD/scripts/nf-heavy-slot.sh" ]; then
#     exec "$PWD/scripts/nf-heavy-slot.sh" --run bash "$0" "$@"
#   fi
#
# VARIABLES
#   NF_HEAVY_SLOTS      nombre de creneaux simultanes (defaut max(1, coeurs/8))
#   NF_RESERVE_PCT      part de la machine laissee au bureau/Ollama (defaut 25)
#   NF_HEAVY_MAX_WAIT   attente maximale d'un creneau, en secondes (defaut 900)
#   NF_HEAVY_NO_SYSTEMD 1 = ne pas utiliser systemd-run (repli taskset)
#   NF_HEAVY_NO_QUOTA   1 = admission seule, aucune enveloppe CPU/memoire
#   NF_HEAVY_SLOT_DIR   repertoire des verrous (defaut $XDG_RUNTIME_DIR)
# ============================================================================
set -uo pipefail

SELF="${BASH_SOURCE[0]}"
SCRIPT_DIR="$(cd "$(dirname "$SELF")" && pwd)"

SLOT_DIR="${NF_HEAVY_SLOT_DIR:-${XDG_RUNTIME_DIR:-/tmp}/nf-heavy-slots}"
LOG_FILE="${NF_HEAVY_LOG:-${XDG_STATE_HOME:-$HOME/.local/state}/nf-heavy-slots.log}"
RESERVE_PCT="${NF_RESERVE_PCT:-25}"
MAX_WAIT_DEFAULT="${NF_HEAVY_MAX_WAIT:-900}"
RETRY_SECONDS=2

die() { echo "nf-heavy-slot: $*" >&2; exit 2; }

cores() { nproc 2>/dev/null || getconf _NPROCESSORS_ONLN 2>/dev/null || echo 1; }
ram_mb() { awk '/^MemTotal:/ {printf "%d", $2/1024}' /proc/meminfo 2>/dev/null || echo 2048; }

# Nombre de travaux simultanes autorises : un par tranche de 8 coeurs, au moins 1.
# NF_HEAVY_SLOTS permet de forcer la valeur (tests, machine dediee).
slots_max() {
  local c s
  c="${1:-$(cores)}"
  if [ -n "${NF_HEAVY_SLOTS:-}" ] && [ "${NF_HEAVY_SLOTS:-0}" -ge 1 ] 2>/dev/null; then
    echo "$NF_HEAVY_SLOTS"; return 0
  fi
  s=$(( c / 8 ))
  [ "$s" -lt 1 ] && s=1
  echo "$s"
}

# Workers annonces aux outils. Le facteur 200 encode une mesure, pas une intuition :
# a 16 forks mesures, le pic systeme etait de 83 % (donc ~1,7 coeur consomme par
# fork, V8 et esbuild compris), et le budget doit laisser la reserve intacte.
#   workers = min(coeurs, max(2, coeurs * (100 - reserve) / 200 / actifs))
workers_for() {
  local c="$1" reserve="$2" active="$3" w
  [ "$active" -lt 1 ] && active=1
  w=$(( c * (100 - reserve) / 200 / active ))
  [ "$w" -lt 2 ] && w=2
  [ "$w" -gt "$c" ] && w="$c"
  echo "$w"
}

# Part de CPU allouee au travail, en pourcent (CPUQuota). 100 % = un coeur.
# Un seul travail prend (100 - reserve) % de la machine ; a N actifs, 1/N chacun.
quota_for() {
  local c="$1" reserve="$2" active="$3" q
  [ "$active" -lt 1 ] && active=1
  q=$(( c * (100 - reserve) / active ))
  [ "$q" -lt 100 ] && q=100
  echo "$q"
}

# Memoire allouee, en Mo. Toujours au moins 1 Gio pour ne pas tuer un build qui
# demarre : un plafond trop bas transforme une lenteur en echec.
mem_for() {
  local ram="$1" reserve="$2" active="$3" m
  [ "$active" -lt 1 ] && active=1
  m=$(( ram * (100 - reserve) / 100 / active ))
  [ "$m" -lt 1024 ] && m=1024
  echo "$m"
}

log_line() {
  local event="$1" slot="$2" active="$3"
  # `shift` dans une declaration `local` est une erreur : bash prend "shift" et "3"
  # pour des NOMS de variables (local: 3: identifiant non valable) et le decalage
  # n a jamais lieu, donc le journal repetait les arguments du creneau.
  shift 3
  mkdir -p "$(dirname "$LOG_FILE")" 2>/dev/null || return 0
  printf '%s\t%s\tslot=%s\tactifs=%s\tprojet=%s\tpid=%s\t%s\n' \
    "$(date '+%Y-%m-%d %H:%M:%S')" "$event" "$slot" "$active" \
    "$(project_name)" "$$" "$*" >> "$LOG_FILE" 2>/dev/null || true
}

project_name() {
  local top
  top="$(git rev-parse --show-toplevel 2>/dev/null)" && { basename "$top"; return; }
  basename "$PWD"
}

# ── Admission ────────────────────────────────────────────────────────────────
# Verrou flock par creneau : la liberation est faite par le noyau a la mort du
# processus, donc il n'existe pas d'etat perime a nettoyer.
SLOT_FD=""
SLOT_ID=""

try_acquire_once() {
  local n="$1" i fd opened=0
  for (( i = 1; i <= n; i++ )); do
    if exec {fd}>"$SLOT_DIR/slot-$i.lock" 2>/dev/null; then
      opened=1
      if flock -n "$fd" 2>/dev/null; then
        SLOT_FD="$fd"; SLOT_ID="$i"; return 0
      fi
      eval "exec $fd>&-"
    fi
  done
  # 1 = tous occupes (normal, on attend du travail concurrent) ; 4 = aucun verrou
  # ouvrable, donc un incident d E/S, pas une machine pleine. Confondre les deux
  # faisait ECHOUER un travail lourd au lieu de le laisser passer sans creneau
  # (course constatee le 2026-10-22 : deux processus ouvrant le meme repertoire de
  # verrous au meme instant, l un echouait a l ouverture et sortait en erreur).
  [ "$opened" -eq 1 ] && return 1
  return 4
}

acquire() {
  local max_wait="$1" deadline now held
  # Le garde ne doit JAMAIS empecher le travail de tourner : si le repertoire de
  # verrous est inutilisable, on continue SANS creneau et on le dit.
  if ! mkdir -p "$SLOT_DIR" 2>/dev/null; then
    echo "nf-heavy-slot: dossier de verrous inutilisable ($SLOT_DIR), execution sans creneau" >&2
    SLOT_ID="sans-creneau"
    SLOT_FD=""
    export NF_HEAVY_SLOT_HELD="$SLOT_ID"
    return 0
  fi
  local n; n="$(slots_max)"
  case "$n" in ''|*[!0-9]*) n=1 ;; esac
  [ "$n" -lt 1 ] && n=1

  # Deja sous un creneau (hook qui se re-execute, ou appel imbrique) : on ne
  # reprend pas de creneau, on REUTILISE l'enveloppe deja calculee.
  if [ -n "${NF_HEAVY_SLOT_HELD:-}" ]; then
    SLOT_ID="${NF_HEAVY_SLOT_HELD}"
    SLOT_FD=""
    return 0
  fi

  deadline=$(( $(date +%s) + max_wait ))
  while :; do
    local rc=0
    try_acquire_once "$n" || rc=$?
    if [ "$rc" -eq 0 ]; then
      export NF_HEAVY_SLOT_HELD="$SLOT_ID"
      return 0
    fi
    if [ "$rc" -eq 4 ]; then
      # Le garde ne doit JAMAIS empecher le travail de tourner : un repertoire de
      # verrous inutilisable est un incident d E/S, et la degradation est de
      # continuer sans creneau, en le disant.
      echo "nf-heavy-slot: verrous inutilisables dans $SLOT_DIR, execution sans creneau" >&2
      SLOT_ID="sans-creneau"
      SLOT_FD=""
      export NF_HEAVY_SLOT_HELD="$SLOT_ID"
      return 0
    fi
    if [ "$max_wait" -le 0 ]; then
      echo "nf-heavy-slot: les $n creneaux sont occupes (--no-wait)" >&2
      return 3
    fi
    now="$(date +%s)"
    if [ "$now" -ge "$deadline" ]; then
      echo "nf-heavy-slot: aucun creneau libre apres ${max_wait}s (machine pleine)" >&2
      return 3
    fi
    [ "${NF_HEAVY_QUIET:-0}" = "1" ] || echo "nf-heavy-slot: machine pleine, attente d'un creneau..." >&2
    sleep "$RETRY_SECONDS"
  done
}

release() {
  [ -n "${SLOT_FD:-}" ] || return 0
  eval "exec $SLOT_FD>&-" 2>/dev/null || true
  SLOT_FD=""
}

active_count() {
  local n; n="$(slots_max)"
  local i fd busy=0
  for (( i = 1; i <= n; i++ )); do
    exec {fd}>"$SLOT_DIR/slot-$i.lock" 2>/dev/null || continue
    if flock -n "$fd" 2>/dev/null; then eval "exec $fd>&-"; else busy=$(( busy + 1 )); eval "exec $fd>&-"; fi
  done
  echo "$busy"
}

print_envelope() {
  local c="${1:-$(cores)}" active="${2:-1}"
  local w q m; w="$(workers_for "$c" "$RESERVE_PCT" "$active")"
  q="$(quota_for "$c" "$RESERVE_PCT" "$active")"
  m="$(mem_for "$(ram_mb)" "$RESERVE_PCT" "$active")"
  cat <<ENV
NF_MAX_WORKERS=$w
VITEST_MAX_WORKERS=$w
NF_HEAVY_SLOTS=$(slots_max "$c")
NF_HEAVY_CPU_QUOTA=${q}%
NF_HEAVY_MEMORY_MAX=${m}M
NF_HEAVY_RESERVE_PCT=$RESERVE_PCT
ENV
}

explain() {
  cat <<TXT
nf-heavy-slot: politique en vigueur
  coeurs detectes      : $(cores)
  creneaux simultanes  : $(slots_max)  (NF_HEAVY_SLOTS)
  reserve bureau/Ollama: ${RESERVE_PCT} %  (NF_RESERVE_PCT)
  attente maximale     : ${MAX_WAIT_DEFAULT}s  (NF_HEAVY_MAX_WAIT)
  verrous              : $SLOT_DIR
  journal              : $LOG_FILE
  enveloppe, seul      : $(print_envelope "$(cores)" 1 | tr '\n' ' ')
  enveloppe, machine pleine: $(print_envelope "$(cores)" "$(slots_max)" | tr '\n' ' ')
TXT
}

status() {
  local n; n="$(slots_max)"
  local i fd
  echo "nf-heavy-slot: $n creneau(x), verrous dans $SLOT_DIR"
  for (( i = 1; i <= n; i++ )); do
    exec {fd}>"$SLOT_DIR/slot-$i.lock" 2>/dev/null || { echo "  slot-$i : indisponible"; continue; }
    if flock -n "$fd" 2>/dev/null; then
      echo "  slot-$i : libre"; eval "exec $fd>&-"
    else
      local owner
      owner="$(fuser "$SLOT_DIR/slot-$i.lock" 2>/dev/null | tr -d ' ')"
      echo "  slot-$i : OCCUPE${owner:+ par pid(s) $owner}"; eval "exec $fd>&-"
    fi
  done
  if [ -f "$LOG_FILE" ]; then
    echo "  dernieres prises (5) :"
    grep -a $'\tacquire\t' "$LOG_FILE" 2>/dev/null | tail -5 | sed 's/^/    /'
  fi
}

# ── Execution sous enveloppe ─────────────────────────────────────────────────
apply_envelope_and_run() {
  local active="$1"; shift
  local c; c="$(cores)"
  local w q m
  w="$(workers_for "$c" "$RESERVE_PCT" "$active")"
  q="$(quota_for "$c" "$RESERVE_PCT" "$active")"
  m="$(mem_for "$(ram_mb)" "$RESERVE_PCT" "$active")"

  export NF_MAX_WORKERS="$w"
  export VITEST_MAX_WORKERS="$w"
  export NF_HEAVY_ACTIVE_SLOTS="$active"
  export NF_HEAVY_CPU_QUOTA="${q}%"

  # Un travail imbrique (hook re-execute) ne re-enveloppe pas : il herite.
  if [ "${NF_HEAVY_ENVELOPED:-0}" = "1" ]; then
    "$@"
    return $?
  fi
  export NF_HEAVY_ENVELOPED=1

  if [ "${NF_HEAVY_NO_QUOTA:-0}" != "1" ] && [ "${NF_HEAVY_NO_SYSTEMD:-0}" != "1" ] && command -v systemd-run >/dev/null 2>&1; then
    systemd-run --user --scope -q -p "CPUQuota=${q}%" -p "MemoryMax=${m}M" "$@"
    return $?
  fi
  if [ "${NF_HEAVY_NO_QUOTA:-0}" != "1" ] && command -v taskset >/dev/null 2>&1; then
    # Repli sans cgroup : des coeurs DISJOINTS par creneau, ce qui isole les
    # travaux concurrents au lieu de les faire se disputer les memes coeurs.
    local n chunk first last
    n="$(slots_max)"; chunk=$(( c / n ))
    [ "$chunk" -lt 1 ] && chunk=1
    first=$(( ( ${SLOT_ID:-1} - 1) * chunk ))
    last=$(( first + chunk - 1 ))
    [ "$last" -ge "$c" ] && last=$(( c - 1 ))
    taskset -c "${first}-${last}" "$@"
    return $?
  fi
  "$@"
  return $?
}

cmd_run() {
  local max_wait="$MAX_WAIT_DEFAULT"
  while [ $# -gt 0 ]; do
    case "$1" in
      --max-wait) max_wait="${2:-}"; shift 2 ;;
      --no-wait) max_wait=0; shift ;;
      --) shift; break ;;
      *) break ;;
    esac
  done
  [ $# -gt 0 ] || die "--run exige une commande"

  acquire "$max_wait" || return $?
  local active; active="$(active_count)"
  [ "$active" -lt 1 ] && active=1

  local started; started="$(date +%s)"
  log_line acquire "${SLOT_ID:-nested}" "$active" "$*"
  apply_envelope_and_run "$active" "$@"
  local rc=$?
  log_line release "${SLOT_ID:-nested}" "$active" "rc=$rc duree=$(( $(date +%s) - started ))s cmd=$*"
  release
  return "$rc"
}

# ── Autotest ─────────────────────────────────────────────────────────────────
self_test() {
  local fails=0
  check() { # label attendu obtenu
    if [ "$2" != "$3" ]; then echo "  FAIL $1: attendu '$2', obtenu '$3'"; fails=$(( fails + 1 )); fi
  }

  check "slots 32 coeurs" 4 "$(slots_max 32)"
  check "slots 8 coeurs"  1 "$(slots_max 8)"
  check "slots 1 coeur"   1 "$(slots_max 1)"
  check "workers 32 seul" 12 "$(workers_for 32 25 1)"
  check "workers 32 a 4"  3 "$(workers_for 32 25 4)"
  check "workers plancher" 2 "$(workers_for 64 25 32)"
  check "workers jamais > coeurs" 2 "$(workers_for 4 25 1)"
  check "quota 32 seul" 2400 "$(quota_for 32 25 1)"
  check "quota 32 a 4"   600 "$(quota_for 32 25 4)"
  check "quota plancher" 100 "$(quota_for 8 25 8)"
  check "budget 32 seul exposé" "NF_MAX_WORKERS=12" "$(print_envelope 32 1 | head -1)"

  # Une commande qui verifie qu'elle est bien bornee : l'enveloppe doit etre visible.
  # Un auto-test doit CONTROLER son environnement, pas le subir : lance ici depuis
  # un hook lui-meme garde, le script heritait de NF_HEAVY_SLOT_HELD et
  # NF_HEAVY_ENVELOPED, donc ses appels imbriques ne prenaient aucun creneau et le
  # controle de serialisation echouait a tort (constate le 2026-10-21 en posant le
  # garde sur le hook de la fondation).
  local out
  out="$(env -u NF_HEAVY_SLOT_HELD -u NF_HEAVY_ENVELOPED \
        NF_HEAVY_SLOT_DIR="$(mktemp -d)" NF_HEAVY_LOG=/dev/null NF_HEAVY_NO_SYSTEMD=1 \
        "$SELF" --run bash -c 'echo "$NF_MAX_WORKERS $VITEST_MAX_WORKERS ${NF_HEAVY_SLOT_HELD:-none}"' 2>/dev/null)"
  check "enveloppe visible dans le travail" "yes" "$( [ -n "$out" ] && echo yes || echo no )"
  check "variable vitest propagee" "yes" "$( echo "$out" | grep -qE '^[0-9]+ [0-9]+ [0-9]+$' && echo yes || echo no )"

  # Imbrication : un second appel sous le meme garde ne reprend pas de creneau.
  out="$(NF_HEAVY_SLOT_DIR="$(mktemp -d)" NF_HEAVY_LOG=/dev/null NF_HEAVY_NO_SYSTEMD=1 \
        "$SELF" --run env NF_HEAVY_SLOT_HELD=1 "$SELF" --run bash -c 'echo OK' 2>/dev/null | tail -1)"
  check "imbrication sans double creneau" "OK" "$out"

  # Admission : avec un seul creneau, deux travaux concurrents se SERIALISENT.
  local dir; dir="$(mktemp -d)"
  local t0 t1
  t0="$(date +%s)"
  NF_HEAVY_SLOT_DIR="$dir" NF_HEAVY_LOG=/dev/null NF_HEAVY_SLOTS=1 NF_HEAVY_NO_SYSTEMD=1 \
    env -u NF_HEAVY_SLOT_HELD -u NF_HEAVY_ENVELOPED "$SELF" --run sleep 2 >/dev/null 2>&1 &
  NF_HEAVY_SLOT_DIR="$dir" NF_HEAVY_LOG=/dev/null NF_HEAVY_SLOTS=1 NF_HEAVY_NO_SYSTEMD=1 \
    env -u NF_HEAVY_SLOT_HELD -u NF_HEAVY_ENVELOPED "$SELF" --run sleep 2 >/dev/null 2>&1 &
  wait
  t1="$(date +%s)"
  if [ $(( t1 - t0 )) -lt 3 ]; then
    echo "  FAIL admission: deux travaux ont tourne en meme temps ($(( t1 - t0 ))s au lieu de >=3s)"; fails=$(( fails + 1 ))
  fi

  # Refus explicite sans attente : jamais un blocage silencieux.
  local rc=0
  env -u NF_HEAVY_SLOT_HELD -u NF_HEAVY_ENVELOPED NF_HEAVY_SLOT_DIR="$(mktemp -d)" NF_HEAVY_NO_SYSTEMD=1 \
    "$SELF" --run --no-wait true >/dev/null 2>&1; rc=$?
  check "travail libre accepte" 0 "$rc"

  if [ "$fails" -ne 0 ]; then
    echo "nf-heavy-slot --self-test: ECHEC ($fails)"; return 1
  fi
  echo "nf-heavy-slot --self-test: OK"
}

# ── CLI ──────────────────────────────────────────────────────────────────────
case "${1:-}" in
  --run) shift; cmd_run "$@" ;;
  --budget)
    shift
    bcores="$(cores)"; bactive=1
    while [ $# -gt 0 ]; do
      case "$1" in
        --cores) bcores="${2:-}"; shift 2 ;;
        --active) bactive="${2:-}"; shift 2 ;;
        *) shift ;;
      esac
    done
    print_envelope "$bcores" "$bactive"
    ;;
  --status) status ;;
  --explain) explain ;;
  --self-test) self_test ;;
  --help|-h) sed -n '2,70p' "$SELF" | sed 's/^# \{0,1\}//' ;;
  "") explain; exit 2 ;;
  *) die "option inconnue: $1 (voir --help)" ;;
esac
