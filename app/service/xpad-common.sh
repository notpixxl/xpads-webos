# Fonctions communes (a sourcer). Compatible busybox sh.

CONF=/var/lib/webosbrew/xpad
B=luna://com.webos.service.bluetooth2
DAEMON_LOG=/tmp/xpad-daemon.log
PAIR_LOG=/tmp/xpad-pair.log
PAIR_LOCK=/tmp/xpad-pair.pid
DAEMON_PID=/tmp/xpad-daemon.pid
WATCH_PID=/tmp/xpad-watch.pid
INITD=/var/lib/webosbrew/init.d/60-xpad

call() { luna-send -n 1 "$B/$1" "$2" 2>/dev/null </dev/null; }

# Adresse de la manette configuree (minuscules), vide si aucune.
get_address() { tr 'A-Z' 'a-z' < "$CONF/address" 2>/dev/null | tr -d ' \r\n'; }

# La manette est-elle presente comme peripherique d'entree ?
has_input() { [ -n "$1" ] && grep -qi "Phys=$1" /proc/bus/input/devices; }

dev_line() { call device/getStatus '{}' | sed 's/},{/}\n{/g' | grep "\"address\":\"$1\""; }
is_paired() { dev_line "$1" | grep -q '"paired":true'; }
hid_flag() { call hid/getStatus "{\"address\":\"$1\"}" | grep -q "\"$2\":true"; }
pid_alive() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }

restart_bt() {
    restart webos-bluetooth-service >/dev/null 2>&1
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
        sleep 2
        call adapter/getStatus '{}' | grep -q '"powered":true' && break
    done
    sleep 3
}
