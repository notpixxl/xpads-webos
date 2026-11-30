#!/bin/sh
# Lance au demarrage de la tele par le Homebrew Channel (/var/lib/webosbrew/init.d),
# et par l'app quand on active le service. Demarre le demon de connexion et le
# suivi de batterie ; sans effet s'ils tournent deja.
DIR=/media/developer/apps/usr/palm/applications/org.homebrew.xpad/service
[ -f "$DIR/xpad-daemon.sh" ] || exit 0
sh "$DIR/xpad-daemon.sh" >/dev/null 2>&1 </dev/null &
python "$DIR/xpad-helper.py" watch >/dev/null 2>&1 </dev/null &
exit 0
