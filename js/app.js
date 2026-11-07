'use strict';
/* =====================================================================
   App-Zustand: Emulation, lokales Control System, Remote-Systeme,
   Online/Offline, Kanal in Access, Speicherung im Browser.
   ===================================================================== */
const App = (() => {
  const KEY = 'konsolen-trainer.v1';
  const app = {
    root: null, layer: null, scale: 1,
    product: null, local: null, remotes: {}, connId: null, sys: null,
    data: null, saveTimer: null, quotaWarned: false,
  };

  function defaultConns(product) {
    const out = [];
    for (const d of Model.REMOTE_DEFS) if (d.product === product) out.push({ name: d.name, ip1: d.ip1, ip2: d.ip2, reconnect: false });
    if (product === '56mk3' && !out.find((c) => c.ip1 === '192.168.102.60')) out.push({ name: 'Studio 3 mc2 56', ip1: '192.168.102.60', ip2: '192.168.102.61', reconnect: false });
    return out;
  }
  function loadData() {
    const d = U.store.get(KEY);
    app.data = d && d.v === 1 ? d : { v: 1, conns: {}, systems: {}, shared: defaultShared(), help: { done: {} }, firstRun: true, lastProduct: '56mk3' };
    if (!app.data.shared) app.data.shared = defaultShared();
    if (!app.data.help) app.data.help = { done: {} };
  }
  function defaultShared() {
    return { name: 'Shared Folder (Host OS)', type: 'Shared Folder', children: [{ name: 'Backups', type: 'Folder', children: [] }] };
  }

  /* ---------------- Systeme laden ---------------- */
  function getLocal(product) {
    const id = 'local:' + product;
    const packed = app.data.systems[id];
    let sys = null;
    try { if (packed) sys = Model.unpackSystem(packed); } catch (e) { console.warn('Lokales System defekt, neu erstellt', e); }
    return sys || Model.buildLocal(product);
  }
  function getRemote(def) {
    if (app.remotes[def.id]) return app.remotes[def.id];
    const packed = app.data.systems[def.id];
    let sys = null;
    try { if (packed) sys = Model.unpackSystem(packed); } catch (e) { sys = null; }
    if (!sys) sys = Model.buildRemote(def);
    app.remotes[def.id] = sys;
    return sys;
  }

  /* ---------------- Speichern ---------------- */
  function dirty() {
    if (!app.sys) return;
    app.sys._touched = true;
    clearTimeout(app.saveTimer);
    app.saveTimer = setTimeout(save, 900);
  }
  function save() {
    if (!app.data) return;
    try {
      if (app.local) app.data.systems[app.local.id] = Model.packSystem(app.local);
      for (const id in app.remotes) if (app.remotes[id]._touched) app.data.systems[id] = Model.packSystem(app.remotes[id]);
      if (app.product) app.data.conns[app.product] = app.conns;
      const ok = U.store.set(KEY, app.data);
      if (!ok && !app.quotaWarned) { app.quotaWarned = true; UI.msg('Browser-Speicher voll – Änderungen werden ggf. nicht dauerhaft gespeichert.', 8000); }
    } catch (e) { console.warn(e); }
  }
  function resetAll() {
    U.store.del(KEY);
    location.reload();
  }

  /* ---------------- Emulation starten / beenden ---------------- */
  function start(product) {
    app.product = product;
    app.data.lastProduct = product;
    app.local = getLocal(product);
    app.remotes = {};
    app.connId = null;
    app.sys = app.local;
    app.conns = app.data.conns[product] || defaultConns(product);
    ensureAccess();
  }
  function quit() {
    save();
    app.connId = null;
    app.sys = null;
    app.product = null;
  }

  /* ---------------- Verbindung ---------------- */
  const online = () => !!(app.sys && app.sys.kind === 'remote');
  function findDef(ip) { return Model.REMOTE_DEFS.find((d) => d.ip1 === ip || d.ip2 === ip); }
  /** Verbindungsversuch. cb(ok, message) */
  function connect(entry, cb) {
    const ip = (entry.ip1 || '').trim();
    if (app.connId) disconnect(true);
    UI.progress(`Connecting to ${entry.name} (${ip})...`, 1.6, () => {
      const def = findDef(ip) || findDef((entry.ip2 || '').trim());
      if (!def) { cb(false, `No response from host ${ip}. Check the network cabling and TCP/IP settings.`); return; }
      if (def.product !== app.product) {
        const p = Model.PRODUCTS[def.product];
        cb(false, `Connection refused by ${ip}: the system is a ${p.model}${p.variant ? ' (' + p.variant + ')' : ''}. Bitte die Software mit der passenden Emulation starten (Application → Quit → Product Selection).`);
        return;
      }
      const sys = getRemote(def);
      app.connId = def.id;
      entry.status = 'on';
      app.sys = sys;
      // Signalliste synchronisieren (externe Signale)
      app.local.io = U.clone(sys.io);
      app.local.synced = true;
      app.local._sigv = (app.local._sigv || 0) + 1;
      app.local._touched = true;
      ensureAccess();
      cb(true, `Connected to primary host ${def.ip1}`);
      Shell.reload();
      dirty();
    });
  }
  function disconnect(silent) {
    if (!app.connId) return;
    save();
    for (const c of app.conns) c.status = 'off';
    app.connId = null;
    app.sys = app.local;
    ensureAccess();
    if (!silent) { UI.msg('Disconnected – the software is now offline (localhost).'); Shell.reload(); }
  }
  const connectedEntry = () => (app.connId ? app.conns.find((c) => c.status === 'on') : null);

  /* ---------------- Kanal in Access ---------------- */
  function ensureAccess() {
    const s = app.sys;
    if (!s) return;
    if (!s.access || !s.mixer.channels[s.access]) s.access = s.mixer.channels.INP1 ? 'INP1' : Object.keys(s.mixer.channels)[0];
  }
  function ach() { const s = app.sys; return s ? s.mixer.channels[s.access] || null : null; }
  function setAccess(id) {
    const s = app.sys;
    if (!s || !s.mixer.channels[id]) return false;
    if (s.access !== id) { s.prevAccess = s.access; s.access = id; }
    UI.changed(true);
    return true;
  }

  Object.assign(app, { loadData, getLocal, getRemote, dirty, save, resetAll, start, quit, online, connect, disconnect, connectedEntry, ensureAccess, ach, setAccess, findDef, defaultConns, KEY });
  return app;
})();
