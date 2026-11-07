'use strict';
/* =====================================================================
   Start: Produktauswahl, Bootvorgang, Connection-Fenster, Info,
   Updater-Utility (Simulation).
   ===================================================================== */
const Startup = (() => {
  const { h, icon } = U;

  /* ---------------- Produktauswahl ---------------- */
  const TREE = [
    { label: 'Mixing Console', open: true, kids: [
      { label: 'mc² 36', kids: [
        { label: 'mc² 36 MK2', kids: [{ label: '16 Faders', key: '36mk2-16' }, { label: '32 Faders', key: '36mk2-32' }, { label: '48 Faders', key: '36mk2-48' }] },
        { label: 'mc² 36 MK2 xp', kids: [{ label: '16 Faders', key: '36xp-16' }, { label: '32 Faders', key: '36xp-32' }, { label: '48 Faders', key: '36xp-48' }] },
      ] },
      { label: 'mc² 56', open: true, kids: [{ label: 'mc² 56 MK3', key: '56mk3' }] },
      { label: 'mc² 96', kids: [{ label: 'mc² 96', key: '96' }, { label: 'mc² 96 Xtra', key: '96x' }] },
    ] },
    { label: 'Utility Programs', kids: [{ label: 'Updater', key: 'util:updater' }, { label: 'Image Creator', key: 'util:image' }] },
  ];
  let selKey = null;

  function clearScreen() {
    App.root.querySelectorAll('.win, .desk').forEach((x) => x.remove());
    App.layer.querySelectorAll('.fwin, .modal-bg, .menu, .menu-catcher').forEach((x) => x.remove());
  }
  function productSelection() {
    clearScreen();
    UI.clearScope('global'); UI.clearScope('page');
    selKey = selKey || App.data.lastProduct || '56mk3';
    const desk = h('div', { class: 'desk' });
    App.root.prepend(desk);
    const tree = h('div', { class: 'ps-tree' });
    const openState = new Map();
    const isOpen = (n, path) => (openState.has(path) ? openState.get(path) : !!n.open || containsSel(n));
    const containsSel = (n) => (n.key === selKey) || (n.kids || []).some(containsSel);
    const render = () => {
      tree.textContent = '';
      const walk = (nodes, depth, path) => {
        nodes.forEach((n, i) => {
          const p = path + '/' + i;
          const row = h('div', { class: 'ps-row' + (n.key && n.key === selKey ? ' sel' : '') });
          row.style.paddingLeft = 18 + depth * 24 + 'px';
          if (n.kids) row.append(h('span', { class: 'ps-arr' + (isOpen(n, p) ? ' open' : '') }, icon('sright')));
          else row.append(h('span', { class: 'ps-arr' }));
          row.append(h('span', {}, n.label));
          row.addEventListener('click', () => { if (n.kids) openState.set(p, !isOpen(n, p)); else selKey = n.key; render(); });
          row.addEventListener('dblclick', () => { if (n.key) { selKey = n.key; startSel(); } });
          tree.append(row);
          if (n.kids && isOpen(n, p)) walk(n.kids, depth + 1, p);
        });
      };
      walk(TREE, 0, '');
    };
    render();
    let leaving = false;
    const startSel = () => {
      if (!selKey) return;
      if (selKey === 'util:updater') { leaving = true; win.close(); updater(); return; }
      if (selKey === 'util:image') { UI.alert('Image Creator erstellt Abbilder des Systems und der Benutzerdaten zur Wiederherstellung.\n\nIn diesem Trainer ist das Werkzeug nicht simuliert.', { title: 'Image Creator' }); return; }
      leaving = true;
      win.close();
      boot(selKey);
    };
    const win = UI.fwin({
      id: 'product-selection', title: 'Product Selection', w: 470, h: 700, cls: 'pswin', x: 725, y: 160,
      onClose: () => { if (!leaving) shutdown(); },
      build: () => h('div', { class: 'ps' }, tree, h('div', { class: 'ps-foot' }, UI.btn('Start', { cls: 'ps-start', click: startSel }))),
    });
    if (App.data.firstRun) welcome();
  }
  function welcome() {
    App.data.firstRun = false;
    App.save();
    UI.dialog('Willkommen im Konsolen-Trainer', h('div', { class: 'dlg-msg' },
      'Dies ist ein inoffizieller Übungs-Simulator, der das Bedienkonzept der Remote-Software für mc²-Mischpulte nachbildet – zum Kennenlernen und Ausprobieren ohne echte Hardware.\n\n',
      h('b', {}, 'So geht’s los:'), '\n1. Wähle im Fenster „Product Selection“ eine Konsole (empfohlen: mc² 56 MK3) und klicke auf Start.\n2. Das Programm startet – wie das Original – offline (localhost).\n3. Über Settings → Connection kannst du dich mit einem simulierten Studio verbinden. Dann laufen Pegel und Meter.\n4. Unter „?“ → Lernhilfe (oder F1) findest du Übungen mit automatischer Erfolgskontrolle.\n\n',
      h('span', { class: 'hint' }, 'Hinweis: Nicht mit der Lawo AG verbunden. Alle Marken gehören ihren Inhabern. Alle Daten bleiben lokal in deinem Browser.')),
    [{ label: 'Los geht’s', cls: 'primary' }], { w: 760 });
  }
  function shutdown() {
    clearScreen();
    const desk = h('div', { class: 'desk off' }, h('div', { class: 'off-box' },
      h('div', { class: 'off-t' }, 'Virtuelle Maschine wird heruntergefahren …'),
      h('div', { class: 'sb-prog boot-prog' }, h('div'))));
    App.root.prepend(desk);
    const bar = desk.querySelector('.boot-prog > div');
    let p = 0;
    const iv = setInterval(() => {
      p += 0.05; bar.style.width = Math.min(100, p * 100) + '%';
      if (p >= 1) {
        clearInterval(iv);
        desk.querySelector('.off-box').replaceChildren(h('div', { class: 'off-t' }, 'Die virtuelle Maschine wurde beendet.'), UI.btn('Neu starten', { cls: 'ps-start', click: () => productSelection() }));
      }
    }, 60);
  }

  /* ---------------- Bootvorgang ---------------- */
  function boot(product) {
    clearScreen();
    const p = Model.PRODUCTS[product];
    const lines = ['Starting virtual machine ...', 'Loading kernel ...', 'Mounting config_share ... ok', 'Mounting user_share ... ok', 'Starting control system emulation (' + p.model + (p.variant ? ' ' + p.variant : '') + ') ...', 'Loading warm start data ...', 'Starting GUI ...'];
    const log = h('div', { class: 'boot-log' });
    const bar = h('div');
    const desk = h('div', { class: 'desk boot' }, h('div', { class: 'boot-box' }, h('div', { class: 'boot-title' }, 'Konsolen-Trainer ' + Model.SW_VERSION), log, h('div', { class: 'sb-prog boot-prog' }, bar)));
    App.root.prepend(desk);
    let i = 0;
    const iv = setInterval(() => {
      if (i < lines.length) { log.append(h('div', {}, lines[i])); bar.style.width = ((i + 1) / lines.length) * 100 + '%'; i++; return; }
      clearInterval(iv);
      desk.remove();
      launch(product);
    }, 260);
  }
  function launch(product) {
    App.start(product);
    Shell.build();
    Shell.go('signal-list');
    App.save();
    UI.msg('Warm start data loaded. The emulation is running offline (localhost).', 6000);
    // automatisch verbinden, falls "Reconnect" aktiv
    const auto = App.conns.find((c) => c.reconnect);
    if (auto) setTimeout(() => App.connect(auto, (ok, msg) => UI.msg(msg, 6000)), 600);
    else if (!(App.data.hints && App.data.hints.connect)) {
      App.data.hints = Object.assign(App.data.hints || {}, { connect: true });
      setTimeout(() => {
        UI.dialog('Offline gestartet', h('div', { class: 'dlg-msg' },
          'Die Emulation läuft jetzt offline auf dem „Local Control System“ (localhost). Wie beim Original enthält die Signal List offline noch keine externen Signale (rote Fehler-Symbole), und es gibt kein Audio.\n\n',
          'Tipp: Öffne Settings → Connection, klicke mit der rechten Maustaste auf „Studio 1 mc2 56“ und wähle Connect. Danach siehst du die laufende Produktion mit Pegeln.'),
        [{ label: 'Connection öffnen', cls: 'primary', action: () => { setTimeout(connectionWin, 50); } }, { label: 'Offline bleiben' }], { w: 700 });
      }, 700);
    }
  }

  /* ---------------- Connection-Fenster ---------------- */
  function connectionWin() {
    let sel = 0;
    UI.fwin({
      id: 'connection', title: 'Connection', w: 820, cls: 'connwin',
      build: (win) => {
        const body = h('tbody');
        const table = h('table', { class: 'tbl conn-tbl' },
          h('thead', {}, h('tr', {}, h('th', { style: { width: '30%' } }, 'Name'), h('th', {}, 'Primary IP'), h('th', {}, 'Secondary IP'), h('th', { style: { width: '80px' } }, 'Status'), h('th', { style: { width: '110px' } }, 'Reconnect'))),
          body);
        const render = () => {
          body.textContent = '';
          App.conns.forEach((c, i) => {
            const on = App.connId && c.status === 'on';
            const ed = (k) => UI.editText({ cls: 'cell-ed', get: () => c[k], set: (v) => { c[k] = v; App.dirty(); }, max: 40 });
            const rc = h('div', { class: 'chkbox' + (c.reconnect ? ' on' : '') }, c.reconnect ? icon('check') : null);
            rc.addEventListener('click', (e) => { e.stopPropagation(); c.reconnect = !c.reconnect; App.dirty(); render(); });
            const tr = h('tr', { class: i === sel ? 'sel' : '' },
              h('td', {}, ed('name')), h('td', {}, ed('ip1')), h('td', {}, ed('ip2')),
              h('td', {}, h('span', { class: 'cstat' + (on ? ' on' : ''), 'data-tip': on ? 'plugged in (online)' : 'unplugged' }, icon(on ? 'cloud' : 'cloudOff'))),
              h('td', {}, rc));
            tr.addEventListener('mousedown', () => { sel = i; render(); });
            tr.addEventListener('contextmenu', (e) => {
              e.preventDefault(); sel = i; render();
              UI.ctx(e, [
                { label: 'Connect', dis: on, action: () => UI.confirm(`Connect to ${c.name} (${c.ip1})?\n\nThe software goes online – all changes take immediate effect on the system!`, () => App.connect(c, (ok, msg) => { if (!ok) UI.alert(msg, { title: 'Connection failed' }); else UI.msg(msg, 6000); render(); }), { title: 'Connect' }) },
                { label: 'Disconnect', dis: !on, action: () => UI.confirm(`Disconnect from ${c.name}?`, () => { App.disconnect(); render(); }, { title: 'Disconnect' }) },
                { label: 'Delete', dis: on, action: () => { App.conns.splice(i, 1); sel = Math.max(0, sel - 1); App.dirty(); render(); } },
              ]);
            });
            body.append(tr);
          });
        };
        render();
        UI.bind(() => { const k = App.connId + '|' + App.conns.length; if (body._k !== k) { body._k = k; render(); } });
        const add = UI.btn('New', { cls: 'conn-new', click: () => {
          let n = 1; while (App.conns.find((c) => c.name === 'New Host ' + n)) n++;
          App.conns.push({ name: 'New Host ' + n, ip1: '192.168.102.', ip2: '', reconnect: false });
          sel = App.conns.length - 1; App.dirty(); render();
        } });
        return h('div', { class: 'conn' }, h('div', { class: 'scroll conn-list' }, table), h('div', { class: 'conn-foot' }, add),
          h('div', { class: 'hint' }, 'Rechtsklick auf einen Eintrag → Connect / Disconnect / Delete. Name und IP-Adressen per Klick bearbeiten (Enter bestätigt).'));
      },
    });
  }

  /* ---------------- Info ---------------- */
  function info() {
    UI.dialog('Info', h('div', { class: 'dlg-msg' },
      h('b', {}, 'Konsolen-Trainer ' + Model.SW_VERSION + ' (Simulation)'), '\n',
      'Emulation: ' + (App.product ? Model.PRODUCTS[App.product].model + ' ' + Model.PRODUCTS[App.product].variant : '–') + '\n',
      'Status: ' + (App.online() ? 'online – ' + App.sys.name + ' (' + App.sys.ip1 + ')' : 'offline – localhost') + '\n\n',
      'Inoffizieller Lern-Simulator, der das Bedienkonzept einer Remote-Software für Broadcast-Mischpulte nachbildet. Kein Produkt der Lawo AG und nicht mit ihr verbunden. Marken- und Produktnamen gehören ihren jeweiligen Inhabern.\n\n',
      'Alle Daten (Produktionen, Snapshots, Presets) werden nur lokal in diesem Browser gespeichert.'),
    [{ label: 'Trainer zurücksetzen …', action: () => { UI.confirm('Alle gespeicherten Trainer-Daten löschen und neu starten?', () => App.resetAll(), { title: 'Zurücksetzen' }); } }, { label: 'OK', cls: 'primary' }], { w: 720 });
  }

  /* ---------------- Updater (Simulation) ---------------- */
  function updater() {
    clearScreen();
    App.root.prepend(h('div', { class: 'desk' }));
    let remote = null;
    const logEl = h('div', { class: 'upd-log scroll' });
    const log = (t) => { logEl.append(h('div', {}, t)); logEl.scrollTop = 1e6; };
    const ipIn = h('input', { class: 'txt', value: '192.168.102.56' });
    const infoEl = h('div', { class: 'upd-info hint' }, 'Not connected.');
    const backups = () => (App.data.backups = App.data.backups || []);
    const step = (n, title, ...kids) => h('div', { class: 'upd-step' }, h('div', { class: 'upd-h' }, `${n} - ${title}`), ...kids);
    UI.fwin({
      id: 'updater', title: 'Updater', w: 760, cls: 'updwin', onClose: () => productSelection(),
      build: () => h('div', { class: 'upd' },
        step(1, 'Select Remote System', h('div', { class: 'row' }, ipIn, UI.btn('Connect', { click: () => {
          const def = App.findDef(ipIn.value.trim());
          log(`INFO: connecting to ${ipIn.value.trim()} ...`);
          setTimeout(() => {
            if (!def) { remote = null; infoEl.textContent = 'Not connected.'; log('ERROR: Could not connect'); return; }
            remote = def; const p = Model.PRODUCTS[def.product];
            infoEl.textContent = `${def.name} – ${p.model} – software ${Model.SW_VERSION} – primary ${def.ip1}`;
            log('DETAIL: connected, system information received');
          }, 700);
        } })), infoEl),
        step(2, 'Backup Data', UI.btn('Backup', { click: () => {
          if (!remote) return UI.alert('Please connect to a system first.');
          UI.prompt('Backup file name', `${remote.id}_backup_${U.stamp().slice(0, 8).replace(/-/g, '')}`, (name) => {
            if (!name) return;
            log('INFO: backup of data flashcard started ...');
            setTimeout(() => { backups().push({ name, sys: remote.id, date: U.stamp(), data: App.data.systems[remote.id] || null }); App.save(); log('DETAIL: Backup operation done'); }, 1200);
          });
        } })),
        step(3, 'Update System', UI.btn('Update', { click: () => {
          if (!remote) return UI.alert('Please connect to a system first.');
          UI.confirm(`Update ${remote.name} to version ${Model.SW_VERSION}?`, () => {
            const msgs = ['INFO: uploading software package ...', 'INFO: upload complete', 'INFO: updating system flashcard ...', 'INFO: validating ...', 'DETAIL: update successful, rebooting system', 'ERROR: Could not connect', 'ERROR: Update failed, remote aborted'];
            msgs.forEach((m, i) => setTimeout(() => log(m), 500 * (i + 1)));
            setTimeout(() => log('(Die letzten ERROR-Zeilen entstehen durch den Neustart und sind normal.)'), 500 * (msgs.length + 1));
          });
        } })),
        step(4, 'Restore Data', UI.btn('Restore', { click: () => {
          if (!remote) return UI.alert('Please connect to a system first.');
          const list = backups().filter((b) => b.sys === remote.id);
          UI.pick('Select backup file', list.map((b) => ({ label: b.name, sub: b.date, b })), (it) => {
            UI.confirm('This overwrites ALL user data on the data flashcard (productions, configuration). Continue?', () => {
              log('INFO: restore started ...');
              setTimeout(() => {
                if (it.b.data) App.data.systems[remote.id] = it.b.data; else delete App.data.systems[remote.id];
                U.store.set(App.KEY, App.data);
                log('DETAIL: Restore operation done');
              }, 1200);
            });
          }, { empty: 'Keine Backups für dieses System vorhanden.' });
        } })),
        h('div', { class: 'upd-h' }, 'Log'), logEl),
    });
  }

  return { productSelection, boot, launch, connectionWin, info, updater, welcome };
})();
