#!/bin/sh
# xpad-ctl.sh <commande> - point d'entree appele par l'app (en root, via le
# service exec du Homebrew Channel). Chaque commande imprime une ligne JSON.

DIR=$(cd "$(dirname "$0")" && pwd)
. "$DIR/xpad-common.sh"
mkdir -p "$CONF"
# L'installeur ne conserve pas les droits : scripts executables, non modifiables par les apps.
chmod 755 "$DIR"/*.sh 2>/dev/null
chmod 644 "$DIR"/*.py 2>/dev/null

# Reprise de la configuration d'une installation manuelle anterieure a l'ipk.
if [ ! -s "$CONF/address" ] && [ -s /media/developer/xpad/address ]; then
    cp /media/developer/xpad/address "$CONF/address"
fi

stop_all() {
    for f in "$DAEMON_PID" "$WATCH_PID"; do
        pid_alive "$f" && kill "$(cat "$f")" 2>/dev/null
        rm -f "$f"
    done
    # Ancienne installation manuelle (avant l'ipk).
    pkill -f /media/developer/xpad/xpad-daemon.sh 2>/dev/null
    rm -f /var/lib/webosbrew/init.d/60-xpad
}

case "$1" in
status)
    python "$DIR/xpad-helper.py" status
    ;;
scan)
    python "$DIR/xpad-helper.py" scan
    ;;
set-address)
    # $2 = adresse, le reste = nom affiche
    A=$(echo "$2" | tr 'A-Z' 'a-z')
    echo "$A" | grep -q -E '^([0-9a-f]{2}:){5}[0-9a-f]{2}$' || { echo '{"ok":false,"error":"adresse invalide"}'; exit 1; }
    echo "$A" > "$CONF/address"
    shift 2
    echo "$*" > "$CONF/name"
    echo '{"ok":true}'
    ;;
pair)
    if pid_alive "$PAIR_LOCK"; then echo '{"ok":true,"already":true}'; exit 0; fi
    sh "$DIR/xpad-connect.sh" 150 > "$PAIR_LOG" 2>&1 </dev/null &
    echo '{"ok":true}'
    ;;
enable)
    stop_all
    ln -sf "$DIR/xpad-init.sh" "$INITD"
    sh "$DIR/xpad-init.sh"
    echo '{"ok":true}'
    ;;
disable)
    stop_all
    echo '{"ok":true}'
    ;;
nav-on)
    echo 1 > "$CONF/nav"
    echo '{"ok":true}'
    ;;
nav-off)
    echo 0 > "$CONF/nav"
    echo '{"ok":true}'
    ;;
restart-bt)
    restart_bt
    echo '{"ok":true}'
    ;;
rumble)
    python "$DIR/xpad-helper.py" rumble "$2"
    ;;
stop-monitor)
    pkill -f "xpad-helper.py monitor" 2>/dev/null
    echo '{"ok":true}'
    ;;
*)
    echo '{"ok":false,"error":"commande inconnue"}'
    exit 1
    ;;
esac
