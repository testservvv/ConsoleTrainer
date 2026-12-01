'use strict';
/* =====================================================================
   Strip Assign (Layout ab Software 10.12), eigene Umsetzung:
   oben "Strips" mit einer Zeile pro Bank (Abschnitte wie an der
   Oberfläche: linke Kanalstreifen | Main | rechte Kanalstreifen),
   unten die einblendbare Kanalliste "Channels".
   ===================================================================== */
(() => {
  const { h, icon } = U;
  const M = () => App.sys.mixer;
  const D = () => App.sys.mixer.desk;
  const P = () => Model.PRODUCTS[App.product];
  const COLOURS = [['Red', '#e5484d'], ['Orange', '#f76b15'], ['Yellow', '#ffc53d'], ['Green', '#46a758'], ['Teal', '#12a594'], ['Blue', '#0a84ff'], ['Indigo', '#3e63dd'], ['Purple', '#8e4ec6'], ['Pink', '#d6409f'], ['White', '#e8e8e8']];
  const TYPES = [['INP', 'Inputs'], ['GRP', 'Groups'], ['AUX', 'Auxes'], ['SUM', 'Sums'], ['VCA', 'VCAs']];
  Object.assign(U.I, {
    sa_move: '<svg width="22" height="20" viewBox="0 0 22 20"><rect x="2" y="8" width="8" height="10" rx="1.5" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M9 4h9m0 0-3-3m3 3-3 3" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sa_dup: '<svg width="22" height="20" viewBox="0 0 22 20"><rect x="2" y="8" width="7" height="10" rx="1.5" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="13" y="8" width="7" height="10" rx="1.5" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M5.5 5C7 1.5 15 1.5 16.5 5" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>',
    sa_swap: '<svg width="22" height="20" viewBox="0 0 22 20"><rect x="2" y="9" width="7" height="9" rx="1.5" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="13" y="9" width="7" height="9" rx="1.5" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M5 6c1-4 11-4 12 0M5 6l-1.5-2M17 6l1.5-2" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    sa_trash: '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M4 5h12M8 5V3h4v2M5.5 5l1 12h7l1-12M8.5 8v6M11.5 8v6" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
    sa_label: '<svg width="26" height="20" viewBox="0 0 26 20"><text x="13" y="11" text-anchor="middle" font-size="8" font-family="Arial" font-weight="700" fill="currentColor">ABC</text><path d="M3 15h20" stroke="currentColor" stroke-width="1.4"/></svg>',
    sa_color: '<svg width="22" height="20" viewBox="0 0 22 20"><circle cx="8" cy="8" r="5" fill="currentColor" opacity=".9"/><circle cx="14" cy="8" r="5" fill="currentColor" opacity=".55"/><circle cx="11" cy="13" r="5" fill="currentColor" opacity=".35"/></svg>',
    sa_access: '<svg width="22" height="20" viewBox="0 0 22 20"><circle cx="11" cy="10" r="8" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="11" cy="10" r="5" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="11" cy="10" r="2" fill="currentColor"/></svg>',
    sa_flip: '<svg width="22" height="20" viewBox="0 0 22 20"><path d="M17 8a6 6 0 0 0-11-2M5 12a6 6 0 0 0 11 2M6 3v3h3M16 17v-3h-3" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sa_eye: '<svg width="22" height="20" viewBox="0 0 22 20"><path d="M2 10s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="11" cy="10" r="2.6" fill="currentColor"/></svg>',
    sa_view: '<svg width="22" height="20" viewBox="0 0 22 20"><rect x="3" y="2" width="16" height="7" rx="3.5" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="15.5" cy="5.5" r="2" fill="currentColor"/><rect x="3" y="11" width="16" height="7" rx="3.5" fill="currentColor"/><circle cx="6.5" cy="14.5" r="2" fill="#222"/></svg>',
    sa_format: '<svg width="20" height="20" viewBox="0 0 20 20"><rect x="2.5" y="2.5" width="15" height="15" rx="3" stroke="currentColor" stroke-width="1.4" fill="none"/><circle cx="7" cy="7" r="1.3" fill="currentColor"/><circle cx="13" cy="7" r="1.3" fill="currentColor"/><circle cx="7" cy="13" r="1.3" fill="currentColor"/><circle cx="13" cy="13" r="1.3" fill="currentColor"/></svg>',
  });
  const ui = {
    layer: 0, showList: true, type: 'INP', labels: true, meters: true,
    chSel: [], chAnchor: null, sel: [], anchor: null, pending: null,
  };
  const key = (b, i) => b + ':' + i;
  const parseKey = (k) => { const [b, i] = k.split(':').map(Number); return { b, i }; };
  const slot = (b, i) => D().banks[b][i];
  const idAt = (b, i) => slot(b, i)[ui.layer];
  const chAt = (b, i) => { const id = idAt(b, i); return id ? M().channels[id] : null; };

  /* Abschnitte: linke Kanalstreifen | Main | rechte Kanalstreifen */
  function sections() {
    const p = P();
    const half = Math.ceil(p.strips / 2);
    const out = [];
    if (p.strips) out.push({ name: `Strips 1-${half}`, idx: range(0, half) });
    out.push({ name: 'Main', idx: range(p.strips, p.strips + p.main) });
    if (p.strips > half) out.push({ name: `Strips ${half + 1}-${p.strips}`, idx: range(half, p.strips) });
    return out;
  }
  function range(a, b) { const r = []; for (let i = a; i < b; i++) r.push(i); return r; }
  const allIdx = () => sections().flatMap((s) => s.idx);
  function sectionOf(i) { return sections().find((s) => s.idx.includes(i)); }
  const chText = (c) => (ui.labels && c.label ? c.label : `${c.type} ${c.num}`);

  /* kleines senkrechtes Meter (grün) */
  function vmeter(idFn) {
    const fill = h('div', { class: 'sa3-mf' }), pk = h('div', { class: 'sa3-mp' });
    const el = h('div', { class: 'sa3-m' }, fill, pk);
    let lv = -1, lp = -1;
    W.meters.add({ el, update() {
      const id = idFn();
      const ch = id && M().channels[id];
      const d = ch ? Engine.meter(id, 'Post Fader', Model.legs(ch.fmt).length) : null;
      const v = d ? W.mpos(Math.max(...d.v)) : 0, p = d ? W.mpos(Math.max(...d.pk)) : 0;
      if (Math.abs(v - lv) > 0.004) { fill.style.height = v * 100 + '%'; fill.classList.toggle('hot', v > 0.85); lv = v; }
      if (Math.abs(p - lp) > 0.004) { pk.style.bottom = p * 100 + '%'; pk.style.display = p > 0.02 ? '' : 'none'; lp = p; }
    } });
    return el;
  }

  /* ---------------- Operationen ---------------- */
  function ordered(list) { return [...list].map(parseKey).sort((x, y) => (x.b - y.b) || (allIdx().indexOf(x.i) - allIdx().indexOf(y.i))); }
  function assignFrom(b, i, ids) {
    const sec = sectionOf(i).idx;
    let pos = sec.indexOf(i), n = 0;
    for (const id of ids) { if (pos >= sec.length) break; slot(b, sec[pos])[ui.layer] = id; pos++; n++; }
    ui.sel = sec.slice(sec.indexOf(i), sec.indexOf(i) + n).map((x) => key(b, x));
    UI.msg(n < ids.length ? `${n} von ${ids.length} Kanälen zugewiesen – Ende des Abschnitts erreicht.` : `${n} Kanal/Kanäle ab ${stripName(i)} in Bank ${b + 1} zugewiesen.`);
    if (typeof Help !== 'undefined') Help.flag('newStripAssign');
  }
  function stripName(i) { return i < P().strips ? `Strip ${i + 1}` : `Main ${i - P().strips + 1}`; }
  function runPending(b, i) {
    const src = ordered(ui.sel);
    const op = ui.pending;
    ui.pending = null;
    if (!src.length) return;
    const sec = sectionOf(i).idx;
    const start = sec.indexOf(i);
    const targets = src.map((_, n) => sec[start + n]).filter((x) => x !== undefined);
    const vals = src.map((s) => slot(s.b, s.i)[ui.layer]);
    if (op === 'swap') {
      targets.forEach((t, n) => { const a = slot(src[n].b, src[n].i), z = slot(b, t); const tmp = z[ui.layer]; z[ui.layer] = a[ui.layer]; a[ui.layer] = tmp; });
      UI.msg('Zuweisungen getauscht.');
    } else {
      if (op === 'move') src.forEach((s) => { slot(s.b, s.i)[ui.layer] = null; });
      targets.forEach((t, n) => { slot(b, t)[ui.layer] = vals[n]; });
      UI.msg(op === 'move' ? `${targets.length} Streifen verschoben.` : `${targets.length} Streifen dupliziert.`);
    }
    ui.sel = targets.map((t) => key(b, t));
  }
  function stripClick(b, i, e) {
    const k = key(b, i);
    if (ui.pending) { runPending(b, i); UI.changed(); return; }
    if (ui.showList && ui.chSel.length && !e.ctrlKey && !e.metaKey && !e.shiftKey) { assignFrom(b, i, ui.chSel); ui.chSel = []; UI.changed(); return; }
    if (e.ctrlKey || e.metaKey) ui.sel = ui.sel.includes(k) ? ui.sel.filter((x) => x !== k) : [...ui.sel, k];
    else if (e.shiftKey && ui.anchor) {
      const a = parseKey(ui.anchor), all = allIdx();
      if (a.b === b) { const x = all.indexOf(a.i), y = all.indexOf(i); ui.sel = all.slice(Math.min(x, y), Math.max(x, y) + 1).map((n) => key(b, n)); }
    } else ui.sel = ui.sel.length === 1 && ui.sel[0] === k ? [] : [k];
    if (!e.shiftKey) ui.anchor = k;
    UI.changed(true);
  }
  const selChannels = () => ordered(ui.sel).map((s) => chAt(s.b, s.i)).filter(Boolean);
  function colourMenu(anchor, targets) {
    const r = UI.rectApp(anchor);
    UI.menu({ x: r.x, y: r.y + r.h + 4 }, [...COLOURS.map(([n, c]) => ({ label: n, action: () => { for (const ch of targets()) ch.color = c; } })), { sep: true }, { label: 'No Colour', action: () => { for (const ch of targets()) ch.color = null; } }], 0, 'sa3-colmenu');
    document.querySelectorAll('.sa3-colmenu .mi').forEach((mi, n) => { if (COLOURS[n]) mi.prepend(h('span', { class: 'sa3-swatch', style: { background: COLOURS[n][1] } })); });
  }
  function editLabel(ch) { if (ch) UI.prompt(`User Label – ${Model.chName(ch)}`, ch.label, (v) => { ch.label = v.slice(0, 16); UI.changed(); }, { max: 16 }); }
  function formatMenu(anchor, ch) {
    if (!ch || ch.type !== 'INP') { UI.msg('Das Format lässt sich hier nur für Input-Kanäle ändern.'); return; }
    const r = UI.rectApp(anchor);
    UI.menu({ x: r.x, y: r.y - 150 }, [['mono', 'Mono'], ['stereo', 'Stereo'], ['5.1', 'Surround 5.1']].map(([f, l]) => ({ label: l, check: ch.fmt === f, action: () => {
      if (ch.fmt === f) return;
      UI.confirm(`Change ${Model.chName(ch)} to ${l}?\nDie Eingangsverbindungen des Kanals werden getrennt.`, () => {
        for (const k of Object.keys(M().conn)) if (k.startsWith(`dsp:${ch.id}:in:`) || M().conn[k].startsWith(`dsp:${ch.id}:`)) delete M().conn[k];
        ch.fmt = f; UI.changed();
      }, { title: 'Format' });
    } })));
  }

  /* ---------------- Strips-Bereich ---------------- */
  function tbtn(label, ico, o) { return UI.btn(label, Object.assign({ ico, cls: 'sa3-tb' }, o)); }
  function stripsPanel() {
    const none = () => !ui.sel.length;
    const empty = () => !selChannels().length;
    const tools = h('div', { class: 'sa3-tools' },
      tbtn('Move', 'sa_move', { dis: empty, on: () => ui.pending === 'move', onCls: 'on-blue', tip: 'Streifen auswählen, Move drücken, dann Zielstreifen anklicken', click: () => { ui.pending = ui.pending === 'move' ? null : 'move'; } }),
      tbtn('Duplicate', 'sa_dup', { dis: empty, on: () => ui.pending === 'dup', onCls: 'on-blue', tip: 'Auswahl auf einen weiteren Streifen kopieren', click: () => { ui.pending = ui.pending === 'dup' ? null : 'dup'; } }),
      tbtn('Swap', 'sa_swap', { dis: none, on: () => ui.pending === 'swap', onCls: 'on-blue', tip: 'Auswahl mit dem Zielstreifen tauschen', click: () => { ui.pending = ui.pending === 'swap' ? null : 'swap'; } }),
      tbtn('Remove', 'sa_trash', { dis: empty, tip: 'Zuweisung der ausgewählten Streifen entfernen', click: () => { for (const s of ordered(ui.sel)) slot(s.b, s.i)[ui.layer] = null; UI.msg('Zuweisung entfernt.'); } }),
      tbtn('Label', 'sa_label', { dis: empty, click: () => editLabel(selChannels()[0]) }),
      (() => { const b = tbtn('Color', 'sa_color', { dis: empty, click: () => colourMenu(b, selChannels) }); return b; })(),
      tbtn('Access', 'sa_access', { dis: empty, click: () => App.setAccess(selChannels()[0].id) }));
    const right = h('div', { class: 'sa3-tools' },
      tbtn('Flip Layer', 'sa_flip', { on: () => ui.layer === 1, onCls: 'on-white', tip: 'Zwischen 1st und 2nd Layer umschalten', click: () => { ui.layer = ui.layer ? 0 : 1; ui.pending = null; } }),
      tbtn('Channel List', 'sa_eye', { on: () => ui.showList, onCls: 'on-blue', click: () => { ui.showList = !ui.showList; } }),
      (() => { const b = tbtn('View', 'sa_view', { click: () => { const r = UI.rectApp(b); UI.menu({ x: r.x + r.w, y: r.y + r.h + 4, alignRight: true }, [
        { label: 'Show User Labels', check: ui.labels, action: () => { ui.labels = !ui.labels; } },
        { label: 'Show Meters', check: ui.meters, action: () => { ui.meters = !ui.meters; } },
      ]); } }); return b; })());
    const head = h('div', { class: 'sa3-phead' }, h('div', { class: 'sa3-title' }, 'Strips'), tools, h('div', { class: 'grow' }), right);
    const status = h('div', { class: 'sa3-status' });
    UI.bind(() => {
      status.textContent = ui.pending ? { move: 'MOVE: Zielstreifen anklicken', dup: 'DUPLICATE: Zielstreifen anklicken', swap: 'SWAP: Zielstreifen anklicken' }[ui.pending]
        : ui.chSel.length ? `${ui.chSel.length} Kanal/Kanäle gewählt – Streifen anklicken oder Kanäle auf einen Streifen ziehen`
          : (ui.layer ? '2nd Layer · ' : '1st Layer · ') + 'Klick: Streifen wählen (Strg/Umschalt = mehrere) · Doppelklick: Access · Bank-Taste: Bank aktivieren';
    });
    const grid = h('div', { class: 'sa3-grid scroll' });
    let k0 = '';
    UI.bind(() => {
      const k = [ui.layer, ui.sel.join(), ui.labels, ui.meters, D().bank, D().layer.join(''), JSON.stringify(D().banks), App.sys.id, App.sys.access,
        Model.chList(M()).map((c) => c.label + c.color).join('|')].join('#');
      if (k === k0) return; k0 = k;
      grid.textContent = '';
      const secs = sections();
      const cols = '64px ' + secs.map((s) => s.idx.length + 'fr').join(' ');
      const headRow = h('div', { class: 'sa3-row sa3-hrow' }, h('div', { class: 'sa3-bankh' }, 'Banks'), ...secs.map((s) => h('div', { class: 'sa3-sech' }, s.name)));
      headRow.style.gridTemplateColumns = cols;
      grid.append(headRow);
      for (let b = 0; b < 6; b++) {
        const row = h('div', { class: 'sa3-row' });
        row.style.gridTemplateColumns = cols;
        const bb = UI.btn(String(b + 1), { cls: 'sa3-bank', on: () => D().bank === b, onCls: 'on-white', tip: 'Bank an der Oberfläche aktivieren', click: () => { D().bank = b; } });
        row.append(h('div', { class: 'sa3-bankc' }, bb));
        for (const s of secs) {
          const sec = h('div', { class: 'sa3-sec' });
          sec.style.gridTemplateColumns = `repeat(${s.idx.length}, minmax(0, 1fr))`;
          for (const i of s.idx) {
            const id = idAt(b, i);
            const ch = id && M().channels[id];
            const k2 = key(b, i);
            const live = D().bank === b && (D().layer[i] || 0) === ui.layer;
            const t = h('div', { class: 'sa3-strip' + (ch ? '' : ' empty') + (ui.sel.includes(k2) ? ' sel' : '') + (ch && App.sys.access === id ? ' acc' : '') + (live ? ' live' : ''), draggable: ch ? 'true' : 'false' });
            if (ch) {
              if (ui.meters) t.append(vmeter(() => idAt(b, i)));
              t.append(h('div', { class: 'sa3-txt' }, chText(ch)), h('div', { class: 'sa3-cb', style: { background: ch.color || '#5a5a5a' } }));
              t.dataset.tip = `${stripName(i)} · Bank ${b + 1}\n${Model.chName(ch)}${ch.label ? '  ' + ch.label : ''}`;
            }
            t.addEventListener('click', (e) => stripClick(b, i, e));
            t.addEventListener('dblclick', () => { if (ch) App.setAccess(id); });
            t.addEventListener('contextmenu', (e) => {
              e.preventDefault();
              if (!ui.sel.includes(k2)) { ui.sel = [k2]; ui.anchor = k2; UI.changed(true); }
              UI.ctx(e, [
                { head: `Bank ${b + 1} · ${stripName(i)} · ${ui.layer ? '2nd' : '1st'} Layer` },
                { label: 'Access', dis: !ch, action: () => App.setAccess(id) },
                { label: 'Label …', dis: !ch, action: () => editLabel(ch) },
                { label: 'Move to …', dis: !ch, action: () => { ui.pending = 'move'; } },
                { label: 'Duplicate to …', dis: !ch, action: () => { ui.pending = 'dup'; } },
                { label: 'Swap with …', action: () => { ui.pending = 'swap'; } },
                { label: 'Remove', dis: !ch, action: () => { slot(b, i)[ui.layer] = null; } },
              ]);
            });
            t.addEventListener('dragstart', (e) => { const keys = ui.sel.includes(k2) ? ui.sel : [k2]; ui.sel = keys; e.dataTransfer.setData('text/plain', JSON.stringify({ strips: keys })); });
            t.addEventListener('dragover', (e) => { e.preventDefault(); t.classList.add('drop'); });
            t.addEventListener('dragleave', () => t.classList.remove('drop'));
            t.addEventListener('drop', (e) => {
              e.preventDefault(); t.classList.remove('drop');
              let d; try { d = JSON.parse(e.dataTransfer.getData('text/plain')); } catch (err) { return; }
              if (d.ids) { assignFrom(b, i, d.ids); ui.chSel = []; }
              else if (d.strips) { ui.sel = d.strips; ui.pending = e.ctrlKey || e.altKey ? 'dup' : 'move'; runPending(b, i); }
              UI.changed();
            });
            sec.append(t);
          }
          row.append(sec);
        }
        grid.append(row);
      }
    });
    return h('div', { class: 'panel sa3-strips' }, head, grid, status);
  }

  /* ---------------- Channels-Bereich ---------------- */
  function channelsPanel() {
    const list = () => Model.chList(M(), ui.type);
    const firstSel = () => (ui.chSel.length ? M().channels[ui.chSel[0]] : null);
    const typeBtn = UI.btn('', { cls: 'sa3-type', text: () => (TYPES.find((t) => t[0] === ui.type) || TYPES[0])[1] + '\nChannel Type', click: () => {
      const r = UI.rectApp(typeBtn);
      UI.menu({ x: r.x, y: r.y - 240 }, TYPES.map(([t, l]) => ({ label: l, check: ui.type === t, action: () => { ui.type = t; ui.chSel = []; } })));
    } });
    const fmtBtn = tbtn('Format', 'sa_format', { dis: () => !firstSel() || firstSel().type !== 'INP', click: () => formatMenu(fmtBtn, firstSel()) });
    const colBtn = tbtn('Color', 'sa_color', { dis: () => !ui.chSel.length, click: () => colourMenu(colBtn, () => ui.chSel.map((id) => M().channels[id])) });
    const head = h('div', { class: 'sa3-phead' }, h('div', { class: 'sa3-title' }, 'Channels'), h('div', { class: 'sa3-tools' }, typeBtn, fmtBtn,
      tbtn('Label', 'sa_label', { dis: () => !firstSel(), click: () => editLabel(firstSel()) }), colBtn,
      tbtn('Access', 'sa_access', { dis: () => !firstSel(), click: () => App.setAccess(firstSel().id) })), h('div', { class: 'grow' }),
      UI.btn('', { cls: 'sa3-close', text: () => 'x\nClose', click: () => { ui.showList = false; } }));
    const strip = h('div', { class: 'sa3-chs scroll' });
    let k0 = '';
    UI.bind(() => {
      const L = list();
      const k = [ui.type, ui.chSel.join(), ui.labels, App.sys.id, L.map((c) => c.label + c.color + c.fmt).join('|')].join('#');
      if (k === k0) return; k0 = k;
      strip.textContent = '';
      for (let g = 0; g < L.length; g += 8) {
        const grp = h('div', { class: 'sa3-chg' });
        for (const c of L.slice(g, g + 8)) {
          const sel = ui.chSel.includes(c.id);
          const t = h('div', { class: 'sa3-ch' + (sel ? ' sel' : ''), draggable: 'true' },
            h('div', { class: 'sa3-chn' }, String(c.num)),
            h('div', { class: 'sa3-chtile' }, h('div', { class: 'sa3-txt' }, chText(c)), h('div', { class: 'sa3-cb', style: { background: c.color || '#e8e8e8' } })),
            h('div', { class: 'sa3-chf' }, c.fmt === 'mono' ? 'M' : c.fmt === 'stereo' ? 'ST' : '5.1'));
          t.dataset.tip = `${Model.chName(c)}${c.label ? '  ' + c.label : ''}`;
          t.addEventListener('click', (e) => {
            if (e.ctrlKey || e.metaKey) ui.chSel = sel ? ui.chSel.filter((x) => x !== c.id) : [...ui.chSel, c.id];
            else if (e.shiftKey && ui.chAnchor) { const a = L.findIndex((x) => x.id === ui.chAnchor), z = L.findIndex((x) => x.id === c.id); ui.chSel = L.slice(Math.min(a, z), Math.max(a, z) + 1).map((x) => x.id); }
            else ui.chSel = sel && ui.chSel.length === 1 ? [] : [c.id];
            if (!e.shiftKey) ui.chAnchor = c.id;
            UI.changed(true);
          });
          t.addEventListener('dblclick', () => App.setAccess(c.id));
          t.addEventListener('dragstart', (e) => { const ids = ui.chSel.includes(c.id) ? ui.chSel : [c.id]; e.dataTransfer.setData('text/plain', JSON.stringify({ ids })); });
          grp.append(t);
        }
        strip.append(grp);
      }
    });
    const el = h('div', { class: 'panel sa3-channels' }, head, strip);
    UI.bind(() => { el.style.display = ui.showList ? '' : 'none'; });
    return el;
  }

  Pages['strip-assign'] = {
    title: 'Strip Assign',
    render(root) {
      ui.pending = null;
      root.append(h('div', { class: 'sa3' }, stripsPanel(), channelsPanel()));
    },
    onKey(e) { if (e.key === 'Escape') { ui.pending = null; ui.sel = []; ui.chSel = []; UI.changed(true); } },
  };
})();
