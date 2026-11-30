#!/bin/sh
# xpad-connect.sh [duree_max_s] - appaire et connecte la manette configuree.
#
# La sequence est strictement ordonnee : sur le LG C9 (webOS 4, bluedroid-mtk) le
# service Bluetooth reste bloque ("Device is already connecting") si un connect
# est lance pendant un unpair. Chaque etape attend donc la fin de la precedente.

DIR=$(cd "$(dirname "$0")" && pwd)
. "$DIR/xpad-common.sh"

MAX=${1:-150}
A=$(get_address)
T0=$(date +%s)
log() { echo "[$(($(date +%s) - T0))s] $*"; }
left() { echo $((MAX - ($(date +%s) - T0))); }

[ -n "$A" ] || { log "ECHEC: aucune manette configuree"; exit 2; }

if pid_alive "$PAIR_LOCK"; then log "appairage deja en cours"; exit 3; fi
echo $$ > "$PAIR_LOCK"
trap 'rm -f "$PAIR_LOCK" /tmp/xpad-pair.req' EXIT

# Attend la fin d'une connexion en cours ; si elle ne finit pas, l'etat est bloque.
settle() {
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14; do
        hid_flag "$A" connecting || return 0
        sleep 2
    done
    log "etat 'connecting' bloque, redemarrage du service Bluetooth"
    restart_bt
}

unpair_wait() {
    call adapter/unpair "{\"address\":\"$A\"}" >/dev/null
    for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
        sleep 1
        is_paired "$A" || return 0
    done
    return 1
}

if has_input "$A"; then log "CONNECTEE (deja connectee)"; exit 0; fi

settle

if is_paired "$A"; then
    log "desappairage"
    if ! unpair_wait; then
        log "desappairage bloque, redemarrage du service Bluetooth"
        restart_bt
        unpair_wait
    fi
fi

log "en attente de la manette en mode appairage (logo qui clignote vite)"
PREV=$(dev_line "$A" | sed -n -E 's/.*"rssi":(-?[0-9]+).*/\1/p')
while [ "$(left)" -gt 0 ]; do
    has_input "$A" && { log "CONNECTEE"; exit 0; }

    call adapter/startDiscovery '{}' >/dev/null
    sleep 3
    D=$(dev_line "$A")
    [ -n "$D" ] || continue
    R=$(echo "$D" | sed -n -E 's/.*"rssi":(-?[0-9]+).*/\1/p')
    # Une entree restee en cache garde la meme valeur d'un balayage a l'autre.
    if [ -z "$R" ] || [ "$R" = 0 ] || [ "$R" = "$PREV" ]; then PREV=$R; continue; fi
    PREV=$R

    call adapter/cancelDiscovery '{}' >/dev/null
    sleep 2
    log "manette vue, appairage"
    rm -f /tmp/xpad-pair.req
    luna-send -i "$B/adapter/pair" "{\"address\":\"$A\",\"subscribe\":true}" > /tmp/xpad-pair.req 2>&1 </dev/null &
    PP=$!
    P=0; C=
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25; do
        sleep 1
        if [ -z "$C" ] && grep -q -E '"request":"(confirmPasskey|displayPasskey)' /tmp/xpad-pair.req; then
            C=1
            call adapter/supplyPasskeyConfirmation "{\"address\":\"$A\",\"accept\":true}" >/dev/null
        fi
        is_paired "$A" && { P=1; break; }
        grep -q '"returnValue":false' /tmp/xpad-pair.req && break
    done
    kill $PP 2>/dev/null
    if [ $P = 0 ]; then
        log "appairage echoue, nouvel essai"
        call adapter/cancelPairing "{\"address\":\"$A\"}" >/dev/null
        sleep 2
        PREV=
        continue
    fi

    log "appairee, connexion"
    R=$(call hid/connect "{\"address\":\"$A\"}")
    for i in 1 2 3 4 5 6; do has_input "$A" && break; sleep 1; done
    if has_input "$A"; then
        log "CONNECTEE"
        exit 0
    fi
    log "connexion echouee, nouvel essai"
    settle
    is_paired "$A" && unpair_wait
    PREV=
done

log "ECHEC: manette non connectee apres ${MAX}s"
exit 1
