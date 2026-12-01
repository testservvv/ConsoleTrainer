'use strict';
/* =====================================================================
   Shell: Programmfenster (Titel, Menüleiste), Kopfzeile, Statusleiste,
   Seitenverwaltung inkl. Verlauf, Central Metering, Tastenkürzel.
   ===================================================================== */
const Pages = {};
const Shell = (() => {
  const { h, icon } = U;
  const GROUPS = [
    { key: 'signals', label: 'Signals', sc: 'Ctrl+1', n: 1, pages: ['signal-list'] },
    { key: 'buses', label: 'Buses', sc: 'Ctrl+2', n: 2, pages: ['bus-assign', 'buses-reverse', 'automix', 'vca-map'] },
    { key: 'channel', label: 'Channel', sc: 'Ctrl+3', n: 3, pages: ['main-display', 'channel-config'] },
    { key: 'metering', label: 'Metering', sc: 'Ctrl+4', n: 4, pages: ['metering-1', 'metering-2', 'metering-3', 'metering-4', 'main-faders'] },
    { key: 'system', label: 'System', sc: 'Ctrl+5', n: 5, pages: ['system-settings', 'dsp-config', 'custom-functions', 'command-triggers'] },
    { key: 'snapshots', label: 'Snapshots', sc: 'Ctrl+6', n: 6, pages: ['snapshot-list', 'cuelist', 'trim-sets', 'iso-sets', 'fade-sets'] },
    { key: 'production', label: 'Production', sc: 'Ctrl+8', n: 8, pages: ['production-list', 'file-transfer'] },
    { key: 'extra', label: 'Extra Buttons', pages: ['extra-buttons'] },
    { key: 'monitoring', label: 'Monitoring Panel', pages: ['monitoring-panel'] },
    { key: 'strip', label: 'Strip Assign', sc: 'Ctrl+9', n: 9, pages: ['strip-assign', 'strip-faders'] },
  ];
  const NO_CMETER = new Set(['strip-assign', 'strip-faders', 'metering-1', 'metering-2', 'metering-3', 'metering-4', 'main-faders', 'monitoring-panel']);
  const st = { page: null, hist: [], hi: -1, els: {} };

  /* ---------------- Aufbau ---------------- */
  function build() {
    const root = App.root;
    root.querySelectorAll('.win, .desk').forEach((x) => x.remove());
    UI.clearScope('global');
    const prod = Model.PRODUCTS[App.product];
    const win = h('div', { class: 'win' });
    // Titelleiste
    const title = h('div', { class: 'titlebar' },
      h('div', { class: 'tb-title' }, `Konsolen-Trainer – ${prod.title}`),
      h('div', { class: 'tb-tag' }, 'Simulation'),
      h('div', { class: 'tb-ico', 'data-tip': 'Maximize (Vollbild umschalten)', onclick: () => { try { const pr = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (pr && pr.catch) pr.catch(() => UI.msg('Vollbild ist in dieser Umgebung nicht verfügbar.')); } catch (e) { UI.msg('Vollbild ist in dieser Umgebung nicht verfügbar.'); } } }, icon('max')),
      h('div', { class: 'tb-ico', 'data-tip': 'Close (Application → Quit)', onclick: () => quitAsk() }, icon('close')));
    // Menüleiste
    const mb = h('div', { class: 'menubar' });
    const mItem = (label, items) => {
      const it = h('div', { class: 'mb-item' }, label);
      it.addEventListener('click', () => {
        const r = UI.rectApp(it);
        UI.menu({ x: r.x, y: r.y + r.h + 2 }, typeof items === 'function' ? items() : items);
        it.classList.add('open');
      });
      mb.append(it);
    };
    mItem('Page', pageMenuItems);
    mItem('Window', () => [{ label: 'Access/Assign', sc: 'Ctrl+Q', action: () => AccessAssign.toggle() }]);
    mItem('Settings', () => [{ label: 'Connection', action: () => Startup.connectionWin() }]);
    mItem('Application', () => [{ label: 'Quit', action: () => quitAsk() }]);
    mItem('?', () => [{ label: 'Info', action: () => Startup.info() }, { sep: true }, { label: 'Lernhilfe & Übungen (Trainer)', sc: 'F1', action: () => Help.open() }, { label: 'Tastenkürzel (Trainer)', action: () => Help.open('keys') }]);
    const gui = h('div', { class: 'gui' });
    const hdr = UI.inScope('global', header);
    const content = h('div', { class: 'content' });
    const pageEl = h('div', { class: 'page' });
    const cm = h('div', { class: 'cmeter' });
    content.append(pageEl, cm);
    const sb = UI.inScope('global', statusbar);
    gui.append(hdr, content, sb);
    win.append(title, mb, gui);
    root.prepend(win);
    st.els = { win, pageEl, cm, content };
    UI.inScope('global', () => {
      UI.bind(() => {
        const show = App.sys && App.sys.mixer.sys.centralMetering && !NO_CMETER.has(st.page);
        cm.style.display = show ? '' : 'none';
        if (show) buildCMeter();
      });
    });
  }
  function reload() {
    if (!App.sys) return;
    build();
    st.hist = st.hist.filter((p) => Pages[p]);
    render(st.page || 'signal-list');
    UI.changed(true);
  }

  /* ---------------- Kopfzeile ---------------- */
  function header() {
    const logo = h('div', { class: 'logo', 'data-tip': 'Trainer-Logo: Klick setzt einen Zeitstempel ins System-Logfile', html: U.I.logo });
    logo.addEventListener('click', () => { App.sys.log.push(U.stamp() + ' --- user time stamp ---'); UI.msg('Time stamp written to system logfile.'); });
    const pageBtn = h('div', { class: 'pagebtn' }, icon('menu'), h('span', { class: 'pb-t' }));
    pageBtn.addEventListener('click', () => { const r = UI.rectApp(pageBtn); UI.menu({ x: r.x, y: r.y + r.h + 4 }, pageMenuItems()); });
    UI.bind(() => { const t = Pages[st.page] ? Pages[st.page].title : ''; const sp = pageBtn.querySelector('.pb-t'); if (sp.textContent !== t) sp.textContent = t; });
    const prev = h('div', { class: 'navbtn', 'data-tip': 'Previous page (Alt+←)' }, icon('left'));
    const next = h('div', { class: 'navbtn', 'data-tip': 'Next page (Alt+→)' }, icon('right'));
    prev.addEventListener('click', back); next.addEventListener('click', fwd);
    UI.bind(() => { prev.classList.toggle('dis', st.hi <= 0); next.classList.toggle('dis', st.hi >= st.hist.length - 1); });
    // Kanal in Access
    const accSys = h('div', { class: 'acc-sys' }, h('span', { class: 'acc-n' }), h('span', { class: 'acc-err' }, icon('err')));
    const accLbl = UI.editText({ cls: 'acc-lbl', get: () => (App.ach() ? App.ach().label : ''), set: (v) => { const c = App.ach(); if (c) c.label = v; }, placeholder: '', max: 16 });
    const acc = h('div', { class: 'accbox' }, accSys, accLbl);
    acc.dataset.tip = 'Channel in access: system name and user label (click label to edit)';
    UI.bind(() => {
      const c = App.ach();
      const n = c ? `${c.type} ${c.num}` : '';
      const sp = accSys.firstChild; if (sp.textContent !== n) sp.textContent = n;
      acc.classList.toggle('err', !App.online());
    });
    // Headline
    const head = h('div', { class: 'headline' });
    head.addEventListener('click', () => headlineMenu(head));
    const right = h('div', { class: 'hdr-right' },
      h('b', {}, 'Active Production'), h('span', { class: 'hr-p' }),
      h('b', {}, 'Last Snapshot'), h('span', { class: 'hr-s' }));
    UI.bind(() => {
      const s = App.sys;
      right.querySelector('.hr-p').textContent = s ? s.activeProd : '';
      right.querySelector('.hr-s').textContent = s ? s.lastSnap : '';
    });
    return h('div', { class: 'hdr' }, logo, pageBtn, prev, next, acc, head, right);
  }
  function headlineText() {
    const S = App.sys.mixer.sys;
    if (S.headline === 'loudness') {
      const L = Engine.loudness();
      return App.online() && S.loudCh ? `${L.int <= -139 ? '-105.0' : L.int.toFixed(1)} LU` : '-- LU';
    }
    if (S.headline === 'tc' || S.headline === 'tcoff') return Engine.tc();
    const d = new Date();
    return `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}:${U.pad(d.getSeconds())}`;
  }
  function headlineMenu(anchor) {
    const S = App.sys.mixer.sys;
    const sums = Model.chList(App.sys.mixer).filter((c) => c.type === 'SUM' || c.type === 'GRP');
    const r = UI.rectApp(anchor);
    UI.menu({ x: r.x + r.w / 2 - 160, y: r.y + r.h + 6 }, [
      { label: 'Timecode display', sub: [
        { label: 'Local Time', check: S.headline === 'time', action: () => { S.headline = 'time'; } },
        { label: 'Timecode', check: S.headline === 'tc', action: () => { S.headline = 'tc'; } },
        { label: 'Offset Timecode', check: S.headline === 'tcoff', action: () => { S.headline = 'tcoff'; } },
      ] },
      { label: 'Loudness metering display', sub: [
        { label: 'Show loudness in headline', check: S.headline === 'loudness', action: () => { S.headline = 'loudness'; } },
        { sep: true },
        ...sums.map((c) => ({ label: `${Model.chName(c)}  ${c.label}`, check: S.loudCh === c.id, action: () => { S.loudCh = c.id; Engine.resetLoudness(); } })),
        { sep: true },
        { label: S.loudRun ? 'Stop measurement' : 'Start measurement', action: () => { S.loudRun = !S.loudRun; } },
        { label: 'Reset measurement', action: () => Engine.resetLoudness() },
      ] },
    ]);
  }

  /* ---------------- Statusleiste ---------------- */
  function statusbar() {
    const left = h('div', { class: 'sb-left' });
    const cue = h('div', { class: 'sb-cue' });
    const prog = h('div', { class: 'sb-prog' }, h('div'));
    const plug = h('div', { class: 'sb-ic' }, icon('plug'));
    const core = h('div', { class: 'sb-ic core' }, icon('core'));
    const cloud = h('div', { class: 'sb-ic cloud' }, icon('cloud'));
    plug._tip = () => 'Plug-in server: not configured';
    core._tip = () => (App.online() ? 'Core: DSP connected and running' : 'Core: not connected (offline emulation)');
    cloud._tip = () => (App.online() ? `Connected to primary host ${App.sys.ip1}` : 'Connected to primary host localhost');
    for (const x of [plug, core, cloud]) x.dataset.tip = '1';
    UI.bind(() => {
      const on = App.online();
      core.style.display = on ? '' : 'none';
      plug.style.display = on ? '' : 'none';
      cloud.classList.toggle('on', on);
      prog.firstChild.style.width = UI.status.prog * 100 + '%';
      // Cuelist-Anzeige
      const m = App.sys.mixer, cl = m.cuelists[m.curCuelist];
      if (cl && cl.cues.length) {
        const nm = (i) => (cl.cues[i] ? cl.cues[i].snap : '');
        cue.textContent = `${nm(m.cuePos - 1)} / ${nm(m.cuePos)} / ${nm(m.cuePos + 1)}`;
      } else cue.textContent = ' / / ';
    });
    return h('div', { class: 'statusbar' }, left, cue, prog, h('div', { class: 'sb-icons' }, plug, core, cloud));
  }
  function statusLeftText() {
    if (UI.status.text) return UI.status.text;
    const S = App.sys.mixer.sys;
    if (S.headline === 'loudness') { const d = new Date(); return `Local Time: ${U.pad(d.getHours())}:${U.pad(d.getMinutes())}:${U.pad(d.getSeconds())}`; }
    const c = App.sys.mixer.channels[S.loudCh];
    if (!c || !App.online()) return 'No Loudness Metering Channel.';
    const L = Engine.loudness();
    return `${c.label || Model.chName(c)} / ${Model.chName(c)}: ${L.int <= -139 ? '-105.0' : L.int.toFixed(1)} LU`;
  }

  /* ---------------- Central Metering ---------------- */
  let cmKey = '';
  function mainStripChannels() {
    const p = Model.PRODUCTS[App.product], d = App.sys.mixer.desk;
    const out = [];
    for (let i = p.strips; i < p.strips + p.main; i++) { const s = d.banks[d.bank][i]; out.push(s ? s[d.layer[i] || 0] : null); }
    return out;
  }
  function buildCMeter() {
    const chs = mainStripChannels();
    const m = App.sys.mixer;
    const key = chs.join(',') + '|' + chs.map((id) => (id && m.channels[id] ? m.channels[id].label + m.channels[id].fmt + m.channels[id].color : '')).join(',') + App.sys.id;
    if (key === cmKey && st.els.cm.childElementCount) return;
    cmKey = key;
    const cm = st.els.cm;
    cm.textContent = '';
    for (const id of chs) {
      const c = id ? m.channels[id] : null;
      const cell = h('div', { class: 'cm-cell t-' + (c ? Model.TYPE_INFO[c.type].tint : 'none') + (c && c.fmt !== 'mono' ? ' wide' : '') });
      if (c) {
        cell.append(W.chMeter(() => id, { scale: 'compact', point: 'Post Fader' }));
        cell.append(h('div', { class: 'cm-lbl', style: c.color ? { boxShadow: `inset 0 3px 0 ${c.color}` } : {} }, c.label || Model.chName(c)));
        cell.addEventListener('click', () => App.setAccess(id));
      } else {
        cell.append(W.meter({ ch: () => null, legs: () => ['M'], scale: 'compact', ctx: false }), h('div', { class: 'cm-lbl' }, ''));
      }
      cm.append(cell);
    }
  }

  /* ---------------- Seitenmenü & Navigation ---------------- */
  function pageMenuItems() {
    return GROUPS.map((g) => {
      if (g.pages.length === 1) return { label: g.label, sc: g.sc, action: () => go(g.pages[0]) };
      return { label: g.label, sc: g.sc, sub: g.pages.filter((p) => Pages[p]).map((p) => ({ label: Pages[p].title, check: st.page === p ? true : undefined, action: () => go(p) })) };
    });
  }
  function render(id) {
    if (!Pages[id]) id = 'signal-list';
    st.page = id;
    UI.closeMenus(0);
    UI.clearScope('page');
    const pe = st.els.pageEl;
    pe.textContent = '';
    pe.className = 'page pg-' + id;
    const root = h('div', { class: 'pgroot' });
    pe.append(root);
    UI.inScope('page', () => Pages[id].render(root));
    UI.changed(true);
    if (typeof Help !== 'undefined') Help.visited(id);
  }
  function go(id, noHist) {
    if (!Pages[id]) return;
    if (!noHist) {
      st.hist = st.hist.slice(0, st.hi + 1);
      if (st.hist[st.hist.length - 1] !== id) st.hist.push(id);
      if (st.hist.length > 16) st.hist.shift();
      st.hi = st.hist.length - 1;
    }
    render(id);
  }
  function back() { if (st.hi > 0) { st.hi--; render(st.hist[st.hi]); } }
  function fwd() { if (st.hi < st.hist.length - 1) { st.hi++; render(st.hist[st.hi]); } }
  function cycle(n) {
    const g = GROUPS.find((x) => x.n === n);
    if (!g) return;
    const list = g.pages.filter((p) => Pages[p]);
    const i = list.indexOf(st.page);
    go(list[(i + 1) % list.length]);
  }
  function quitAsk() {
    UI.confirm('Close the current emulation and return to the Product Selection?', () => {
      AccessAssign.close();
      Help.close();
      App.quit();
      Startup.productSelection();
    }, { title: 'Quit' });
  }

  /* ---------------- Tastatur ---------------- */
  function onKey(e) {
    if (!App.sys || !st.els.win || !st.els.win.isConnected) return;
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea';
    if (e.key === 'Escape') { if (UI.menuOpen) { UI.closeMenus(0); e.preventDefault(); return; } const m = UI.topModal(); if (m) { m.close(); e.preventDefault(); return; } }
    if (typing) return;
    const digit = /^Digit(\d)$/.exec(e.code);
    if (digit && ((e.ctrlKey || e.metaKey) && !e.altKey || (e.altKey && e.shiftKey))) { e.preventDefault(); cycle(+digit[1]); return; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyQ') { e.preventDefault(); AccessAssign.toggle(); return; }
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); back(); return; }
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); fwd(); return; }
    if (e.altKey && e.code === 'KeyP') { e.preventDefault(); const pb = App.root.querySelector('.pagebtn'); if (pb) pb.click(); return; }
    if (e.key === 'F1') { e.preventDefault(); Help.open(); return; }
    const pg = Pages[st.page];
    if (pg && pg.onKey && !e.target.closest('.vf')) pg.onKey(e);
  }

  /* ---------------- Live-Anzeigen (Uhr, Meter) ---------------- */
  function frame() {
    if (App.sys && st.els.win && st.els.win.isConnected) {
      W.tickMeters();
      const hl = App.root.querySelector('.headline');
      if (hl) { const t = headlineText(); if (hl.textContent !== t) hl.textContent = t; }
      const sl = App.root.querySelector('.sb-left');
      if (sl) { const t = statusLeftText(); if (sl.textContent !== t) sl.textContent = t; }
    }
    requestAnimationFrame(frame);
  }

  return { GROUPS, build, reload, go, back, fwd, cycle, render, onKey, frame, mainStripChannels, get page() { return st.page; }, quitAsk };
})();
