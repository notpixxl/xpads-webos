# -*- coding: utf-8 -*-
# xpad-helper.py (Python 2.7, celui de la tele) - etat, batterie, navigation et
# test des boutons.
#
#   status   : imprime l'etat complet en JSON (une ligne)
#   scan     : cherche les appareils Bluetooth a portee, imprime la liste en JSON
#   watch    : processus permanent ; note la batterie annoncee par la manette et
#              traduit croix / stick / A / B / Xbox en touches de telecommande
#   rumble K : fait vibrer la manette 0,8 s (K = strong, weak ou triggers)
#   monitor  : imprime l'etat des boutons/sticks en JSON, une ligne par changement
#
# Les rapports HID sont decodes pour la manette Xbox en Bluetooth classique
# (045e:02fd) : rapport 1 = sticks/gachettes/boutons, 2 = bouton Xbox, 4 = batterie.

import glob, json, os, select, struct, subprocess, sys, time

CONF = '/var/lib/webosbrew/xpad'
BT = 'luna://com.webos.service.bluetooth2'
BATTERY = '/tmp/xpad-battery.json'
DAEMON_LOG = '/tmp/xpad-daemon.log'
PAIR_LOG = '/tmp/xpad-pair.log'
PAIR_LOCK = '/tmp/xpad-pair.pid'
DAEMON_PID = '/tmp/xpad-daemon.pid'
WATCH_PID = '/tmp/xpad-watch.pid'
MONITOR_FLAG = '/tmp/xpad-monitor.active'
INITD = '/var/lib/webosbrew/init.d/60-xpad'
DEFAULT_GAME_APPS = ['com.limelight.webos']

# Codes de touches releves sur la telecommande Magic Remote de la tele.
KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT = 103, 108, 105, 106
KEY_OK, KEY_BACK, KEY_HOME = 28, 412, 773
# Peripheriques d'entree de la telecommande, par ordre de preference.
REMOTE_NAMES = ['LGE M-RCU - Builtin [0]', 'LGE RCU']


def read(path, default=''):
    try:
        with open(path) as f:
            return f.read()
    except (IOError, OSError):
        return default


def address():
    return read(CONF + '/address').strip().lower()


def nav_enabled():
    return read(CONF + '/nav', '1').strip() != '0'


def game_apps():
    return read(CONF + '/apps').split() or DEFAULT_GAME_APPS


def luna_raw(uri, params=None):
    # luna-send ne doit pas heriter de l'entree standard ; un second essai couvre
    # les reponses vides occasionnelles.
    for attempt in (1, 2):
        try:
            out = subprocess.check_output(
                ['luna-send', '-n', '1', uri, json.dumps(params or {})],
                stdin=open(os.devnull), stderr=open(os.devnull, 'w'))
            return json.loads(out)
        except Exception:
            time.sleep(0.2)
    return {}


def luna(method, params=None):
    return luna_raw(BT + '/' + method, params)


def alive(pidfile):
    try:
        os.kill(int(read(pidfile).strip()), 0)
        return True
    except Exception:
        return False


def tail(path, n):
    return [l for l in read(path).split('\n') if l][-n:]


def has_input(addr):
    return bool(addr) and ('phys=' + addr) in read('/proc/bus/input/devices').lower()


def find_hidraw(addr):
    """Chemin /dev/hidrawN de la manette, ou None."""
    for d in glob.glob('/sys/class/hidraw/hidraw*'):
        if addr and addr in read(d + '/device/uevent').lower():
            return '/dev/' + os.path.basename(d)
    return None


def find_event_node(names):
    """Chemin /dev/input/eventN du premier peripherique d'entree nomme dans names."""
    found = {}
    name = None
    for line in read('/proc/bus/input/devices').split('\n'):
        if line.startswith('N:'):
            name = line.split('=', 1)[1].strip().strip('"')
        elif line.startswith('H:'):
            for tok in line.split():
                if tok.startswith('event'):
                    found.setdefault(name, '/dev/input/' + tok)
    for n in names:
        if n in found:
            return found[n]
    return None


def devices():
    return luna('device/getStatus').get('devices', [])


def u16(d, i):
    return ord(d[i]) | (ord(d[i + 1]) << 8)


def parse_report(d, state):
    """Met a jour state depuis un rapport HID ; renvoie True s'il a ete compris."""
    rid = ord(d[0])
    if rid == 1 and len(d) >= 17:
        state.update({
            'lx': u16(d, 1), 'ly': u16(d, 3), 'rx': u16(d, 5), 'ry': u16(d, 7),
            'lt': u16(d, 9) & 0x3ff, 'rt': u16(d, 11) & 0x3ff,
            'hat': ord(d[13]) & 0x0f,
            'b': u16(d, 14) & 0x7fff,
            'back': ord(d[16]) & 1,
        })
        return True
    if rid == 2 and len(d) >= 2:
        state['home'] = ord(d[1]) & 1
        return True
    return False


