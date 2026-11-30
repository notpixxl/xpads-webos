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

  function $(id) { return document.getElementById(id); }

  function bridge(method, params, cb) {
    var b = new PalmServiceBridge();
    b.onservicecallback = function (msg) {
      var r;
      try { r = JSON.parse(msg); } catch (e) { r = { returnValue: false, errorText: 'réponse illisible' }; }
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

  var LEVELS = ['faible', 'moyenne', 'bonne', 'pleine'];
  var MODES = ['alimentation USB', 'piles', 'batterie rechargeable', ''];

  function setPill(el, text, cls) { el.textContent = text; el.className = 'pill' + (cls ? ' ' + cls : ''); }

  function ago(sec) {
    if (sec < 90) { return "à l'instant"; }
    if (sec < 5400) { return 'il y a ' + Math.round(sec / 60) + ' min'; }
    return 'il y a ' + Math.round(sec / 3600) + ' h';
  }

  function render() {
    var s = status;
    if (!s) { setPill($('pill'), 'Service indisponible', 'warn'); return; }

    $('padName').textContent = s.name || (s.address ? 'Manette' : 'Aucune manette choisie');
    $('padAddr').textContent = s.address || 'Utilisez « Choisir une autre manette » pour commencer.';

    var st, cls;
    if (s.connected) { st = 'Connectée'; cls = 'ok'; }
    else if (s.pairing) { st = 'Appairage en cours…'; cls = 'busy'; }
    else if (!s.address) { st = 'Non configurée'; cls = 'warn'; }
    else { st = 'Non connectée'; cls = ''; }
    if (busy) { st = busy; cls = 'busy'; }
    setPill($('pill'), st, cls);
    $('state').textContent = s.connected ? 'Connectée' : (s.pairing ? 'Appairage en cours' :
      (s.paired ? 'Appairée, non connectée' : 'Non appairée'));

    var bars = $('batBars').getElementsByTagName('i'), i;
    var b = s.battery;
    for (i = 0; i < 4; i++) { bars[i].className = (b && i <= b.level) ? 'on' : ''; }
    $('batBars').className = 'bars' + (b && b.level === 0 ? ' low' : '');
    if (!s.connected) { $('batText').textContent = '—'; }
    else if (!b) { $('batText').textContent = 'pas encore annoncée par la manette'; }
    else {
      $('batText').textContent = LEVELS[b.level] + (MODES[b.mode] ? ' · ' + MODES[b.mode] : '') +
        (b.charging ? ' · en charge' : '') + ' (' + ago(b.age) + ')';
    }

    $('autoState').textContent = s.autostart ? (s.daemon ? 'Activée' : 'Activée, service arrêté') : 'Désactivée';
    $('btnAuto').textContent = s.autostart ? 'Désactiver la connexion automatique' : 'Activer la connexion automatique';
    $('navState').textContent = s.nav ? 'Activée (hors jeu)' : 'Désactivée';
    $('btnNav').textContent = s.nav ? 'Désactiver la navigation à la manette' : 'Activer la navigation à la manette';
    $('btnPair').disabled = !s.address || s.connected || s.pairing;
    $('btnTest').disabled = !s.connected;

    var log = (s.pairing || !s.daemonLog.length) ? s.pairLog : s.daemonLog;
    $('log').textContent = log.join('\n');
  }

  function refresh() {
    ctl('status', function (out, r) {
      if (out) { status = out; }
      else if (!status) { $('log').textContent = 'Erreur : ' + (r.errorText || r.stderrString || 'pas de réponse du Homebrew Channel'); }
      render();
    });
  }

  function action(label, args, done) {
    busy = label; render();
    ctl(args, function (out, r) {
      busy = '';
      if (!out || out.ok === false) {
        $('log').textContent = 'Erreur : ' + ((out && out.error) || r.errorText || r.stderrString || 'échec');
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
    var first = $(name).querySelector('.btn:not([disabled])');
    if (first) { first.focus(); }
  }

  // ------------------------------------------------------------ choix de la manette

  function scan() {
    setPill($('choosePill'), 'Recherche (10 s)…', 'busy');
    $('devList').innerHTML = '';
    ctl('scan', function (out) {
      var list = (out && out.devices) || [], i;
      setPill($('choosePill'), list.length ? list.length + ' appareil(s) trouvé(s)' : 'Aucun appareil trouvé', list.length ? 'ok' : 'warn');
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
    small.textContent = d.address + (d.paired ? ' · déjà appairé' : '') + (d.peripheral ? ' · manette / périphérique' : '');
    b.appendChild(small);
    b.onclick = function () {
      action('Enregistrement…', 'set-address ' + shellQuote(d.address) + ' ' + shellQuote(d.name), function () { show('main'); });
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
      if (!NAMED[bit] && bit !== 10 && bit !== 12 && ((s.b >> bit) & 1)) { html += '<span class="key on">bouton ' + (bit + 1) + '</span>'; }
    }
    $('others').innerHTML = html;
    $('axes').textContent = 'G ' + s.lx + ',' + s.ly + '   D ' + s.rx + ',' + s.ry + '\nLT ' + s.lt + '   RT ' + s.rt;
  }

  function startMonitor() {
    stopMonitor(true);
    monitorBuf = '';
    setPill($('testPill'), 'En attente de la manette…', 'busy');
    monitor = bridge('spawn', { command: 'python ' + SVC + '/xpad-helper.py monitor', subscribe: true }, function (r) {
      if (view !== 'test') { return; }
      if (r.event === 'stdoutData') {
        monitorBuf += r.stdoutString || '';
        var lines = monitorBuf.split('\n'), i, s, last = null;
        monitorBuf = lines.pop();
        for (i = 0; i < lines.length; i++) {
          try { s = JSON.parse(lines[i]); } catch (e) { continue; }
          if (s.nodev) { setPill($('testPill'), 'Manette non connectée', 'warn'); }
          else if (s.raw) { $('axes').textContent = 'Format non reconnu : ' + s.raw; }
          else if (s.b !== undefined) { last = s; }
        }
        if (last) { setPill($('testPill'), 'Appuyez sur les boutons', 'ok'); drawState(last); }
      } else if (r.event === 'exit' || r.event === 'close' || r.returnValue === false) {
        // Le flux s'arrete de lui-meme au bout de 2 minutes : on le relance.
        if (monitor) { monitor = null; setTimeout(function () { if (view === 'test') { startMonitor(); } }, 500); }
      }
    });
  }

  function stopMonitor(quiet) {
    if (monitor) { try { monitor.cancel(); } catch (e) {} monitor = null; }
    if (!quiet) { ctl('stop-monitor', function () {}); }
  }

  // ------------------------------------------------------------ evenements

  $('btnPair').onclick = function () { action('Appairage…', 'pair'); };
  $('btnAuto').onclick = function () {
    action('Mise à jour…', status && status.autostart ? 'disable' : 'enable');
  };
  $('btnNav').onclick = function () { action('Mise à jour…', status && status.nav ? 'nav-off' : 'nav-on'); };
  $('btnBt').onclick = function () { action('Redémarrage du Bluetooth…', 'restart-bt'); };
  $('btnChoose').onclick = function () { show('choose'); setPill($('choosePill'), 'Prêt', ''); };
  $('btnChooseBack').onclick = function () { show('main'); };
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

  show('main');
  refresh();
  setInterval(function () { if (view === 'main' && !document.webkitHidden) { refresh(); } }, 2500);
}());
