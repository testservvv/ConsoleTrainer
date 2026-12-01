'use strict';
/* =====================================================================
   Strip Assign (neues Layout ab Software 10.12):
   Übersicht aller 6 Bänke in Bays wie an der Oberfläche, Kanalliste mit
   Metering, Zuweisen (einzeln/mehrfach), Verschieben, Duplizieren,
   Tauschen, Löschen, Access, Labels, Farben und Formatwechsel.
   Eigene Umsetzung nach der Funktionsbeschreibung der Release Notes.
   ===================================================================== */
(() => {
  const { h, icon } = U;
  const M = () => App.sys.mixer;
  const D = () => App.sys.mixer.desk;
  const P = () => Model.PRODUCTS[App.product];
  const BAY = 8;
  const COLOURS = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#12a594', '#0090ff', '#3e63dd', '#8e4ec6', '#d6409f', '#8d8d8d'];
  const MODES = [
    ['assign', 'Assign', 'Markierte Kanäle (links) per Klick auf einen Streifen zuweisen – mehrere Kanäle landen auf aufeinanderfolgenden Streifen'],
    ['move', 'Move', 'Streifen anklicken, dann Zielstreifen: Kanal wird verschoben'],
    ['dup', 'Duplicate', 'Streifen anklicken, dann Zielstreifen: Kanal liegt danach auf beiden'],
    ['swap', 'Swap', 'Zwei Streifen nacheinander anklicken: Zuweisungen werden getauscht'],
    ['clear', 'Clear', 'Klick auf einen Streifen entfernt die Zuweisung'],
    ['access', 'Access', 'Klick auf einen Streifen holt den Kanal in Access'],
    ['colour', 'Colour', 'Farbe wählen, dann Streifen oder markierte Kanäle einfärben'],
  ];
  const ui = { bank: null, mode: 'assign', filter: 'INP', sel: [], anchor: null, pick: null, colour: COLOURS[5] };

  /* ---------------- Helfer ---------------- */
  function bays() {
    const p = P(), out = [];
    for (let s = 0; s < p.strips; s += BAY) out.push({ name: `Bay ${out.length + 1}`, from: s, to: Math.min(s + BAY, p.strips), main: false });
    for (let s = 0; s < p.main; s += BAY) out.push({ name: `Main ${s + 1}–${Math.min(s + BAY, p.main)}`, from: p.strips + s, to: p.strips + Math.min(s + BAY, p.main), main: true });
    return out;
  }
  const section = (i) => (i < P().strips ? [0, P().strips] : [P().strips, P().strips + P().main]);
  const stripName = (i) => (i < P().strips ? `${i + 1}` : `M${i - P().strips + 1}`);
  const cell = (b, i, l) => D().banks[b][i];
  function locations() {
    const map = {};
    D().banks.forEach((bank, b) => bank.forEach((s, i) => [0, 1].forEach((l) => { const id = s[l]; if (id) (map[id] = map[id] || []).push(`B${b + 1}·${stripName(i)}${l ? '²' : ''}`); })));
    return map;
  }
  function setFmt(ch, f) {
    if (ch.fmt === f) return;
    UI.confirm(`Change the format of ${Model.chName(ch)} to ${f}?\nDie Eingangsverbindungen des Kanals werden getrennt.`, () => {
      for (const k of Object.keys(M().conn)) if (k.startsWith(`dsp:${ch.id}:in:`) || M().conn[k].startsWith(`dsp:${ch.id}:`)) delete M().conn[k];
      ch.fmt = f; UI.changed();
    }, { title: 'Channel Format' });
  }
  function editLabel(ch) {
    UI.prompt(`User Label – ${Model.chName(ch)}`, ch.label, (v) => { ch.label = v.slice(0, 16); UI.changed(); }, { max: 16 });
  }

  /* ---------------- Aktionen auf Streifen ---------------- */
  function assignAt(b, i, l, ids) {
    const [, end] = section(i);
    let n = 0;
    for (const id of ids) { if (i + n >= end) break; cell(b, i + n, l)[l] = id; n++; }
    UI.msg(n < ids.length ? `${n} von ${ids.length} Kanälen zugewiesen – Ende des Bereichs erreicht.` : `${n} Kanal/Kanäle ab Strip ${stripName(i)} (Bank B${b + 1}) zugewiesen.`);
    if (typeof Help !== 'undefined') Help.flag('newStripAssign');
  }
  function twoStep(b, i, l) {
    const src = ui.pick;
    if (!src) {
      if (ui.mode !== 'swap' && !cell(b, i, l)[l]) { UI.msg('Dieser Streifen ist leer – bitte einen belegten Streifen als Quelle wählen.'); return; }
      ui.pick = { b, i, l }; return;
    }
    ui.pick = null;
    if (src.b === b && src.i === i && src.l === l) return;
    const a = cell(src.b, src.i, src.l), z = cell(b, i, l);
    const va = a[src.l], vz = z[l];
    if (ui.mode === 'move') { z[l] = va; a[src.l] = null; UI.msg(`${va} nach Strip ${stripName(i)} (B${b + 1}) verschoben.`); }
    else if (ui.mode === 'dup') { z[l] = va; UI.msg(`${va} zusätzlich auf Strip ${stripName(i)} (B${b + 1}).`); }
    else { z[l] = va; a[src.l] = vz; UI.msg('Zuweisungen getauscht.'); }
  }
  function cellClick(b, i, l, e) {
    const id = cell(b, i, l)[l];
    const ch = id && M().channels[id];
    switch (ui.mode) {
      case 'assign':
        if (!ui.sel.length) { if (ch) App.setAccess(id); UI.msg('Zuerst links einen oder mehrere Kanäle markieren.'); return; }
        assignAt(b, i, l, ui.sel); break;
      case 'clear': cell(b, i, l)[l] = null; break;
      case 'access': if (ch) App.setAccess(id); break;
      case 'colour': if (ch) ch.color = ui.colour; break;
      default: twoStep(b, i, l);
    }
    void e;
    UI.changed();
  }

  /* ---------------- Kanalliste ---------------- */
  function channelList() {
    const wrap = h('div', { class: 'sa2-list scroll' });
    let key = '';
    const list = () => (ui.filter === 'ALL' ? Model.chList(M()) : Model.chList(M(), ui.filter));
    UI.bind(() => {
      const L = list();
      const loc = locations();
      const k = [ui.filter, ui.sel.join(','), App.sys.id, App.sys.access, L.map((c) => c.id + c.label + c.fmt + c.color + (loc[c.id] || []).join()).join('|')].join('#');
      if (k === key) return; key = k;
      wrap.textContent = '';
      for (const c of L) {
        const sel = ui.sel.includes(c.id);
        const where = loc[c.id] || [];
        const row = h('div', { class: 'sa2-row' + (sel ? ' sel' : '') + (App.ach() && App.ach().id === c.id ? ' acc' : ''), draggable: 'true' },
          h('span', { class: 'sa2-dot', style: { background: c.color || 'transparent' } }),
          h('span', { class: 'sa2-n' }, Model.chName(c)),
          h('span', { class: 'sa2-l' }, c.label || ''),
          h('span', { class: 'badge sa2-f' }, c.fmt === 'mono' ? 'M' : c.fmt === 'stereo' ? 'ST' : '5.1'),
          h('span', { class: 'sa2-w', 'data-tip': where.length ? 'Zugewiesen: ' + where.join(', ') : 'Keinem Streifen zugewiesen' }, where.length ? where[0] + (where.length > 1 ? ` +${where.length - 1}` : '') : '–'),
          W.hbar(() => Engine.lvl(c.id, 'Post Fader')));
        row.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          if (e.ctrlKey || e.metaKey) ui.sel = sel ? ui.sel.filter((x) => x !== c.id) : [...ui.sel, c.id];
          else if (e.shiftKey && ui.anchor) {
            const a = L.findIndex((x) => x.id === ui.anchor), z = L.findIndex((x) => x.id === c.id);
            ui.sel = L.slice(Math.min(a, z), Math.max(a, z) + 1).map((x) => x.id);
          } else if (!sel || ui.sel.length > 1) { ui.sel = [c.id]; }
          if (!e.shiftKey) ui.anchor = c.id;
          UI.changed(true);
        });
        row.addEventListener('dblclick', () => App.setAccess(c.id));
        row.addEventListener('dragstart', (e) => { const ids = ui.sel.includes(c.id) ? ui.sel : [c.id]; e.dataTransfer.setData('text/plain', JSON.stringify({ ids })); e.dataTransfer.effectAllowed = 'copy'; });
        row.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          UI.ctx(e, [
            { head: `${Model.chName(c)}  ${c.label}` },
            { label: 'Channel to Access', action: () => App.setAccess(c.id) },
            { label: 'Edit Label …', action: () => editLabel(c) },
            { label: 'Format', dis: c.type !== 'INP', sub: [['mono', 'Mono'], ['stereo', 'Stereo'], ['5.1', 'Surround 5.1']].map(([f, l]) => ({ label: l, check: c.fmt === f, action: () => setFmt(c, f) })) },
            { label: 'Colour', sub: [...COLOURS.map((col, n) => ({ label: `Farbe ${n + 1}`, check: c.color === col, action: () => { c.color = col; } })), { label: 'Keine Farbe', check: !c.color, action: () => { c.color = null; } }] },
          ]);
        });
        wrap.append(row);
      }
    });
    const tabs = h('div', { class: 'sa2-tabs' }, ...['INP', 'GRP', 'AUX', 'SUM', 'VCA', 'ALL'].map((t) => UI.btn(t === 'ALL' ? 'All' : t, { cls: 'small', on: () => ui.filter === t, onCls: 'on-blue', click: () => { ui.filter = t; } })));
    const info = h('div', { class: 'sa2-selinfo' });
    UI.bind(() => { info.textContent = ui.sel.length ? `${ui.sel.length} markiert: ${ui.sel.slice(0, 4).join(', ')}${ui.sel.length > 4 ? ' …' : ''}` : 'Kanäle markieren (Strg/Umschalt für mehrere), dann Streifen anklicken oder hinüberziehen'; });
    return h('div', { class: 'panel sa2-left' }, h('div', { class: 'sa2-h' }, 'Channels'), tabs,
      h('div', { class: 'sa2-head' }, h('span'), h('span', {}, 'Channel'), h('span', {}, 'Label'), h('span', {}, 'Fmt'), h('span', {}, 'Strip'), h('span', {}, 'Level')),
      wrap, info,
      h('div', { class: 'g2' },
        UI.btn('Clear Selection', { cls: 'small', dis: () => !ui.sel.length, click: () => { ui.sel = []; } }),
        UI.btn('Select All', { cls: 'small', click: () => { ui.sel = (ui.filter === 'ALL' ? Model.chList(M()) : Model.chList(M(), ui.filter)).map((c) => c.id); } })));
  }

  /* ---------------- Oberflächen-Übersicht ---------------- */
  function surface() {
    const area = h('div', { class: 'sa2-bays scroll' });
    let key = '';
    UI.bind(() => {
      const b = ui.bank;
      const k = [b, ui.mode, JSON.stringify(ui.pick), JSON.stringify(D().banks[b]), D().layer.join(''), D().bank, App.sys.access, App.sys.id,
        Model.chList(M()).map((c) => c.label + c.color + c.fmt).join('|')].join('#');
      if (k === key) return; key = k;
      area.textContent = '';
      for (const bay of bays()) {
        const strips = h('div', { class: 'sa2-strips' });
        for (let i = bay.from; i < bay.to; i++) {
          const col = h('div', { class: 'sa2-col' }, h('div', { class: 'sa2-sn' }, bay.main ? `Main ${i - P().strips + 1}` : `Strip ${i + 1}`));
          for (const l of [0, 1]) {
            const id = cell(b, i, l)[l];
            const ch = id && M().channels[id];
            const onSurface = D().bank === b && (D().layer[i] || 0) === l;
            const picked = ui.pick && ui.pick.b === b && ui.pick.i === i && ui.pick.l === l;
            const c = h('div', { class: 'sa2-cell t-' + (ch ? Model.TYPE_INFO[ch.type].tint : 'none') + (onSurface ? ' live' : '') + (picked ? ' pick' : '') + (ch && App.ach() && App.ach().id === id ? ' acc' : ''), draggable: ch ? 'true' : 'false' },
              h('div', { class: 'sa2-cbar', style: { background: ch && ch.color ? ch.color : 'transparent' } }),
              h('div', { class: 'sa2-cl' }, l ? '2nd' : '1st'),
              h('div', { class: 'sa2-cn' }, ch ? Model.chName(ch) : ''),
              h('div', { class: 'sa2-clab' }, ch ? (ch.label || Model.chName(ch)) : ''),
              ch ? W.hbar(() => Engine.lvl(id, 'Post Fader')) : h('div', { class: 'hbar off' }));
            c.dataset.tip = ch ? `${Model.chName(ch)} ${ch.label}${onSurface ? '\n(liegt gerade auf der Oberfläche)' : ''}\nDoppelklick: Label bearbeiten` : 'leer';
            c.addEventListener('click', (e) => cellClick(b, i, l, e));
            c.addEventListener('dblclick', () => { if (ch) editLabel(ch); });
            c.addEventListener('contextmenu', (e) => {
              e.preventDefault();
              UI.ctx(e, [
                { head: `B${b + 1} · ${bay.main ? 'Main ' + (i - P().strips + 1) : 'Strip ' + (i + 1)} · ${l ? '2nd' : '1st'} Layer` },
                { label: 'Channel to Access', dis: !ch, action: () => App.setAccess(id) },
                { label: 'Edit Label …', dis: !ch, action: () => editLabel(ch) },
                { label: 'Clear', dis: !ch, action: () => { cell(b, i, l)[l] = null; } },
                { label: 'Assign selected channels here', dis: !ui.sel.length, action: () => assignAt(b, i, l, ui.sel) },
                { label: 'Show this layer on the surface', action: () => { D().bank = b; D().layer[i] = l; } },
              ]);
            });
            c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', JSON.stringify({ from: { b, i, l } })); e.dataTransfer.effectAllowed = 'copyMove'; });
            c.addEventListener('dragover', (e) => { e.preventDefault(); c.classList.add('drop'); });
            c.addEventListener('dragleave', () => c.classList.remove('drop'));
            c.addEventListener('drop', (e) => {
              e.preventDefault(); c.classList.remove('drop');
              let d = null; try { d = JSON.parse(e.dataTransfer.getData('text/plain')); } catch (err) { return; }
              if (d.ids) assignAt(b, i, l, d.ids);
              else if (d.from) {
                const a = cell(d.from.b, d.from.i, d.from.l), z = cell(b, i, l);
                const va = a[d.from.l];
                if (e.ctrlKey || e.altKey) z[l] = va; else { const vz = z[l]; z[l] = va; a[d.from.l] = vz; }
              }
              UI.changed();
            });
            col.append(c);
          }
          strips.append(col);
        }
        area.append(h('div', { class: 'sa2-bay' + (bay.main ? ' main' : '') }, h('div', { class: 'sa2-bh' }, bay.name), strips));
      }
    });
    return area;
  }

  Pages['strip-assign'] = {
    title: 'Strip Assign',
    render(root) {
      if (ui.bank == null || ui.bank > 5) ui.bank = D().bank;
      const bankTabs = h('div', { class: 'sa2-banks' }, ...[0, 1, 2, 3, 4, 5].map((b) => {
        const t = UI.btn('', { cls: 'sa2-bank', text: () => `B${b + 1}` + (D().bank === b ? '  ●' : ''), on: () => ui.bank === b, onCls: 'on-blue', tip: 'Bank anzeigen (● = aktive Bank an der Oberfläche)', click: () => { ui.bank = b; ui.pick = null; } });
        t.addEventListener('dblclick', () => { D().bank = b; UI.changed(); });
        return t;
      }), UI.btn('Activate Bank', { cls: 'small', dis: () => D().bank === ui.bank, tip: 'Angezeigte Bank auf der Oberfläche aktiv schalten', click: () => { D().bank = ui.bank; } }));
      const modes = h('div', { class: 'sa2-modes' }, ...MODES.map(([m, l, tip]) => UI.btn(l, { cls: 'sa2-mode', on: () => ui.mode === m, onCls: m === 'clear' ? 'on-red' : 'on-white', tip, click: () => { ui.mode = m; ui.pick = null; } })));
      const pal = h('div', { class: 'sa2-pal' }, ...COLOURS.map((col) => {
        const d = h('div', { class: 'sa2-sw', style: { background: col } });
        UI.bind(() => d.classList.toggle('on', ui.colour === col));
        d.addEventListener('click', () => { ui.colour = col; ui.mode = 'colour'; UI.changed(true); });
        return d;
      }), UI.btn('Apply to selection', { cls: 'small', dis: () => !ui.sel.length, click: () => { for (const id of ui.sel) M().channels[id].color = ui.colour; } }),
      UI.btn('No Colour', { cls: 'small', dis: () => !ui.sel.length, click: () => { for (const id of ui.sel) M().channels[id].color = null; } }));
      UI.bind(() => { pal.style.display = ui.mode === 'colour' ? '' : 'none'; });
      const status = h('div', { class: 'sa2-status' });
      UI.bind(() => {
        const m = MODES.find((x) => x[0] === ui.mode);
        status.textContent = ui.pick ? `Quelle: B${ui.pick.b + 1} · ${stripName(ui.pick.i)} (${ui.pick.l ? '2nd' : '1st'}) – jetzt Zielstreifen anklicken` : m[2];
      });
      root.append(h('div', { class: 'sa2' }, channelList(),
        h('div', { class: 'panel sa2-main' },
          h('div', { class: 'sa2-top' }, bankTabs, h('div', { class: 'grow' }), modes),
          pal, status, surface(),
          h('div', { class: 'sa2-legend hint' }, 'Jede Spalte = ein Faderstreifen, oben 1st Layer, unten 2nd Layer. Hell umrandet = liegt aktuell auf der Oberfläche. Ziehen & Ablegen: Kanal aus der Liste → Streifen = zuweisen; Streifen → Streifen = tauschen (mit Strg/Alt: duplizieren). Die klassische Faderansicht findest du unter Strip Faders (Strg+9 erneut).'))));
    },
  };
})();
