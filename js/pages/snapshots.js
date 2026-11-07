'use strict';
/* =====================================================================
   Snapshots: Snapshot List, Cuelist, Snapshot Trim Sets, Iso Sets,
   Fade Sets – inkl. echter Speicherung und Überblendungen.
   ===================================================================== */
const Snapshots = (() => {
  const { h, icon } = U;
  const M = () => App.sys.mixer;
  const ui = { sel: 0, cue: -1, iso: 0, trim: 0, fade: 0 };
  const folder = () => M().snapFolders[M().curFolder] || M().snapFolders[0];

  /* ---------------- Überblendungen (Crossfades) ---------------- */
  const running = [];
  let raf = null;
  function runFades(list) {
    for (const f of list) {
      const i = running.findIndex((x) => x.ch === f.ch && x.key === f.key);
      if (i >= 0) running.splice(i, 1);
      running.push(Object.assign({ t0: performance.now() / 1000, sys: App.sys.id }, f));
    }
    if (!raf && running.length) raf = requestAnimationFrame(step);
  }
  function step() {
    raf = null;
    const now = performance.now() / 1000;
    for (let i = running.length - 1; i >= 0; i--) {
      const f = running[i];
      if (f.sys !== App.sys.id) { running.splice(i, 1); continue; }
      const ch = M().channels[f.ch];
      if (!ch) { running.splice(i, 1); continue; }
      const p = Math.min(1, (now - f.t0) / f.t);
      const from = f.from <= -127.9 && f.key === 'level' ? -80 : f.from;
      const to = f.to <= -127.9 && f.key === 'level' ? -80 : f.to;
      let v = from + (to - from) * p;
      if (f.key === 'level') { if (p >= 1) v = f.to; ch.fader.level = Math.round(v * 100) / 100; } else ch.pan.lr = Math.round(v);
      if (p >= 1) running.splice(i, 1);
    }
    UI.changed(true);
    if (running.length) raf = requestAnimationFrame(step);
    else App.dirty();
  }

  /* ---------------- Laden / Speichern ---------------- */
  function load(snap, opt = {}) {
    if (!snap) return;
    const isoIdx = snap.isoset ? M().isoSets.findIndex((s) => s.name === snap.isoset) : M().activeIso;
    const fades = Model.applySnapshot(App.sys, snap.data, { isoSet: isoIdx, useFade: !!opt.useFade, fade: opt.fade || 0 });
    App.sys.lastSnap = snap.name;
    App.ensureAccess();
    if (fades.length) runFades(fades);
    UI.msg(`Snapshot "${snap.name}" loaded${fades.length ? ` – crossfade ${fades[0].t}s` : ''}.`);
    UI.changed();
  }
  function save() {
    const f = folder();
    const name = U.nextName('snapshot', f.snaps.map((s) => s.name));
    f.snaps.push({ name, type: 'Full', date: U.stamp(), prot: false, memo1: '', memo2: '', isoset: '', data: Model.snapshotData(M()) });
    ui.sel = f.snaps.length - 1;
    App.sys.lastSnap = name;
    UI.msg(`Snapshot "${name}" saved. Tipp: Production danach mit Update sichern!`, 6000);
    if (typeof Help !== 'undefined') Help.flag('snapSaved');
    UI.changed();
  }
  function update(snap) {
    if (!snap) return;
    if (snap.prot) { UI.alert(`Snapshot "${snap.name}" is protected and cannot be updated.`); return; }
    UI.confirm(`Overwrite snapshot "${snap.name}" with the current settings?\nThere is no undo for this operation!`, () => {
      snap.data = Model.snapshotData(M()); snap.date = U.stamp(); App.sys.lastSnap = snap.name;
      UI.msg(`Snapshot "${snap.name}" updated.`);
    }, { title: 'Update Snapshot' });
  }
  function del(snap) {
    if (!snap) return;
    if (snap.prot) { UI.alert(`Snapshot "${snap.name}" is protected and cannot be deleted.`); return; }
    UI.confirm(`Delete snapshot "${snap.name}"?`, () => { const f = folder(); f.snaps.splice(f.snaps.indexOf(snap), 1); ui.sel = Math.max(0, ui.sel - 1); }, { title: 'Delete Snapshot' });
  }
  let memoClip = '';

  /* ---------------- Snapshot List ---------------- */
  Pages['snapshot-list'] = {
    title: 'Snapshot List',
    render(root) {
      const ISO = [['DESK', 'desk'], ['CONNECTION', 'connection'], ['A/B/C SWITCH', 'abc'], ['LABEL', 'label'], ['DSP', 'dsp'], ['I/O', 'io'], ['BAY', 'bay'], ['PLUG-IN', 'plugin']];
      const TIPS = { desk: 'Faderstreifen-Belegung aller Bänke/Layer', connection: 'Alle Signalverbindungen der Signal List', abc: 'A/B/C-Eingangsumschaltung', label: 'Alle User Labels', dsp: 'Alle Mix-Parameter (inkl. Bus Assign)', io: 'Signalparameter der I/O-Geräte (z. B. Mic-Gain, 48V)', bay: 'Layout isolierter Bays', plugin: 'Plug-in-Parameter' };
      const folders = h('div', { class: 'panel sn-folders' }, h('div', { class: 'sn-t' }, 'Folders'),
        UI.dropdown({ options: () => M().snapFolders.map((f, i) => ({ v: i, label: f.name })), get: () => M().curFolder, set: (v) => { M().curFolder = v; ui.sel = 0; } }),
        h('div', { class: 'row sn-fbtns' },
          UI.btn('New', { click: () => { const name = U.nextName('folder ', M().snapFolders.map((f) => f.name)); M().snapFolders.push({ name, snaps: [] }); M().curFolder = M().snapFolders.length - 1; } }),
          UI.btn('Rename', { click: () => UI.prompt('Rename Folder', folder().name, (n) => { if (n) folder().name = n; }) }),
          h('div', { class: 'grow' }),
          UI.btn('Delete', { click: () => {
            if (M().snapFolders.length <= 1) return UI.alert('The last folder cannot be deleted.');
            if (folder().snaps.some((s) => s.prot)) return UI.alert('The folder contains protected snapshots and cannot be deleted.');
            UI.confirm(`Delete folder "${folder().name}" and all of its snapshots?`, () => { M().snapFolders.splice(M().curFolder, 1); M().curFolder = 0; ui.sel = 0; });
          } })));
      const giso = h('div', { class: 'panel sn-iso' }, h('div', { class: 'sn-t' }, 'Global Snapshot ISO'),
        h('div', { class: 'row sn-isob' }, ...ISO.map(([l, k]) => UI.btn(l, { on: () => M().gIso[k], onCls: 'on-blue', tip: 'Beim Laden isolieren: ' + TIPS[k], click: () => { M().gIso[k] = !M().gIso[k]; } }))));
      const body = h('tbody');
      const tbl = h('table', { class: 'tbl sn-tbl' },
        h('colgroup', {}, h('col', { style: { width: '22%' } }), h('col', { style: { width: '70px' } }), h('col', { style: { width: '190px' } }), h('col', { style: { width: '40px' } }), h('col', {}), h('col', {}), h('col', { style: { width: '130px' } }), h('col', { style: { width: '150px' } })),
        h('thead', {}, h('tr', {}, ...['Name', 'Type', 'Date', '', 'Memo1', 'Memo2', 'Channel Type', 'Isoset'].map((t, i) => h('th', {}, i === 3 ? icon('lock') : t)))), body);
      let key = '';
      const memo1 = h('input', { class: 'sn-memo', maxlength: 31, placeholder: '' });
      const memo2 = h('input', { class: 'sn-memo', maxlength: 31 });
      const cur = () => folder().snaps[ui.sel];
      const syncMemo = () => { const s = cur(); memo1.value = s ? s.memo1 : ''; memo2.value = s ? s.memo2 : ''; memo1.disabled = memo2.disabled = !s || s.prot; };
      for (const [inp, k] of [[memo1, 'memo1'], [memo2, 'memo2']]) {
        inp.addEventListener('keydown', (e) => e.stopPropagation());
        inp.addEventListener('input', () => { const s = cur(); if (s && !s.prot) { s[k] = inp.value; key = ''; UI.changed(); } });
      }
      const render = () => {
        body.textContent = '';
        folder().snaps.forEach((s, i) => {
          const name = UI.editText({ get: () => s.name, set: (v) => { if (v) { if (App.sys.lastSnap === s.name) App.sys.lastSnap = v; s.name = v; } }, dbl: true, dis: () => s.prot, max: 31 });
          const tr = h('tr', { class: i === ui.sel ? 'sel' : '' }, h('td', {}, name), h('td', {}, s.type), h('td', {}, s.date), h('td', {}, s.prot ? icon('lockOn') : ''), h('td', {}, s.memo1), h('td', {}, s.memo2), h('td', {}, 'UHD'), h('td', {}, s.isoset || ''));
          tr.addEventListener('mousedown', () => { ui.sel = i; UI.changed(true); });
          tr.addEventListener('contextmenu', (e) => {
            e.preventDefault(); ui.sel = i; UI.changed(true);
            UI.ctx(e, [
              { label: 'Load', action: () => load(s) }, { label: 'Update', dis: s.prot, action: () => update(s) },
              { label: 'Protect', check: s.prot, action: () => { s.prot = !s.prot; } }, { label: 'Delete', dis: s.prot, action: () => del(s) },
              { sep: true },
              { label: 'Link Iso Set', sub: [{ label: '(none)', check: !s.isoset, action: () => { s.isoset = ''; } }, ...M().isoSets.map((x) => ({ label: x.name, check: s.isoset === x.name, action: () => { s.isoset = x.name; } }))] },
              { label: 'Copy Memo', action: () => { memoClip = s.memo1 + '\n' + s.memo2; } },
              { label: 'Paste Memo', dis: !memoClip || s.prot, action: () => { const [a, b] = memoClip.split('\n'); s.memo1 = a; s.memo2 = b || ''; } },
            ]);
          });
          tr.addEventListener('dblclick', (e) => { if (!e.target.closest('.etxt')) load(s); });
          body.append(tr);
        });
        if (!folder().snaps.length) body.append(h('tr', {}, h('td', { colspan: 8, class: 'empty' }, 'Keine Snapshots in diesem Ordner – mit „Save“ den aktuellen Zustand speichern.')));
        syncMemo();
      };
      UI.bind(() => {
        const k = App.sys.id + '|' + M().curFolder + '|' + ui.sel + '|' + JSON.stringify(folder().snaps.map((s) => [s.name, s.date, s.prot, s.memo1, s.memo2, s.isoset]));
        if (k !== key) { key = k; render(); }
      });
      const foot = h('div', { class: 'row sn-foot' },
        UI.btn('Load', { dis: () => !cur(), click: () => load(cur()) }),
        UI.btn('Save', { click: save }),
        UI.btn('Update', { dis: () => !cur() || cur().prot, click: () => update(cur()) }),
        h('div', { class: 'grow' }),
        UI.btn('Delete', { cls: 'mute', dis: () => !cur() || cur().prot, click: () => del(cur()) }),
        UI.btn('Protect', { on: () => !!(cur() && cur().prot), click: () => { const s = cur(); if (s) s.prot = !s.prot; } }));
      root.append(h('div', { class: 'sn' },
        h('div', { class: 'sn-top' }, folders, giso),
        h('div', { class: 'panel sn-main' }, h('div', { class: 'sn-h' }, 'Snapshots'), h('div', { class: 'scroll sn-scroll' }, tbl),
          h('div', { class: 'sn-memo-t' }, 'Snapshot memo'), memo1, memo2, foot)));
    },
    onKey(e) {
      const n = folder().snaps.length;
      if (e.key === 'ArrowDown') { ui.sel = Math.min(n - 1, ui.sel + 1); e.preventDefault(); UI.changed(true); }
      if (e.key === 'ArrowUp') { ui.sel = Math.max(0, ui.sel - 1); e.preventDefault(); UI.changed(true); }
      if (e.key === 'Enter' && folder().snaps[ui.sel]) load(folder().snaps[ui.sel]);
    },
  };

  /* ---------------- Cuelist ---------------- */
  function findSnap(cue) {
    const f = M().snapFolders.find((x) => x.name === cue.folder);
    return f ? f.snaps.find((s) => s.name === cue.snap) : null;
  }
  function playCue(i) {
    const cl = M().cuelists[M().curCuelist];
    if (!cl || i < 0 || i >= cl.cues.length) return;
    const cue = cl.cues[i];
    const s = findSnap(cue);
    M().cuePos = i;
    if (!s) { UI.msg(`Cue ${i + 1}: snapshot "${cue.snap}" not found.`); return; }
    load(s, { useFade: true, fade: cue.fade });
  }
  function nextCue(d) { const cl = M().cuelists[M().curCuelist]; if (!cl || !cl.cues.length) return; playCue(U.clamp(M().cuePos + d, 0, cl.cues.length - 1)); }
  Pages.cuelist = {
    title: 'Cuelist',
    render(root) {
      const body = h('tbody');
      const tbl = h('table', { class: 'tbl' }, h('colgroup', {}, h('col', { style: { width: '70px' } }), h('col', { style: { width: '50px' } }), h('col', {}), h('col', {}), h('col', { style: { width: '160px' } })),
        h('thead', {}, h('tr', {}, ...['Cue', '', 'Snapshot', 'Folder', 'Fade Time'].map((t) => h('th', {}, t)))), body);
      const cl = () => M().cuelists[M().curCuelist];
      let key = '';
      UI.bind(() => {
        const c = cl();
        const k = App.sys.id + JSON.stringify(c) + ui.cue + M().cuePos;
        if (k === key) return; key = k;
        body.textContent = '';
        (c ? c.cues : []).forEach((cue, i) => {
          const tr = h('tr', { class: i === ui.cue ? 'sel' : '' },
            h('td', {}, String(i + 1)), h('td', {}, i === M().cuePos ? h('span', { class: 'cue-cur' }, '▶') : ''),
            h('td', {}, cue.snap + (findSnap(cue) ? '' : '  (missing)')), h('td', {}, cue.folder), h('td', {}, cue.fade ? cue.fade.toFixed(1) + ' s' : 'Fade Set'));
          tr.addEventListener('mousedown', () => { ui.cue = i; UI.changed(true); });
          tr.addEventListener('dblclick', () => playCue(i));
          body.append(tr);
        });
      });
      const allSnaps = () => M().snapFolders.flatMap((f) => f.snaps.map((s) => ({ label: s.name, sub: f.name, folder: f.name, snap: s.name })));
      const cueSel = () => (cl() ? cl().cues[ui.cue] : null);
      root.append(h('div', { class: 'cl' },
        h('div', { class: 'panel cl-top row' },
          h('div', { class: 'sn-t' }, 'Cuelist'),
          UI.dropdown({ cls: 'w300', options: () => M().cuelists.map((c, i) => ({ v: i, label: c.name })), get: () => M().curCuelist, set: (v) => { M().curCuelist = v; M().cuePos = -1; ui.cue = -1; } }),
          UI.btn('New', { click: () => { M().cuelists.push({ name: 'Cuelist ' + (M().cuelists.length + 1), cues: [] }); M().curCuelist = M().cuelists.length - 1; } }),
          UI.btn('Rename', { click: () => UI.prompt('Rename Cuelist', cl().name, (n) => { if (n) cl().name = n; }) }),
          h('div', { class: 'grow' }),
          UI.btn('PREV', { cls: 'navkey', click: () => nextCue(-1) }), UI.btn('GO / NEXT', { cls: 'navkey', click: () => nextCue(1) })),
        h('div', { class: 'panel cl-main' }, h('div', { class: 'scroll cl-scroll' }, tbl),
          h('div', { class: 'row' },
            UI.btn('Add Snapshot …', { click: () => UI.pick('Add Snapshot to Cuelist', allSnaps(), (it) => { cl().cues.splice(ui.cue >= 0 ? ui.cue + 1 : cl().cues.length, 0, { folder: it.folder, snap: it.snap, fade: 0 }); }, { ok: 'Add', empty: 'Noch keine Snapshots vorhanden.' }) }),
            UI.btn('Remove', { dis: () => !cueSel(), click: () => { cl().cues.splice(ui.cue, 1); ui.cue = Math.min(ui.cue, cl().cues.length - 1); } }),
            UI.btn('Move Up', { dis: () => ui.cue <= 0, click: () => { const a = cl().cues; [a[ui.cue - 1], a[ui.cue]] = [a[ui.cue], a[ui.cue - 1]]; ui.cue--; } }),
            UI.btn('Move Down', { dis: () => !cueSel() || ui.cue >= cl().cues.length - 1, click: () => { const a = cl().cues; [a[ui.cue + 1], a[ui.cue]] = [a[ui.cue], a[ui.cue + 1]]; ui.cue++; } }),
            UI.param({ label: 'Fade', kind: 'lin', fmt: (v) => (v ? v.toFixed(1) + ' s' : 'Fade Set'), step: (v, d) => Math.max(0, Math.round((v + d * 0.5) * 10) / 10), get: () => (cueSel() ? cueSel().fade : 0), set: (v) => { if (cueSel()) cueSel().fade = v; }, min: 0, max: 30, dis: () => !cueSel(), rowCls: 'w300' }),
            h('div', { class: 'grow' }),
            UI.btn('Play selected', { cls: 'navkey', dis: () => !cueSel(), click: () => playCue(ui.cue) })),
          h('div', { class: 'hint' }, 'Eine Cuelist spielt Snapshots der Reihe nach ab (GO/NEXT). Nur beim Abspielen aus der Cuelist werden Überblendungen (Crossfades) ausgeführt: entweder mit der Fade-Zeit des Cues oder – bei „Fade Set“ – mit den Zeiten des aktiven Fade Sets. Die Statusleiste zeigt vorherigen / aktuellen / nächsten Cue.'))));
    },
  };

  /* ---------------- Snapshot Trim Sets ---------------- */
  Pages['trim-sets'] = {
    title: 'Snapshot Trim Sets',
    render(root) {
      const list = h('div', { class: 'col' });
      const trims = h('div', { class: 'col' });
      const ts = () => M().trimSets[ui.trim] || M().trimSets[0];
      let k1 = '', k2 = '';
      UI.bind(() => {
        const k = JSON.stringify(M().trimSets.map((t) => [t.name, t.active])) + ui.trim;
        if (k !== k1) {
          k1 = k; list.textContent = '';
          M().trimSets.forEach((t, i) => list.append(h('div', { class: 'row' },
            UI.btn(t.name, { cls: 'grow', on: () => ui.trim === i, onCls: 'on-blue', click: () => { ui.trim = i; } }),
            UI.btn('Active', { on: () => t.active, onCls: 'on-green', click: () => { t.active = !t.active; } }))));
        }
        const t = ts();
        const kk = ui.trim + JSON.stringify(t ? Object.keys(t.trims) : []);
        if (kk !== k2 && t) {
          k2 = kk; trims.textContent = '';
          for (const id of Object.keys(t.trims)) {
            const c = M().channels[id];
            if (!c) continue;
            trims.append(h('div', { class: 'row trim-row' }, h('div', { class: 'trim-ch' }, `${Model.chName(c)}  ${c.label}`),
              UI.param({ label: 'Fader', kind: 'db', get: () => t.trims[id] || 0, set: (v) => { t.trims[id] = v; }, min: -40, max: 20, rowCls: 'grow' }),
              UI.btn('Remove', { click: () => { delete t.trims[id]; } })));
          }
          if (!Object.keys(t.trims).length) trims.append(h('div', { class: 'empty' }, 'Noch keine Offsets. Kanal in Access holen und „Add Channel in Access“ drücken.'));
        }
      });
      root.append(h('div', { class: 'two' },
        h('div', { class: 'panel two-l' }, UI.sect('Trim Sets'), list, UI.btn('New Trim Set', { click: () => { M().trimSets.push({ name: 'Trim ' + (M().trimSets.length + 1), active: false, trims: {} }); } })),
        h('div', { class: 'panel two-r' }, UI.sect('Offsets'), h('div', { class: 'scroll grow' }, trims),
          h('div', { class: 'row' }, UI.btn('Add Channel in Access', { click: () => { const c = App.ach(); if (c && ts()) ts().trims[c.id] = ts().trims[c.id] || 0; } })),
          h('div', { class: 'hint' }, 'Snapshot-Offsets („Trims“) werden beim Laden eines Snapshots auf die gespeicherten Faderwerte addiert – z. B. wenn ein Sänger heute 3 dB leiser singt. Aktive Trim Sets wirken auf jeden Snapshot-Load.'))));
    },
  };

  /* ---------------- Iso Sets ---------------- */
  const ISO_COLS = [['Input', ['input']], ['Filters', ['filters']], ['EQ', ['eq']], ['Dyn', ['gate', 'exp', 'comp', 'lim', 'deess']], ['Insert', ['insert']], ['Delay', ['delay']], ['Pan', ['pan']], ['Aux', ['aux']], ['Bus', ['grp', 'sum']], ['Fader', ['fader']]];
  Pages['iso-sets'] = {
    title: 'Iso Sets',
    render(root) {
      const list = h('div', { class: 'col' });
      const grid = h('div', { class: 'iso-grid' });
      const set = () => M().isoSets[ui.iso];
      let k1 = '', k2 = '';
      UI.bind(() => {
        const k = JSON.stringify(M().isoSets.map((s) => s.name)) + ui.iso + M().activeIso;
        if (k !== k1) {
          k1 = k; list.textContent = '';
          M().isoSets.forEach((s, i) => list.append(h('div', { class: 'row' },
            UI.btn(s.name, { cls: 'grow', on: () => ui.iso === i, onCls: 'on-blue', click: () => { ui.iso = i; } }),
            UI.btn('Active', { on: () => M().activeIso === i, onCls: 'on-green', tip: 'Aktives Iso Set wirkt auf jeden Snapshot-Load (falls der Snapshot kein eigenes Iso Set verlinkt hat)', click: () => { M().activeIso = M().activeIso === i ? -1 : i; } }))));
        }
        const s = set();
        const kk = ui.iso + JSON.stringify(s ? s.iso : null) + Model.chList(M()).map((c) => c.label).join(',');
        if (kk === k2) return;
        k2 = kk; grid.textContent = '';
        if (!s) { grid.append(h('div', { class: 'empty' }, 'Kein Iso Set vorhanden.')); return; }
        grid.append(h('div', { class: 'iso-h' }, 'Channel'), ...ISO_COLS.map(([l]) => h('div', { class: 'iso-h' }, l)));
        for (const c of Model.chList(M()).filter((x) => x.type !== 'VCA' && (x.label || x.type !== 'INP'))) {
          grid.append(h('div', { class: 'iso-ch' }, `${Model.chName(c)}  ${c.label}`));
          for (const [, keys] of ISO_COLS) {
            const on = (s.iso[c.id] || []).some((k) => keys.includes(k));
            const cell = h('div', { class: 'iso-c' + (on ? ' on' : '') });
            cell.addEventListener('click', () => {
              const cur = s.iso[c.id] || [];
              s.iso[c.id] = on ? cur.filter((k) => !keys.includes(k)) : [...new Set([...cur, ...keys])];
              UI.changed();
            });
            grid.append(cell);
          }
        }
      });
      root.append(h('div', { class: 'two' },
        h('div', { class: 'panel two-l' }, UI.sect('Iso Sets'), list,
          UI.btn('New Iso Set', { click: () => { M().isoSets.push({ name: 'Iso Set ' + (M().isoSets.length + 1), iso: {} }); ui.iso = M().isoSets.length - 1; } }),
          UI.btn('Rename', { dis: () => !set(), click: () => UI.prompt('Rename Iso Set', set().name, (n) => { if (n) set().name = n; }) }),
          UI.btn('Delete', { dis: () => !set(), click: () => { M().isoSets.splice(ui.iso, 1); ui.iso = 0; if (M().activeIso >= M().isoSets.length) M().activeIso = -1; } }),
          h('div', { class: 'hint' }, 'Iso Sets nehmen einzelne DSP-Module bestimmter Kanäle vom Snapshot-Laden aus (Module ISO). Beispiel: Fader der Moderatoren isolieren, damit ein Szenenwechsel sie nicht verstellt. Ein Iso Set kann per Rechtsklick in der Snapshot List mit einem Snapshot verlinkt werden.')),
        h('div', { class: 'panel two-r' }, UI.sect('Module Isolates'), h('div', { class: 'scroll grow' }, grid))));
    },
  };

  /* ---------------- Fade Sets ---------------- */
  Pages['fade-sets'] = {
    title: 'Fade Sets',
    render(root) {
      const list = h('div', { class: 'col' });
      const fs = () => M().fadeSets[ui.fade] || M().fadeSets[0];
      UI.bind(() => {
        const k = JSON.stringify(M().fadeSets.map((s) => s.name)) + ui.fade + M().activeFade;
        if (list._k === k) return; list._k = k; list.textContent = '';
        M().fadeSets.forEach((s, i) => list.append(h('div', { class: 'row' },
          UI.btn(s.name, { cls: 'grow', on: () => ui.fade === i, onCls: 'on-blue', click: () => { ui.fade = i; } }),
          UI.btn('Active', { on: () => M().activeFade === i, onCls: 'on-green', click: () => { M().activeFade = i; } }))));
      });
      const p = (label, key, note) => UI.param({ label, kind: 'lin', fmt: (v) => v.toFixed(1) + ' s' + (note ? ' ' + note : ''), step: (v, d) => Math.max(0, Math.round((v + d * 0.5) * 10) / 10), get: () => fs().times[key] || 0, set: (v) => { fs().times[key] = v; }, min: 0, max: 60, rowCls: 'fade-row' });
      root.append(h('div', { class: 'two' },
        h('div', { class: 'panel two-l' }, UI.sect('Fade Sets'), list, UI.btn('New Fade Set', { click: () => { M().fadeSets.push({ name: 'Fade Set ' + (M().fadeSets.length + 1), times: { fader: 3, pan: 3, aux: 0, eq: 0, dyn: 0 } }); } })),
        h('div', { class: 'panel two-r' }, UI.sect('Crossfade Times'),
          p('Fader', 'fader'), p('Pan', 'pan'), p('Aux Sends', 'aux', '(nicht simuliert)'), p('EQ', 'eq', '(nicht simuliert)'), p('Dynamics', 'dyn', '(nicht simuliert)'),
          h('div', { class: 'hint' }, 'Fade Sets legen fest, welche Parameter beim Abspielen eines Snapshots aus der Cuelist weich überblendet werden und wie lange. 0 s = harter Wechsel. Im Trainer werden Fader und Panorama sichtbar überblendet – probiere es im Cuelist-Display mit GO/NEXT aus.'))));
    },
  };

  return { load, save, playCue, nextCue, findSnap };
})();