def new_state():
    return {'lx': 32768, 'ly': 32768, 'rx': 32768, 'ry': 32768,
            'lt': 0, 'rt': 0, 'hat': 0, 'b': 0, 'back': 0, 'home': 0}


# ---------------------------------------------------------------- status

def cmd_status():
    addr = address()
    dev = {}
    for d in devices():
        if d.get('address', '').lower() == addr:
            dev = d
    bat = None
    try:
        bat = json.loads(read(BATTERY))
        if bat.get('address') != addr:
            bat = None
        else:
            bat['age'] = int(time.time() - bat.get('ts', 0))
    except Exception:
        pass
    connected = has_input(addr)
    print(json.dumps({
        'address': addr,
        'name': read(CONF + '/name').strip() or dev.get('name', ''),
        'paired': bool(dev.get('paired')),
        'connected': connected,
        'battery': bat if connected else None,
        'pairing': alive(PAIR_LOCK),
        'pairLog': tail(PAIR_LOG, 6),
        'daemon': alive(DAEMON_PID),
        'autostart': os.path.islink(INITD),
        'nav': nav_enabled(),
        'daemonLog': tail(DAEMON_LOG, 8),
    }))


# ---------------------------------------------------------------- scan

def cmd_scan():
    luna('adapter/startDiscovery')
    time.sleep(8)
    out = []
    for d in devices():
        name = d.get('name', '')
        if not name or d.get('typeOfDevice') == 'ble':
            continue
        cod = d.get('classOfDevice', 0)
        out.append({
            'address': d.get('address', '').lower(),
            'name': name,
            'paired': bool(d.get('paired')),
            # classe "peripherique" (souris, clavier, manette...)
            'peripheral': ((cod >> 8) & 0x1f) == 5,
        })
    luna('adapter/cancelDiscovery')
    out.sort(key=lambda d: (not d['peripheral'], d['name']))
    print(json.dumps({'devices': out}))


# ---------------------------------------------------------------- batterie

def decode_battery(b):
    # D'apres le pilote Linux xpadneo : niveau sur 2 bits, type d'alimentation
    # sur 2 bits, bit de charge.
    return {
        'level': b & 0x03,              # 0 faible .. 3 pleine
        'mode': (b >> 2) & 0x03,        # 0 USB, 1 piles, 2 batterie rechargeable
        'charging': bool(b & 0x10),
        'raw': b,
    }


def save_battery(addr, b):
    info = decode_battery(b)
    info['address'] = addr
    info['ts'] = int(time.time())
    with open(BATTERY + '.tmp', 'w') as f:
        json.dump(info, f)
    os.rename(BATTERY + '.tmp', BATTERY)


# ---------------------------------------------------------------- navigation

class Navigator(object):
    """Traduit l'etat de la manette en touches de telecommande.

    Les touches sont ecrites dans le peripherique d'entree de la telecommande,
    que l'interface de la tele lit deja. Rien n'est envoye quand une app de jeu
    est au premier plan (elle lit la manette elle-meme) ni pendant le test des
    boutons de xPads.
    """
    FIRST_REPEAT = 0.45
    NEXT_REPEAT = 0.13
    STICK = 20000          # ecart au centre (sur 32768) pour compter comme une direction

    def __init__(self):
        self.fd = None
        self.prev_buttons = {}
        self.direction = None
        self.next_repeat = 0
        self.allowed = False
        self.next_check = 0

    def check_allowed(self, now):
        if now < self.next_check:
            return
        self.next_check = now + 1.0
        if not nav_enabled():
            self.allowed = False
            return
        try:
            if time.time() - os.path.getmtime(MONITOR_FLAG) < 3:
                self.allowed = False
                return
        except OSError:
            pass
        fg = luna_raw('luna://com.webos.applicationManager/getForegroundAppInfo').get('appId')
        if fg is None:
            return                      # pas de reponse : on garde l'etat precedent
        self.allowed = fg not in game_apps()

    def tap(self, code):
        if not self.allowed:
            return
        try:
            if self.fd is None:
                path = find_event_node(REMOTE_NAMES)
                if not path:
                    return
                self.fd = os.open(path, os.O_WRONLY)
            ev = lambda t, c, v: struct.pack('llHHi', 0, 0, t, c, v)
            os.write(self.fd, ev(1, code, 1) + ev(0, 0, 0))
            os.write(self.fd, ev(1, code, 0) + ev(0, 0, 0))
        except OSError:
            if self.fd is not None:
                try:
                    os.close(self.fd)
                except OSError:
                    pass
            self.fd = None

    def wanted_direction(self, s):
        hat = s['hat']
        if hat in (1, 2, 8):
            return KEY_UP
        if hat in (4, 5, 6):
            return KEY_DOWN
        if hat == 7:
            return KEY_LEFT
        if hat == 3:
            return KEY_RIGHT
        dx, dy = s['lx'] - 32768, s['ly'] - 32768
        if max(abs(dx), abs(dy)) < self.STICK:
            return None
        if abs(dx) > abs(dy):
            return KEY_RIGHT if dx > 0 else KEY_LEFT
        return KEY_DOWN if dy > 0 else KEY_UP

    def update(self, s, now):
        self.check_allowed(now)
        buttons = {KEY_OK: s['b'] & 1, KEY_BACK: (s['b'] >> 1) & 1, KEY_HOME: s['home']}
        for code, down in buttons.items():
            if down and not self.prev_buttons.get(code):
                self.tap(code)
        self.prev_buttons = buttons

        d = self.wanted_direction(s)
        if d != self.direction:
            self.direction = d
            if d:
                self.tap(d)
                self.next_repeat = now + self.FIRST_REPEAT
        elif d and now >= self.next_repeat:
            self.tap(d)
            self.next_repeat = now + self.NEXT_REPEAT


