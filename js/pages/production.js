'use strict';
/* =====================================================================
   Production: Production List und File Transfer
   ===================================================================== */
const Production = (() => {
  const { h, icon } = U;
  const ui = { sel: 0, fsel: -1, sort: 'name', asc: true };
  const S = () => App.sys;

  /* ---------------- Produktionen ---------------- */
  function sorted(list) {
    const k = ui.sort;
    return [...list].sort((a, b) => {
      const va = k === 'size' ? a.size : a[k], vb = k === 'size' ? b.size : b[k];
      return (va > vb ? 1 : va < vb ? -1 : 0) * (ui.asc ? 1 : -1);
    });
  }
  function loadProd(p, fallback) {
    UI.confirm(`Load production "${p.name}"?\nAlle nicht gespeicherten Änderungen (auch neue Snapshots) gehen verloren.`, () => {
      UI.progress(`Loading production ${p.name}...`, 1.4, () => {
        const dropped = Model.loadProductionInto(S(), p);
        if (fallback) S().activeProd = p.name;
        App.ensureAccess();
        Shell.reload();
        App.dirty();
        UI.msg(`Production "${p.name}" loaded.` + (dropped ? ` ${dropped} connection(s) to unknown signals skipped (best effort).` : ''), 7000);
        if (typeof Help !== 'undefined') Help.flag('prodLoaded:' + S().kind);
      });
    }, { title: 'Load Production' });
  }
  function saveNew() {
    const name = U.nextName('production', S().prods.map((p) => p.name));
    UI.prompt('Save Production', name, (n) => {
      if (!n) return;
      if (S().prods.find((p) => p.name === n)) { UI.alert(`A production named "${n}" already exists. Use Update to overwrite it.`); return; }
      UI.progress(`Saving production ${n}...`, 1.0, () => {
        Model.addProduction(S(), n, S().mixer);
        S().activeProd = n;
        App.dirty();
        if (typeof Help !== 'undefined') Help.flag('prodSaved');
      });
    }, { label: 'Speichert den aktuellen Zustand (inkl. aller Snapshots und Cuelists) als neue Produktion.' });
  }
  function update(p) {
    if (!p) return;
    if (p.prot) { UI.alert(`Production "${p.name}" is protected.`); return; }
    UI.confirm(`Update production "${p.name}" with the current settings?`, () => {
      UI.progress(`Updating production ${p.name}...`, 1.0, () => {
        p.data = Model.productionData(S()); p.date = U.stamp(); p.size = Model.sizeOf(p.data);
        S().activeProd = p.name;
        App.dirty();
        if (typeof Help !== 'undefined') Help.flag('prodSaved');
      });
    }, { title: 'Update Production' });
  }
  function newProd() {
    const name = U.nextName('production', S().prods.map((p) => p.name));
    UI.confirm(`Create the new production "${name}" with default settings?\nDie Konsole wird dabei auf Grundeinstellungen zurückgesetzt.`, () => {
      UI.progress(`Creating production ${name}...`, 1.0, () => {
        const m = Model.createMixer(S().cfg, S().product);
        const p = Model.addProduction(S(), name, m);
        Model.loadProductionInto(S(), p);
        App.ensureAccess(); Shell.reload(); App.dirty();
      });
    }, { title: 'New Production' });
  }
  function del(p) {
    if (!p) return;
    if (p.prot) { UI.alert(`Production "${p.name}" is protected and cannot be deleted.`); return; }
    if (p.name === S().activeProd) { UI.alert('The active production cannot be deleted.'); return; }
    UI.confirm(`Delete production "${p.name}"?`, () => { S().prods.splice(S().prods.indexOf(p), 1); ui.sel = 0; }, { title: 'Delete Production' });
  }
  function table(list, fallback) {
    const body = h('tbody');
    const th = (t, k, w) => { const c = h('th', { style: w ? { width: w } : {} }, t, ui.sort === k ? icon(ui.asc ? 'down' : 'down', 'sorti' + (ui.asc ? '' : ' up')) : ''); if (k && !fallback) c.addEventListener('click', () => { if (ui.sort === k) ui.asc = !ui.asc; else { ui.sort = k; ui.asc = true; } UI.changed(true); }); return c; };
    const head = h('thead', {}, h('tr', {}, th('Active', null, '90px'), th('Name', 'name', '28%'), th('Date', 'date', '200px'), th('Size', 'size', '130px'), fallback ? h('th', {}) : h('th', {}, icon('lock'))));
    const tbl = h('table', { class: 'tbl pl-tbl' }, head, body);
    let key = '';
    UI.bind(() => {
      const items = fallback ? S().fallback : sorted(S().prods);
      const k = JSON.stringify(items.map((p) => [p.name, p.date, p.prot, p.size])) + S().activeProd + (fallback ? ui.fsel : ui.sel) + ui.sort + ui.asc + S().id;
      if (k === key) return; key = k;
      body.textContent = '';
      head.replaceWith(h('thead', {}, h('tr', {}, th('Active', null, '90px'), th('Name', 'name', '28%'), th('Date', 'date', '200px'), th('Size', 'size', '130px'), fallback ? h('th', {}) : h('th', {}, icon('lock')))));
      items.forEach((p, i) => {
        const name = fallback ? p.name : UI.editText({ get: () => p.name, set: (v) => { if (v && !S().prods.find((x) => x.name === v)) { if (S().activeProd === p.name) S().activeProd = v; p.name = v; } }, dbl: true, dis: () => p.prot });
        const tr = h('tr', { class: (fallback ? ui.fsel : ui.sel) === i ? 'sel' : '' },
          h('td', {}, p.name === S().activeProd && !fallback ? h('span', { class: 'pl-a' }, 'A') : ''), h('td', {}, name), h('td', {}, p.date), h('td', {}, U.fmtSize(p.size || 0)), h('td', {}, p.prot ? icon('lockOn') : ''));
        tr.addEventListener('mousedown', () => { if (fallback) { ui.fsel = i; } else { ui.sel = i; ui.fsel = -1; } UI.changed(true); });
        tr.addEventListener('dblclick', (e) => { if (!e.target.closest('input')) loadProd(p, fallback); });
        tr.addEventListener('contextmenu', (e) => {
          e.preventDefault(); if (fallback) ui.fsel = i; else ui.sel = i; UI.changed(true);
          UI.ctx(e, fallback ? [{ label: 'Load', action: () => loadProd(p, true) }] : [
            { label: 'Load', action: () => loadProd(p) },
            { label: 'Protect', check: p.prot, action: () => { p.prot = !p.prot; } },
            { sep: true },
            { label: 'Update', dis: p.prot, action: () => update(p) },
            { label: 'Delete', dis: p.prot, action: () => del(p) },
          ]);
        });
        body.append(tr);
      });
    });
    return tbl;
  }
  Pages['production-list'] = {
    title: 'Production List',
    render(root) {
      const cur = () => sorted(S().prods)[ui.sel];
      root.append(h('div', { class: 'pl' },
        h('div', { class: 'panel pl-main' }, UI.sect('Productions'), h('div', { class: 'scroll grow' }, table(null, false)),
          h('div', { class: 'row' },
            UI.btn('Load', { dis: () => !cur(), click: () => loadProd(cur()) }),
            UI.btn('New', { click: newProd }),
            UI.btn('Save', { click: saveNew }),
            UI.btn('Update', { dis: () => !cur() || cur().prot, click: () => update(cur()) }),
            h('div', { class: 'grow' }),
            h('div', { class: 'hint' }, 'Rechtsklick: Load · Protect · Update · Delete   |   Doppelklick auf Namen: umbenennen'))),
        h('div', { class: 'panel pl-fb' }, UI.sect('Fallback'), h('div', { class: 'scroll grow' }, table(null, true)))));
    },
  };

  /* ---------------- File Transfer ---------------- */
  const TYPE_EXT = { Production: '.lpn', 'Snapshot Folder': '.lsf', Snapshot: '.lsn', 'Complete Configuration Set': '.lcf', Text: '.txt' };
  for (const k in Model.PRESET_TYPES) TYPE_EXT[Model.PRESET_TYPES[k].name] = Model.PRESET_TYPES[k].ext;
  const presetTypeByName = (n) => Object.keys(Model.PRESET_TYPES).find((k) => Model.PRESET_TYPES[k].name === n);
  const ft = { open: new Set(['L', 'R', 'L/sys', 'R/sys']), sel: { L: null, R: null } };

  function sharedNode(side, folder, path) {
    return {
      path, name: folder.name, type: folder === App.data.shared ? '' : 'Folder', ico: folder === App.data.shared ? 'home' : 'folder', shared: true, folder,
      kids: () => folder.children.map((c, i) => (c.children ? sharedNode(side, c, path + '/' + i + ':' + c.name) : {
        path: path + '/' + i + ':' + c.name, name: c.name, type: c.type, ico: 'file', shared: true, file: c, parent: folder,
        get: () => ({ name: c.name, type: c.type, payload: U.clone(c.payload) }),
      })),
      accepts: (t) => t !== 'Folder' && t !== '',
      put: (item) => { folder.children.push({ name: U.uniqueCopyName(item.name, folder.children.map((x) => x.name)), type: item.type, payload: item.payload }); },
    };
  }
  function sysNode(side, sys, path) {
    const label = sys.kind === 'local' ? 'Local Control System' : `${sys.name} (${sys.ip1})`;
    const m = sys.mixer;
    return {
      path, name: label, type: '', ico: sys.kind === 'local' ? 'folder' : 'monitor', sys,
      kids: () => [
        { path: path + '/ap', name: 'Active Production', type: '', ico: 'folder', accepts: (t) => t === 'Snapshot Folder',
          put: (it) => { const f = U.clone(it.payload); f.name = U.uniqueCopyName(f.name, m.snapFolders.map((x) => x.name)); m.snapFolders.push(f); },
          kids: () => m.snapFolders.map((f, i) => ({
            path: path + '/ap/' + i, name: f.name, type: 'Snapshot Folder', ico: 'folder', get: () => ({ name: f.name, type: 'Snapshot Folder', payload: U.clone(f) }),
            accepts: (t) => t === 'Snapshot', put: (it) => { const s = U.clone(it.payload); s.name = U.uniqueCopyName(s.name, f.snaps.map((x) => x.name)); f.snaps.push(s); },
            kids: () => f.snaps.map((s, j) => ({ path: path + '/ap/' + i + '/' + j, name: s.name, type: 'Snapshot', ico: 'file', get: () => ({ name: s.name, type: 'Snapshot', payload: U.clone(s) }) })),
          })) },
        { path: path + '/pr', name: 'Productions', type: '', ico: 'folder', accepts: (t) => t === 'Production',
          put: (it) => { const p = U.clone(it.payload); p.name = U.uniqueCopyName(p.name, sys.prods.map((x) => x.name)); p.prot = false; sys.prods.push(p); },
          kids: () => sys.prods.map((p, i) => ({ path: path + '/pr/' + i, name: p.name, type: 'Production', ico: 'file', get: () => ({ name: p.name, type: 'Production', payload: U.clone(p) }) })) },
        { path: path + '/ps', name: 'Presets', type: '', ico: 'folder', accepts: (t) => !!presetTypeByName(t),
          put: (it) => { const p = U.clone(it.payload); p.name = U.uniqueCopyName(p.name, sys.presets.filter((x) => x.type === p.type).map((x) => x.name)); sys.presets.push(p); },
          kids: () => sys.presets.map((p, i) => ({ path: path + '/ps/' + i, name: p.name, type: Model.PRESET_TYPES[p.type].name, ico: 'file', get: () => ({ name: p.name, type: Model.PRESET_TYPES[p.type].name, payload: U.clone(p) }) })) },
        { path: path + '/cf', name: 'Configuration', type: '', ico: 'folder', accepts: (t) => t === 'Complete Configuration Set',
          put: (it) => { sys.xtra = U.clone(it.payload.xtra); sys.userBtns = U.clone(it.payload.userBtns); sys.configStamp = U.stamp(); },
          kids: () => [{ path: path + '/cf/0', name: 'Custom Functions', type: 'Complete Configuration Set', ico: 'file', get: () => ({ name: 'Custom Functions', type: 'Complete Configuration Set', payload: { xtra: U.clone(sys.xtra), userBtns: U.clone(sys.userBtns) } }) }] },
        { path: path + '/th', name: 'User Thumbnails', type: '', ico: 'folder', accepts: () => false,
          kids: () => [{ path: path + '/th/0', name: 'README.txt', type: 'Text', ico: 'file', get: () => ({ name: 'README.txt', type: 'Text', payload: { text: 'User thumbnails: JPG, max. 256 x 144 px.' } }) }] },
      ],
      accepts: () => false,
    };
  }
  function roots(side) {
    const out = [];
    if (side === 'L') out.push(sysNode('L', App.local, 'L/sys'));
    else if (App.online()) out.push(sysNode('R', App.sys, 'R/sys'));
    out.push(sharedNode(side, App.data.shared, side + '/sh'));
    return out;
  }
  function findNode(side, path) {
    if (!path) return null;
    let found = null;
    const walk = (nodes) => { for (const n of nodes) { if (n.path === path) { found = n; return; } if (n.kids && path.startsWith(n.path + '/')) walk(n.kids()); } };
    walk(roots(side));
    return found;
  }
  function transfer(fromSide) {
    const other = fromSide === 'L' ? 'R' : 'L';
    const src = findNode(fromSide, ft.sel[fromSide]);
    const dst = findNode(other, ft.sel[other]);
    if (!src || !src.get) { UI.msg('Bitte eine Datei als Quelle wählen.'); return; }
    if (!dst || !dst.accepts || !dst.accepts(src.type)) { UI.alert(`Kein gültiges Ziel gewählt.\n\nWähle auf der anderen Seite einen passenden Ordner (z. B. „Productions“ für eine Production, „Presets“ für ein Preset oder den Shared Folder).`, { title: 'Transfer' }); return; }
    const item = src.get();
    UI.progress(`Transferring ${item.name}...`, 0.8, () => {
      dst.put(item);
      ft.open.add(dst.path);
      if (dst.sys || (dst.path.includes('/sys'))) { const sys = dst.path.startsWith('L') ? App.local : App.sys; sys._touched = true; }
      App.dirty();
      UI.msg(`${item.type} "${item.name}" transferred.`);
      if (typeof Help !== 'undefined') Help.flag('transfer:' + item.type + ':' + (other === 'L' ? 'toLocal' : 'toRemote'));
    });
  }
  function exportFile(n) {
    const it = n.get();
    const text = JSON.stringify({ trainer: 'konsolen-trainer', v: 1, name: it.name, type: it.type, payload: it.payload });
    const fname = it.name.replace(/[\\/:*?"<>|]/g, '_') + (TYPE_EXT[it.type] || '.json');
    const ta = h('textarea', { class: 'exp-ta', readonly: true });
    ta.value = text;
    const info = h('div', { class: 'hint' }, `Inhalt der Datei „${fname}“. Mit „Kopieren“ in die Zwischenablage legen und z. B. als Textdatei speichern – „Import from computer“ liest solche Dateien wieder ein. „Herunterladen“ funktioniert, wenn der Trainer als eigene Datei im Browser geöffnet ist.`);
    UI.dialog('Export to computer', h('div', { class: 'dlg' }, info, ta), [
      { label: 'Kopieren', action: () => {
        const done = () => UI.msg(`"${fname}" in die Zwischenablage kopiert.`);
        try { navigator.clipboard.writeText(text).then(done, () => { ta.select(); UI.msg('Text markiert – mit Strg+C kopieren.'); }); } catch (e) { ta.select(); }
        return false;
      } },
      { label: 'Herunterladen', action: () => {
        try {
          const blob = new Blob([text], { type: 'application/json' });
          const a = h('a', { href: URL.createObjectURL(blob), download: fname });
          document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
        } catch (e) { UI.msg('Download wird in dieser Umgebung nicht unterstützt – bitte „Kopieren“ verwenden.'); }
        return false;
      } },
      { label: 'Schließen', cls: 'primary' },
    ], { w: 760 });
  }
  function importFile(folderNode) {
    const inp = h('input', { type: 'file', accept: Object.values(TYPE_EXT).join(',') + ',.json' });
    inp.addEventListener('change', () => {
      const f = inp.files[0]; if (!f) return;
      f.text().then((t) => {
        try { const d = JSON.parse(t); if (d.trainer !== 'konsolen-trainer') throw new Error('format'); folderNode.put({ name: d.name, type: d.type, payload: d.payload }); App.dirty(); UI.changed(); UI.msg(`"${d.name}" imported.`); }
        catch (e) { UI.alert('Diese Datei wurde nicht vom Konsolen-Trainer exportiert und kann nicht importiert werden.'); }
      });
    });
    inp.click();
  }
  function tree(side) {
    const body = h('div', { class: 'ft-rows' });
    let key = '';
    const render = () => {
      body.textContent = '';
      const walk = (nodes, depth) => {
        for (const n of nodes) {
          const hasKids = !!n.kids;
          const open = ft.open.has(n.path);
          const row = h('div', { class: 'ft-row' + (ft.sel[side] === n.path ? ' sel' : '') },
            h('div', { class: 'ft-name' }, ...Array.from({ length: depth }, () => h('span', { class: 'ft-ind' })),
              h('span', { class: 'ft-arr' + (open ? ' open' : '') }, hasKids ? icon('sright') : ''), icon(n.ico, 'ft-ic'), h('span', {}, n.name)),
            h('div', { class: 'ft-type' }, n.type));
          row.querySelector('.ft-arr').addEventListener('mousedown', (e) => { e.stopPropagation(); if (open) ft.open.delete(n.path); else ft.open.add(n.path); UI.changed(true); });
          row.addEventListener('mousedown', () => { ft.sel[side] = n.path; UI.changed(true); });
          row.addEventListener('dblclick', () => { if (hasKids) { if (open) ft.open.delete(n.path); else ft.open.add(n.path); UI.changed(true); } });
          row.addEventListener('contextmenu', (e) => {
            e.preventDefault(); ft.sel[side] = n.path; UI.changed(true);
            const items = [{ label: 'Transfer', dis: !n.get, action: () => transfer(side) }];
            if (n.shared) {
              items.push({ sep: true });
              if (n.folder) items.push({ label: 'New Folder', action: () => { n.folder.children.push({ name: U.uniqueCopyName('New Folder', n.folder.children.map((x) => x.name)), type: 'Folder', children: [] }); ft.open.add(n.path); App.dirty(); } });
              if (n.folder) items.push({ label: 'Import from computer …', action: () => importFile(n) });
              if (n.file) items.push({ label: 'Export to computer …', action: () => exportFile(n) });
              if (n.folder && n.folder !== App.data.shared) items.push({ label: 'Rename', action: () => UI.prompt('Rename Folder', n.folder.name, (v) => { if (v) { n.folder.name = v; App.dirty(); } }) });
              if (n.folder !== App.data.shared) items.push({ label: 'Delete', action: () => UI.confirm(`Delete "${n.name}"?`, () => { const par = n.parent || findParentFolder(App.data.shared, n.folder); if (par) { par.children.splice(par.children.indexOf(n.file || n.folder), 1); App.dirty(); } }) });
            }
            UI.ctx(e, items);
          });
          body.append(row);
          if (hasKids && open) walk(n.kids(), depth + 1);
        }
      };
      walk(roots(side), 0);
    };
    UI.bind(() => {
      const k = JSON.stringify([...ft.open]) + ft.sel[side] + App.online() + JSON.stringify(App.data.shared).length + JSON.stringify([App.local.prods.length, App.local.presets.length, App.local.mixer.snapFolders.map((f) => f.snaps.length)]) + (App.online() ? JSON.stringify([App.sys.prods.map((p) => p.name), App.sys.presets.length, App.sys.mixer.snapFolders.map((f) => f.name + f.snaps.length)]) : '');
      if (k !== key) { key = k; render(); }
    });
    return h('div', { class: 'ft-side' }, h('div', { class: 'ft-head' }, h('div', {}, 'Name'), h('div', {}, 'Type')), h('div', { class: 'scroll ft-scroll' }, body));
  }
  function findParentFolder(root, target) {
    for (const c of root.children || []) { if (c === target) return root; if (c.children) { const r = findParentFolder(c, target); if (r) return r; } }
    return null;
  }
  Pages['file-transfer'] = {
    title: 'File Transfer',
    render(root) {
      root.append(h('div', { class: 'panel ft' }, tree('L'), h('div', { class: 'ft-sep' }), tree('R'),
        h('div', { class: 'ft-hint hint' }, 'Quelle auf einer Seite wählen, Zielordner auf der anderen Seite wählen, dann Rechtsklick auf die Quelle → Transfer. Links: Local Control System (offline-Daten), rechts: das verbundene System (nur online). Der Shared Folder ist der Austauschordner zum Host-Rechner – im Trainer per „Export/Import“ mit echten Dateien verbunden.')));
    },
  };
  return { loadProd };
})();
