#!/bin/sh
# xpad-daemon.sh - connecte automatiquement la manette Bluetooth sur webOS (LG C9).
#
# Constat sur cette tele (webOS 4, pile bluedroid-mtk) :
#  - tant que le Bluetooth de la tele n'a pas ete coupe, la manette appairee se
#    reconnecte seule quand on l'allume ;
#  - apres une mise en veille de la tele, la pile exige une "autorisation" que le
#    logiciel LG ne donne jamais : la reconnexion reste en attente et echoue.
#    Seul un nouvel appairage retablit la connexion.
#
# Ce demon surveille donc, quand une app de jeu est au premier plan et que la
# manette n'est pas connectee, si elle apparait en mode appairage ; si oui il
# lance la sequence desappairage / appairage / connexion (xpad-connect.sh).
# Il redemarre aussi le service Bluetooth de LG s'il reste bloque en "connecting".

DIR=$(cd "$(dirname "$0")" && pwd)
. "$DIR/xpad-common.sh"
LOG=$DAEMON_LOG

pid_alive "$DAEMON_PID" && exit 0
echo $$ > "$DAEMON_PID"

log() {
    [ "$(wc -c < "$LOG" 2>/dev/null || echo 0)" -gt 100000 ] && : > "$LOG"
    echo "$(date '+%d/%m %H:%M:%S') $*" >> "$LOG"
}
fg_wanted() {
    APPS=$(cat "$CONF/apps" 2>/dev/null)
    [ -n "$APPS" ] || APPS="com.limelight.webos"
    APPS="$APPS org.homebrew.xpad"
    FG=$(luna-send -n 1 luna://com.webos.applicationManager/getForegroundAppInfo '{}' 2>/dev/null </dev/null)
    for a in $APPS; do
        echo "$FG" | grep -q "\"appId\":\"$a\"" && return 0
    done
    return 1
}
rssi_of() { dev_line "$1" | sed -n -E 's/.*"rssi":(-?[0-9]+).*/\1/p'; }

log "demarrage du service"
STUCK=0
LAST_RESTART=0
WAS=-1
PREV=
POWERED=0
WAKE=$(date +%s)

while true; do
    sleep 5
    A=$(get_address)
    [ -n "$A" ] || continue

    if has_input "$A"; then
        [ $WAS != 1 ] && { log "manette connectee"; WAS=1; }
        STUCK=0; PREV=
        continue
    fi
    [ $WAS = 1 ] && log "manette deconnectee"
    WAS=0

    # Un appairage lance depuis l'app est en cours : ne pas interferer.
    pid_alive "$PAIR_LOCK" && { STUCK=0; PREV=; continue; }

    ST=$(call adapter/getStatus '{}')
    echo "$ST" | grep -q '"powered":true' || { STUCK=0; PREV=; POWERED=0; continue; }
    # Le Bluetooth vient de se rallumer : la tele sort de veille.
    [ $POWERED = 0 ] && { POWERED=1; WAKE=$(date +%s); }

    # Etat "connecting" qui ne se termine jamais : seul un redemarrage le debloque.
    if hid_flag "$A" connecting; then STUCK=$((STUCK + 1)); else STUCK=0; fi
    NOW=$(date +%s)
    if [ $STUCK -ge 9 ] && [ $((NOW - LAST_RESTART)) -gt 600 ]; then
        log "connexion bloquee : redemarrage du service Bluetooth"
        restart_bt
        LAST_RESTART=$NOW
        STUCK=0; PREV=
        continue
    fi

    # Recherche de la manette en mode appairage, seulement quand c'est utile :
    # pendant les 3 minutes qui suivent le reveil de la tele, ou quand une app de
    # jeu (ou xPads) est au premier plan.
    if [ $((NOW - WAKE)) -gt 180 ] && ! fg_wanted; then PREV=; continue; fi
    echo "$ST" | grep -q '"pairing":false' || continue

    call adapter/startDiscovery '{}' >/dev/null
    sleep 4
    R=$(rssi_of "$A")
    # Une entree en cache garde la meme valeur ; une manette reellement vue en
    # mode appairage a une valeur non nulle qui change d'un balayage a l'autre.
    if [ -n "$R" ] && [ "$R" != 0 ] && [ -n "$PREV" ] && [ "$R" != "$PREV" ]; then
        log "manette detectee en mode appairage"
        sh "$DIR/xpad-connect.sh" 60 2>&1 | while read l; do log "  $l"; done
        PREV=
        continue
    fi
    PREV=$R
done