def cmd_watch():
    if alive(WATCH_PID):
        return
    with open(WATCH_PID, 'w') as f:
        f.write(str(os.getpid()))
    while True:
        addr = address()
        path = find_hidraw(addr)
        if not path:
            time.sleep(0.3)
            continue
        try:
            fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK)
        except OSError:
            time.sleep(0.3)
            continue
        nav = Navigator()
        state = new_state()
        try:
            while True:
                # Reveil rapide seulement quand une direction est maintenue.
                r, _, _ = select.select([fd], [], [], 0.05 if nav.direction else 1.0)
                if r:
                    data = os.read(fd, 64)
                    if not data:
                        break
                    if ord(data[0]) == 4 and len(data) >= 2:
                        save_battery(addr, ord(data[1]))
                    else:
                        parse_report(data, state)
                nav.update(state, time.time())
        except OSError:
            pass
        finally:
            os.close(fd)
            if nav.fd is not None:
                try:
                    os.close(nav.fd)
                except OSError:
                    pass
        time.sleep(0.3)


# ---------------------------------------------------------------- monitor

def emit(obj):
    sys.stdout.write(json.dumps(obj, separators=(',', ':')) + '\n')
    sys.stdout.flush()


def touch_flag():
    with open(MONITOR_FLAG, 'w') as f:
        f.write(str(os.getpid()))


def cmd_monitor():
    addr = address()
    deadline = time.time() + 120          # l'app relance le flux si besoin
    state = new_state()
    path = None
    touch_flag()
    while time.time() < deadline and not path:
        path = find_hidraw(addr)
        if not path:
            emit({'nodev': 1})
            time.sleep(1)
            touch_flag()
    if not path:
        return
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK)
    emit(state)
    last = 0.0
    flagged = time.time()
    dirty = False
    try:
        while time.time() < deadline:
            r, _, _ = select.select([fd], [], [], 0.05)
            if r:
                try:
                    d = os.read(fd, 64)
                except OSError:
                    break
                if not d:
                    break
                if parse_report(d, state):
                    dirty = True
                elif ord(d[0]) == 1:
                    emit({'raw': ' '.join('%02x' % ord(c) for c in d)})
            now = time.time()
            if now - flagged >= 1:
                touch_flag()
                flagged = now
            if dirty and now - last >= 0.04:
                emit(state)
                last = now
                dirty = False
    finally:
        os.close(fd)
        try:
            os.remove(MONITOR_FLAG)
        except OSError:
            pass
    emit({'end': 1})


def cmd_rumble():
    """Envoie une vibration courte, pour le test dans l'app.

    Rapport de sortie 3 de la manette (d'apres les pilotes Linux hid-microsoft et
    xpadneo) : moteurs actifs (bit 0 leger, bit 1 fort, bit 2 gachette droite,
    bit 3 gachette gauche), intensites de 0 a 100 dans l'ordre gachette gauche,
    gachette droite, fort, leger, puis duree et delai en centiemes de seconde et
    nombre de repetitions. Une seule commande est envoyee : la manette s'arrete
    d'elle-meme a la fin de la duree.
    """
    kind = sys.argv[2] if len(sys.argv) > 2 else 'strong'
    lt, rt, strong, weak = {'weak': (0, 0, 0, 60), 'triggers': (50, 50, 0, 0)}.get(kind, (0, 0, 60, 0))
    mask = (1 if weak else 0) | (2 if strong else 0) | (4 if rt else 0) | (8 if lt else 0)
    path = find_hidraw(address())
    if not path:
        print(json.dumps({'ok': False, 'error': 'manette non connectee'}))
        return
    try:
        fd = os.open(path, os.O_WRONLY)
        try:
            os.write(fd, struct.pack('9B', 3, mask, lt, rt, strong, weak, 80, 0, 0))
        finally:
            os.close(fd)
        print(json.dumps({'ok': True}))
    except (OSError, IOError) as e:
        print(json.dumps({'ok': False, 'error': str(e)}))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'status'
    {'status': cmd_status, 'scan': cmd_scan, 'watch': cmd_watch,
     'monitor': cmd_monitor, 'rumble': cmd_rumble}.get(cmd, cmd_status)()
