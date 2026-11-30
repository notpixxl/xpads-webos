/* Manette - interface (ES5, navigateur de webOS 4).
   Toutes les actions passent par le service exec/spawn du Homebrew Channel, qui
   execute en root les scripts du dossier service/. */
(function () {
  'use strict';

  var SVC = '/media/developer/apps/usr/palm/applications/org.homebrew.xpad/service';
  var HB = 'luna://org.webosbrew.hbchannel.service/';
  var view = 'main';
  var status = null;
  var busy = '';            // action en cours cote interface
  var monitor = null;       // flux du test des boutons
  var monitorBuf = '';

  // ------------------------------------------------------------ langues

  var TEXT = {
    fr: {
      rowState: 'État', rowBattery: 'Batterie', rowAuto: 'Connexion automatique', rowNav: 'Navigation à la manette',
      btnPair: 'Appairer et connecter', btnTest: 'Tester les boutons', btnChoose: 'Choisir une autre manette',
      btnBt: 'Redémarrer le Bluetooth', helpTitle: "Mode d'emploi",
      help1: 'Après avoir allumé la télé, ouvrez Moonlight.',
      help2: "Maintenez le bouton d'appairage de la manette jusqu'à ce que le logo clignote vite.",
      help3: 'La manette est appairée et connectée automatiquement ; le logo devient fixe.',
      helpNote: 'Tant que la télé reste allumée, la manette se reconnecte seule avec le bouton Xbox. ' +
        'Le bouton « Appairer et connecter » fait la même chose à la demande, sans ouvrir Moonlight.',
      logTitle: 'Journal', chooseTitle: 'Choisir la manette',
      chooseNote: 'Mettez la manette en mode appairage (logo qui clignote vite), puis lancez la recherche.',
      btnScan: 'Rechercher', back: 'Retour', testTitle: 'Test des boutons',
      rumbleStrong: 'Vibration forte', rumbleWeak: 'Vibration légère', rumbleTrig: 'Vibration des gâchettes',
      rumbleFail: 'Vibration impossible : ', clickL: 'Clic stick G', clickR: 'Clic stick D', view: 'Vue', otherLang: 'English',
      unreadable: 'réponse illisible', levels: ['faible', 'moyenne', 'bonne', 'pleine'],
      modes: ['alimentation USB', 'piles', 'batterie rechargeable', ''],
      justNow: "à l'instant", minAgo: 'il y a {n} min', hoursAgo: 'il y a {n} h',
      noService: 'Service indisponible', pad: 'Manette', noPad: 'Aucune manette choisie',
      noPadHint: 'Utilisez « Choisir une autre manette » pour commencer.',
      connected: 'Connectée', pairingDots: 'Appairage en cours…', notConfigured: 'Non configurée',
      notConnected: 'Non connectée', pairing: 'Appairage en cours', pairedOnly: 'Appairée, non connectée',
      notPaired: 'Non appairée', batUnknown: 'pas encore annoncée par la manette', charging: 'en charge',
      enabled: 'Activée', enabledStopped: 'Activée, service arrêté', disabled: 'Désactivée',
      autoOff: 'Désactiver la connexion automatique', autoOn: 'Activer la connexion automatique',
      navEnabled: 'Activée (hors jeu)', navOff: 'Désactiver la navigation à la manette',
      navOn: 'Activer la navigation à la manette', error: 'Erreur : ',
      noReply: 'pas de réponse du Homebrew Channel', failed: 'échec',
      searching: 'Recherche (10 s)…', found: '{n} appareil(s) trouvé(s)', noneFound: 'Aucun appareil trouvé',
      alreadyPaired: 'déjà appairé', peripheral: 'manette / périphérique', saving: 'Enregistrement…',
      button: 'bouton ', axes: 'G {l}   D {r}', waitingPad: 'En attente de la manette…',
      padOff: 'Manette non connectée', unknownFormat: 'Format non reconnu : ', pressButtons: 'Appuyez sur les boutons',
      doPair: 'Appairage…', updating: 'Mise à jour…', restartingBt: 'Redémarrage du Bluetooth…', ready: 'Prêt'
    },
    en: {
      rowState: 'Status', rowBattery: 'Battery', rowAuto: 'Auto-connect', rowNav: 'Controller navigation',
      btnPair: 'Pair and connect', btnTest: 'Test buttons', btnChoose: 'Choose another controller',
      btnBt: 'Restart Bluetooth', helpTitle: 'How to use',
      help1: 'After turning the TV on, open Moonlight.',
      help2: 'Hold the pairing button of the controller until the logo blinks fast.',
      help3: 'The controller is paired and connected automatically; the logo becomes steady.',
      helpNote: 'While the TV stays on, the controller reconnects by itself with the Xbox button. ' +
        'The "Pair and connect" button does the same on demand, without opening Moonlight.',
      logTitle: 'Log', chooseTitle: 'Choose the controller',
      chooseNote: 'Put the controller in pairing mode (logo blinking fast), then start the search.',
      btnScan: 'Search', back: 'Back', testTitle: 'Button test',
      rumbleStrong: 'Strong rumble', rumbleWeak: 'Light rumble', rumbleTrig: 'Trigger rumble',
      rumbleFail: 'Rumble failed: ', clickL: 'L stick click', clickR: 'R stick click', view: 'View', otherLang: 'Français',
      unreadable: 'unreadable reply', levels: ['low', 'medium', 'good', 'full'],
      modes: ['USB power', 'batteries', 'rechargeable battery', ''],
      justNow: 'just now', minAgo: '{n} min ago', hoursAgo: '{n} h ago',
      noService: 'Service unavailable', pad: 'Controller', noPad: 'No controller chosen',
      noPadHint: 'Use "Choose another controller" to get started.',
      connected: 'Connected', pairingDots: 'Pairing…', notConfigured: 'Not set up',
      notConnected: 'Not connected', pairing: 'Pairing', pairedOnly: 'Paired, not connected',
      notPaired: 'Not paired', batUnknown: 'not reported by the controller yet', charging: 'charging',
      enabled: 'Enabled', enabledStopped: 'Enabled, service stopped', disabled: 'Disabled',
      autoOff: 'Disable auto-connect', autoOn: 'Enable auto-connect',
      navEnabled: 'Enabled (outside games)', navOff: 'Disable controller navigation',
      navOn: 'Enable controller navigation', error: 'Error: ',
      noReply: 'no reply from the Homebrew Channel', failed: 'failed',
      searching: 'Searching (10 s)…', found: '{n} device(s) found', noneFound: 'No device found',
      alreadyPaired: 'already paired', peripheral: 'controller / peripheral', saving: 'Saving…',
      button: 'button ', axes: 'L {l}   R {r}', waitingPad: 'Waiting for the controller…',
      padOff: 'Controller not connected', unknownFormat: 'Unknown format: ', pressButtons: 'Press the buttons',
      doPair: 'Pairing…', updating: 'Updating…', restartingBt: 'Restarting Bluetooth…', ready: 'Ready'
    }
  };

  // Les scripts du service ecrivent leur journal en francais : traduction a l'affichage.
  // Les messages les plus longs d'abord, certains en contenant d'autres.
  var LOG_EN = [
    ['ECHEC: aucune manette configuree', 'FAILED: no controller configured'],
    ['ECHEC: manette non connectee apres', 'FAILED: controller not connected after'],
    ["etat 'connecting' bloque, redemarrage du service Bluetooth", "'connecting' state stuck, restarting the Bluetooth service"],
    ['desappairage bloque, redemarrage du service Bluetooth', 'unpairing stuck, restarting the Bluetooth service'],
    ['connexion bloquee : redemarrage du service Bluetooth', 'connection stuck: restarting the Bluetooth service'],
    ['en attente de la manette en mode appairage (logo qui clignote vite)', 'waiting for the controller in pairing mode (logo blinking fast)'],
    ['manette detectee en mode appairage', 'controller detected in pairing mode'],
    ['CONNECTEE (deja connectee)', 'CONNECTED (already connected)'],
    ['appairage deja en cours', 'pairing already in progress'],
    ['appairage echoue, nouvel essai', 'pairing failed, retrying'],
    ['connexion echouee, nouvel essai', 'connection failed, retrying'],
    ['manette vue, appairage', 'controller found, pairing'],
    ['appairee, connexion', 'paired, connecting'],
    ['demarrage du service', 'service started'],
    ['manette deconnectee', 'controller disconnected'],
    ['manette connectee', 'controller connected'],
    ['desappairage', 'unpairing'],
    ['CONNECTEE', 'CONNECTED'],
    ['manette non connectee', 'controller not connected'],
    ['adresse invalide', 'invalid address'],
    ['commande inconnue', 'unknown command']
  ];

  var lang = '';
  try { lang = window.localStorage.getItem('xpadLang') || ''; } catch (e) { lang = ''; }
  if (lang !== 'fr' && lang !== 'en') {
    lang = /^fr/i.test(String(navigator.language || '')) ? 'fr' : 'en';
  }

  function t(key, n) {
    var s = TEXT[lang][key];
    return (typeof s === 'string' && n !== undefined) ? s.replace('{n}', n) : s;
  }

  function trLog(s) {
    var i;
    s = String(s);
    if (lang !== 'en') { return s; }
    for (i = 0; i < LOG_EN.length; i++) { s = s.split(LOG_EN[i][0]).join(LOG_EN[i][1]); }
    return s;
  }

  function applyLang() {
    var els = document.querySelectorAll('[data-i18n]'), i;
    for (i = 0; i < els.length; i++) { els[i].textContent = t(els[i].getAttribute('data-i18n')); }
    document.documentElement.lang = lang;
    $('btnLang').textContent = t('otherLang');
  }

  function $(id) { return document.getElementById(id); }

  function bridge(method, params, cb) {
    var b = new PalmServiceBridge();
    b.onservicecallback = function (msg) {
      var r;
      try { r = JSON.parse(msg); } catch (e) { r = { returnValue: false, errorText: t('unreadable') }; }
      cb(r);
    };
    b.call(HB + method, JSON.stringify(params));
    return b;
  }

  // Lance une commande de xpad-ctl.sh ; rappelle avec l'objet JSON de sa derniere ligne.
  function ctl(args, cb) {
    bridge('exec', { command: 'sh ' + SVC + '/xpad-ctl.sh ' + args }, function (r) {
      var out = null;
      try {
        var lines = String(r.stdoutString || '').replace(/\s+$/, '').split('\n');
        out = JSON.parse(lines[lines.length - 1]);
      } catch (e) { out = null; }
      cb(out, r);
    });
  }

  function shellQuote(s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; }

  // ------------------------------------------------------------ affichage

  function setPill(el, text, cls) { el.textContent = text; el.className = 'pill' + (cls ? ' ' + cls : ''); }

  function ago(sec) {
    if (sec < 90) { return t('justNow'); }
    if (sec < 5400) { return t('minAgo', Math.round(sec / 60)); }
    return t('hoursAgo', Math.round(sec / 3600));
  }

  function render() {
    var s = status;
    if (!s) { setPill($('pill'), t('noService'), 'warn'); return; }

    $('padName').textContent = s.name || (s.address ? t('pad') : t('noPad'));
    $('padAddr').textContent = s.address || t('noPadHint');

    var st, cls;
    if (s.connected) { st = t('connected'); cls = 'ok'; }
    else if (s.pairing) { st = t('pairingDots'); cls = 'busy'; }
    else if (!s.address) { st = t('notConfigured'); cls = 'warn'; }
    else { st = t('notConnected'); cls = ''; }
    if (busy) { st = busy; cls = 'busy'; }
    setPill($('pill'), st, cls);
    $('state').textContent = s.connected ? t('connected') : (s.pairing ? t('pairing') :
      (s.paired ? t('pairedOnly') : t('notPaired')));

    var bars = $('batBars').getElementsByTagName('i'), i;
    var b = s.battery;
    for (i = 0; i < 4; i++) { bars[i].className = (b && i <= b.level) ? 'on' : ''; }
    $('batBars').className = 'bars' + (b && b.level === 0 ? ' low' : '');
    if (!s.connected) { $('batText').textContent = '—'; }
    else if (!b) { $('batText').textContent = t('batUnknown'); }
    else {
      $('batText').textContent = t('levels')[b.level] + (t('modes')[b.mode] ? ' · ' + t('modes')[b.mode] : '') +
        (b.charging ? ' · ' + t('charging') : '') + ' (' + ago(b.age) + ')';
    }

    $('autoState').textContent = s.autostart ? (s.daemon ? t('enabled') : t('enabledStopped')) : t('disabled');
    $('btnAuto').textContent = s.autostart ? t('autoOff') : t('autoOn');
    $('navState').textContent = s.nav ? t('navEnabled') : t('disabled');
    $('btnNav').textContent = s.nav ? t('navOff') : t('navOn');
    $('btnPair').disabled = !s.address || s.connected || s.pairing;
    $('btnTest').disabled = !s.connected;

    var log = (s.pairing || !s.daemonLog.length) ? s.pairLog : s.daemonLog;
    $('log').textContent = trLog(log.join('\n'));
  }

  function refresh() {
    ctl('status', function (out, r) {
      if (out) { status = out; }
      else if (!status) { $('log').textContent = t('error') + (r.errorText || r.stderrString || t('noReply')); }
      render();
    });
  }

  function action(label, args, done) {
    busy = label; render();
    ctl(args, function (out, r) {
      busy = '';
      if (!out || out.ok === false) {
        $('log').textContent = t('error') + trLog((out && out.error) || r.errorText || r.stderrString || t('failed'));
      }
      if (done) { done(out); }
      refresh();
    });
  }

  // ------------------------------------------------------------ vues

  function show(name) {
    view = name;
    var ids = ['main', 'choose', 'test'], i;
    for (i = 0; i < ids.length; i++) { $(ids[i]).className = 'view' + (ids[i] === name ? '' : ' hidden'); }
    var first = $(name).querySelector('.btn:not([disabled]):not(.lang)');
    if (first) { first.focus(); }
  }

  // ------------------------------------------------------------ choix de la manette

  function scan() {
    setPill($('choosePill'), t('searching'), 'busy');
    $('devList').innerHTML = '';
    ctl('scan', function (out) {
      var list = (out && out.devices) || [], i;
      setPill($('choosePill'), list.length ? t('found', list.length) : t('noneFound'), list.length ? 'ok' : 'warn');
      for (i = 0; i < list.length; i++) { addDevice(list[i]); }
      var first = $('devList').querySelector('.btn');
      if (first) { first.focus(); }
    });
  }

  function addDevice(d) {
    var b = document.createElement('button');
    b.className = 'btn';
    b.textContent = d.name;
    var small = document.createElement('small');
    small.textContent = d.address + (d.paired ? ' · ' + t('alreadyPaired') : '') + (d.peripheral ? ' · ' + t('peripheral') : '');
    b.appendChild(small);
    b.onclick = function () {
      action(t('saving'), 'set-address ' + shellQuote(d.address) + ' ' + shellQuote(d.name), function () { show('main'); });
    };
    $('devList').appendChild(b);
  }

  // ------------------------------------------------------------ test des boutons

  var HAT = { 1: 'U', 2: 'UR', 3: 'R', 4: 'DR', 5: 'D', 6: 'DL', 7: 'L', 8: 'UL' };
  var NAMED = {};   // bits qui ont une case a l'ecran

  function on(el, v) { el.className = el.className.replace(/ on\b/, '') + (v ? ' on' : ''); }

  function drawState(s) {
    var keys = document.querySelectorAll('#test .key[data-bit]'), i, bit;
    for (i = 0; i < keys.length; i++) {
      bit = +keys[i].getAttribute('data-bit');
      NAMED[bit] = 1;
      on(keys[i], (s.b >> bit) & 1);
    }
    on($('kBack'), s.back || ((s.b >> 10) & 1));
    on($('kHome'), s.home || ((s.b >> 12) & 1));
    var h = HAT[s.hat] || '';
    on($('dU'), h.indexOf('U') >= 0); on($('dD'), h.indexOf('D') >= 0);
    on($('dL'), h.indexOf('L') >= 0); on($('dR'), h.indexOf('R') >= 0);
    $('lt').style.width = Math.round(s.lt / 1023 * 100) + '%';
    $('rt').style.width = Math.round(s.rt / 1023 * 100) + '%';
    $('ls').style.left = (s.lx / 65535 * 100) + '%'; $('ls').style.top = (s.ly / 65535 * 100) + '%';
    $('rs').style.left = (s.rx / 65535 * 100) + '%'; $('rs').style.top = (s.ry / 65535 * 100) + '%';

    // Boutons sans case dediee : affiches par numero, pour ne rien masquer.
    var html = '';
    for (bit = 0; bit < 15; bit++) {
      if (!NAMED[bit] && bit !== 10 && bit !== 12 && ((s.b >> bit) & 1)) { html += '<span class="key on">' + t('button') + (bit + 1) + '</span>'; }
    }
    $('others').innerHTML = html;
    $('axes').textContent = t('axes').replace('{l}', s.lx + ',' + s.ly).replace('{r}', s.rx + ',' + s.ry) + '\nLT ' + s.lt + '   RT ' + s.rt;
  }

  function startMonitor() {
    stopMonitor(true);
    monitorBuf = '';
    setPill($('testPill'), t('waitingPad'), 'busy');
    monitor = bridge('spawn', { command: 'python ' + SVC + '/xpad-helper.py monitor', subscribe: true }, function (r) {
      if (view !== 'test') { return; }
      if (r.event === 'stdoutData') {
        monitorBuf += r.stdoutString || '';
        var lines = monitorBuf.split('\n'), i, s, last = null;
        monitorBuf = lines.pop();
        for (i = 0; i < lines.length; i++) {
          try { s = JSON.parse(lines[i]); } catch (e) { continue; }
          if (s.nodev) { setPill($('testPill'), t('padOff'), 'warn'); }
          else if (s.raw) { $('axes').textContent = t('unknownFormat') + s.raw; }
          else if (s.b !== undefined) { last = s; }
        }
        if (last) { setPill($('testPill'), t('pressButtons'), 'ok'); drawState(last); }
      } else if (r.event === 'exit' || r.event === 'close' || r.returnValue === false) {
        // Le flux s'arrete de lui-meme au bout de 2 minutes : on le relance.
        if (monitor) { monitor = null; setTimeout(function () { if (view === 'test') { startMonitor(); } }, 500); }
      }
    });
  }

  // Envoie une courte vibration (0,8 s) ; kind = strong | weak | triggers.
  function rumble(kind) {
    ctl('rumble ' + kind, function (out, r) {
      if (view === 'test' && (!out || out.ok === false)) {
        setPill($('testPill'), t('rumbleFail') + trLog((out && out.error) || r.errorText || r.stderrString || t('failed')), 'warn');
      }
    });
  }

  function stopMonitor(quiet) {
    if (monitor) { try { monitor.cancel(); } catch (e) {} monitor = null; }
    if (!quiet) { ctl('stop-monitor', function () {}); }
  }

  // ------------------------------------------------------------ evenements

  $('btnPair').onclick = function () { action(t('doPair'), 'pair'); };
  $('btnAuto').onclick = function () {
    action(t('updating'), status && status.autostart ? 'disable' : 'enable');
  };
  $('btnNav').onclick = function () { action(t('updating'), status && status.nav ? 'nav-off' : 'nav-on'); };
  $('btnBt').onclick = function () { action(t('restartingBt'), 'restart-bt'); };
  $('btnChoose').onclick = function () { show('choose'); setPill($('choosePill'), t('ready'), ''); };
  $('btnChooseBack').onclick = function () { show('main'); };
  $('btnRumbleStrong').onclick = function () { rumble('strong'); };
  $('btnRumbleWeak').onclick = function () { rumble('weak'); };
  $('btnRumbleTrig').onclick = function () { rumble('triggers'); };
  $('btnLang').onclick = function () {
    lang = lang === 'fr' ? 'en' : 'fr';
    try { window.localStorage.setItem('xpadLang', lang); } catch (e) {}
    applyLang();
    render();
  };
  $('btnScan').onclick = scan;
  $('btnTest').onclick = function () { show('test'); startMonitor(); };
  $('btnTestBack').onclick = function () { stopMonitor(); show('main'); };

  // Navigation a la telecommande : fleches = bouton precedent / suivant.
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === 461 || k === 27) {                       // Retour
      if (view !== 'main') { e.preventDefault(); if (view === 'test') { stopMonitor(); } show('main'); }
      else if (window.PalmSystem && window.PalmSystem.platformBack) { window.PalmSystem.platformBack(); }
      return;
    }
    if (k < 37 || k > 40) { return; }
    var btns = [].slice.call($(view).querySelectorAll('.btn:not([disabled])'));
    if (!btns.length) { return; }
    var i = btns.indexOf(document.activeElement);
    i = (k === 37 || k === 38) ? i - 1 : i + 1;
    if (i < 0) { i = btns.length - 1; }
    if (i >= btns.length) { i = 0; }
    btns[i].focus();
    e.preventDefault();
  });

  document.addEventListener('webkitvisibilitychange', function () {
    if (document.webkitHidden && view === 'test') { stopMonitor(); show('main'); }
  });

  applyLang();
  show('main');
  refresh();
  setInterval(function () { if (view === 'main' && !document.webkitHidden) { refresh(); } }, 2500);
}());
