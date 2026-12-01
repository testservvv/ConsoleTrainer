'use strict';
/* =====================================================================
   Signal List: Quellen ↔ Ziele verbinden, Labels, Signalparameter
   ===================================================================== */
const SignalList = (() => {
  const { h, icon } = U;
  const sl = {
    src: { dir: null, sel: [], anchor: null, view: 'browse' },
    dst: { dir: null, sel: [], anchor: null, view: 'browse' },
    slot: 'A', step: false, follow: false, tips: true, showLabel: true, showDesc: true,
  };
  const M = () => App.sys.mixer;
  const sigs = () => Model.signals(App.sys);
  const isDspIn = (s) => !!s.dspIn;
  const connKey = (s) => (isDspIn(s) ? `${s.id}#${sl.slot}` : s.id);
  const connOf = (s) => M().conn[connKey(s)] || null;
  const lbl = (s) => Model.sigLabel(App.sys, s);
  const shrt = (s) => Model.sigShort(App.sys, s);

  function filtered(side) {
    const S = sigs();
    const st = sl[side];
    let list = side === 'src' ? S.src : S.dst;
    if (st.view === 'sod' && side === 'src') {
      const want = new Set(sl.dst.sel.map((id) => M().conn[(S.byId.get(id) && isDspIn(S.byId.get(id))) ? `${id}#${sl.slot}` : id]).filter(Boolean));
      return list.filter((s) => want.has(s.id));
    }
    if (st.view === 'dos' && side === 'dst') {
      const want = new Set(sl.src.sel);
      return list.filter((s) => want.has(connOf(s)));
    }
    if (st.dir) {
      if (st.dir[0] === 'User Lists') { const ul = M().userLists.find((u) => u.name === st.dir[1]); const ids = new Set(ul ? ul.ids : []); list = list.filter((s) => ids.has(s.id)); }
      else list = list.filter((s) => s.path[0] === st.dir[0] && (!st.dir[1] || s.path[1] === st.dir[1]));
    }
    return list;
  }
  function dirMenu(side, root, anchor) {
    const S = sigs();
    const list = side === 'src' ? S.src : S.dst;
    let subs;
    if (root === 'User Lists') subs = M().userLists.map((u) => u.name);
    else subs = [...new Set(list.filter((s) => s.path[0] === root).map((s) => s.path[1]))];
    const r = UI.rectApp(anchor);
    UI.menu({ x: r.x, y: r.y + r.h + 4 }, subs.length ? subs.map((n) => ({ label: n, action: () => { sl[side].dir = [root, n]; sl[side].view = 'browse'; } })) : [{ label: root === 'User Lists' ? '(keine User Lists – per Rechtsklick „Add to User List“ anlegen)' : '(leer – offline noch keine externen Signale)', dis: true }]);
  }

  /* ---------------- Verbinden ---------------- */
  function connect() {
    const S = sigs();
    const srcs = sl.src.sel.map((id) => S.byId.get(id)).filter(Boolean);
    const dsts = sl.dst.sel.map((id) => S.byId.get(id)).filter(Boolean);
    if (!srcs.length || !dsts.length) { UI.msg('Select a source (left) and a destination (right) first.'); return; }
    let n = 0, prot = 0;
    const pairs = srcs.length === 1 ? dsts.map((d) => [srcs[0], d]) : srcs.slice(0, dsts.length).map((s, i) => [s, dsts[i]]);
    for (const [s, d] of pairs) {
      if (M().protect[d.id]) { prot++; continue; }
      M().conn[connKey(d)] = s.id; n++;
    }
    UI.msg(`${n} connection(s) made.` + (prot ? ` ${prot} protected destination(s) skipped.` : ''));
    if (sl.step) stepSel();
    UI.changed();
  }
  function disconnect(side) {
    const S = sigs();
    let n = 0;
    if (side === 'dst') {
      for (const id of sl.dst.sel) { const s = S.byId.get(id); if (!s || M().protect[id]) continue; if (M().conn[connKey(s)]) { delete M().conn[connKey(s)]; n++; } }
    } else {
      const set = new Set(sl.src.sel);
      for (const k of Object.keys(M().conn)) if (set.has(M().conn[k]) && !M().protect[k.split('#')[0]]) { delete M().conn[k]; n++; }
    }
    UI.msg(`${n} connection(s) removed.`);
    if (sl.step) stepSel();
    UI.changed();
  }
  function stepSel() {
    for (const side of ['src', 'dst']) {
      const list = filtered(side);
      const last = sl[side].sel[sl[side].sel.length - 1];
      const i = list.findIndex((s) => s.id === last);
      if (i >= 0 && i < list.length - 1) { sl[side].sel = [list[i + 1].id]; sl[side].anchor = list[i + 1].id; }
    }
  }

  /* ---------------- Fenster: Label & Parameter ---------------- */
  function labelWin(side) {
    const id = sl[side].sel[0];
    const s = id && sigs().byId.get(id);
    if (!s) { UI.msg('Select a signal first.'); return; }
    const ch = s.ch ? M().channels[s.ch] : null;
    const l = h('input', { class: 'txt', value: ch ? ch.label : lbl(s), maxlength: 31 });
    const sh = h('input', { class: 'txt', value: ch ? ch.label : shrt(s), maxlength: 8 });
    UI.dialog('User Label', h('div', { class: 'dlg' },
      h('div', { class: 'hint' }, s.desc + (ch ? '  –  Label des DSP-Kanals ' + Model.chName(ch) : '')),
      h('div', { class: 'plbl' }, 'User Label'), l, ch ? null : h('div', { class: 'plbl' }, 'Short User Label (max. 8 Zeichen)'), ch ? null : sh),
    [{ label: 'OK', cls: 'primary', action: () => {
      if (ch) ch.label = l.value.trim().slice(0, 16);
      else M().sigLabels[s.id] = { label: l.value.trim(), short: sh.value.trim() };
      UI.changed();
    } }, { label: 'Cancel' }], { w: 620 });
    setTimeout(() => l.focus(), 30);
  }
  function paramsWin(sid) {
    const s = sigs().byId.get(sid);
    if (!s) return;
    UI.fwin({
      id: 'sigparams', title: 'Signal Parameters', w: 560,
      build: () => {
        const head = h('div', { class: 'hint' }, `${lbl(s)}  –  ${s.desc}`);
        if (s.mic) {
          const io = () => Model.ioOf(M(), s.id);
          return h('div', { class: 'col sp' }, head,
            UI.param({ label: 'Gain', kind: 'db', get: () => io().gain, set: (v) => { io().gain = v; }, min: -18, max: 78 }),
            h('div', { class: 'g4' },
              UI.btn('Line', { on: () => io().line, click: () => { io().line = !io().line; } }),
              UI.btn('PAD', { on: () => io().pad, dis: () => io().line, click: () => { io().pad = !io().pad; } }),
              UI.btn('48V', { on: () => io().p48, onCls: 'on-red', dis: () => io().line, click: () => { io().p48 = !io().p48; } }),
              UI.dropdown({ options: ['Off', '40Hz', '80Hz', '140Hz'], get: () => io().lowcut, set: (v) => { io().lowcut = v; }, text: (v) => 'LC ' + v })),
            h('div', { class: 'hint' }, 'Vorverstärker-Einstellungen der Quelle (I/O-Gerät). Gilt für alle Kanäle, die diese Quelle nutzen.'));
        }
        if (s.osc) {
          const S = M().sys;
          const fk = s.osc === 1 ? 'oscF1' : 'oscF2', lk = s.osc === 1 ? 'oscL1' : s.osc === 2 ? 'oscL2' : 'pinkL';
          return h('div', { class: 'col sp' }, head,
            s.osc < 3 ? UI.param({ label: 'Frequency', kind: 'hz', get: () => S[fk], set: (v) => { S[fk] = v; }, min: 20, max: 20000 }) : null,
            UI.param({ label: 'Level', kind: 'db', get: () => S[lk], set: (v) => { S[lk] = v; }, min: -60, max: 0 }));
        }
        return h('div', { class: 'col sp' }, head, h('div', { class: 'empty' }, 'Für dieses Signal sind keine Parameter einstellbar.'));
      },
    });
  }

  /* ---------------- Kontextmenü ---------------- */
  function rowMenu(e, side, s) {
    if (!sl[side].sel.includes(s.id)) { sl[side].sel = [s.id]; sl[side].anchor = s.id; }
    const ch = s.ch ? M().channels[s.ch] : null;
    const items = [];
    if (ch) items.push({ label: 'Channel to Access', action: () => { App.setAccess(ch.id); UI.msg(`${Model.chName(ch)} is now in access.`); } });
    if (ch && side === 'dst' && ch.type === 'INP') {
      items.push({ label: 'Stereo', check: ch.fmt === 'stereo', action: () => setFmt(ch, ch.fmt === 'stereo' ? 'mono' : 'stereo') });
      items.push({ label: 'Surround 5.1', check: ch.fmt === '5.1', action: () => setFmt(ch, ch.fmt === '5.1' ? 'mono' : '5.1') });
    }
    const ul = M().userLists;
    items.push({ label: 'Add to User List', sub: [...ul.map((u) => ({ label: u.name, action: () => { for (const id of sl[side].sel) if (!u.ids.includes(id)) u.ids.push(id); } })), { label: 'New User List …', action: () => UI.prompt('New User List', 'User List ' + (ul.length + 1), (n) => { if (n) ul.push({ name: n, ids: [...sl[side].sel] }); }) }] });
    if (sl[side].dir && sl[side].dir[0] === 'User Lists') items.push({ label: 'Remove from User List', action: () => { const u = ul.find((x) => x.name === sl[side].dir[1]); if (u) u.ids = u.ids.filter((id) => !sl[side].sel.includes(id)); } });
    items.push({ label: 'Show Signal Parameters', dis: !(s.mic || s.osc), action: () => paramsWin(s.id) });
    items.push({ sep: true });
    if (side === 'dst') items.push({ label: 'Show Source of Destination (SoD)', action: () => { sl.src.view = 'sod'; } });
    else items.push({ label: 'Show Destination of Source (DoS)', action: () => { sl.dst.view = 'dos'; } });
    if (side === 'dst') items.push({ label: 'Protect Connect', check: !!M().protect[s.id], action: () => { if (M().protect[s.id]) delete M().protect[s.id]; else M().protect[s.id] = true; } });
    items.push({ label: 'Isolate', check: !!M().sigIso[s.id], action: () => { if (M().sigIso[s.id]) delete M().sigIso[s.id]; else M().sigIso[s.id] = true; } });
    items.push({ label: 'Signal Address: ' + s.id, dis: true });
    UI.ctx(e, items);
  }
  function setFmt(ch, f) {
    UI.confirm(`Change ${Model.chName(ch)} to ${f}?\nDie Eingangsverbindungen des Kanals werden getrennt.`, () => {
      for (const k of Object.keys(M().conn)) if (k.startsWith(`dsp:${ch.id}:in:`) || M().conn[k].startsWith(`dsp:${ch.id}:`)) delete M().conn[k];
      ch.fmt = f; UI.changed();
    });
  }

  /* ---------------- Tabellen ---------------- */
  function table(side) {
    const body = h('tbody');
    const cols = side === 'src'
      ? [['', 40], ['', 34], ['Label', null], ['Short', 110], ['Description', null], ['→', 44]]
      : [['Connected Source', 200], ['', 40], ['', 34], ['Label', null], ['Short', 110], ['Description', null]];
    const cg = h('colgroup', {}, ...cols.map(([, w]) => h('col', { style: w ? { width: w + 'px' } : {} })));
    const head = h('tr', {}, ...cols.map(([t]) => h('th', {}, t)));
    const tbl = h('table', { class: 'tbl sl-tbl' }, cg, h('thead', {}, head), body);
    const wrap = h('div', { class: 'scroll sl-scroll' }, tbl);
    let key = '';
    let rows = [];
    const counts = () => { const c = {}; for (const k in M().conn) c[M().conn[k]] = (c[M().conn[k]] || 0) + 1; return c; };
    function render() {
      const list = filtered(side);
      body.textContent = '';
      const cnt = side === 'src' ? counts() : null;
      const err = !App.online();
      const S = sigs();
      rows = list.map((s) => {
        const iso = M().sigIso[s.id];
        const info = h('td', { class: 'ic' }, err ? icon('err') : iso ? h('span', { class: 'isoic', 'data-tip': 'Isolated: labels, connections and I/O parameters are not affected by snapshot loads' }, 'ISO') : '');
        const fmt = h('td', { class: 'ic' }, h('span', { class: 'badge ' + s.fmt }, s.fmt === 'LFE' ? 'e' : s.fmt === 'Ls' || s.fmt === 'Rs' ? 's' : s.fmt));
        const lab = h('td', {}, lbl(s));
        if (sl.tips) lab.dataset.tip = lbl(s);
        let tr;
        if (side === 'src') tr = h('tr', {}, fmt, info, lab, h('td', {}, shrt(s)), h('td', { class: 'desc' }, s.desc), h('td', {}, cnt[s.id] ? String(cnt[s.id]) : ''));
        else {
          const cs = connOf(s);
          const csig = cs && S.byId.get(cs);
          const cell = h('td', { class: 'conn-src' }, M().protect[s.id] ? icon('lockOn', 'prot') : null, csig ? lbl(csig) : cs ? cs : '');
          if (csig) cell.dataset.tip = `${lbl(csig)}\n${csig.desc}` + (isDspIn(s) ? `\nInput ${sl.slot} (aktiv: ${(M().channels[s.ch] || {}).input ? M().channels[s.ch].input.abc : '-'})` : '');
          tr = h('tr', {}, cell, fmt, info, lab, h('td', {}, shrt(s)), h('td', { class: 'desc' }, s.desc));
        }
        if (sl[side].sel.includes(s.id)) tr.classList.add('sel');
        tr.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          const st = sl[side];
          if (e.ctrlKey || e.metaKey) { st.sel = st.sel.includes(s.id) ? st.sel.filter((x) => x !== s.id) : [...st.sel, s.id]; st.anchor = s.id; }
          else if (e.shiftKey && st.anchor) {
            const a = list.findIndex((x) => x.id === st.anchor), b = list.findIndex((x) => x.id === s.id);
            st.sel = list.slice(Math.min(a, b), Math.max(a, b) + 1).map((x) => x.id);
          } else { st.sel = [s.id]; st.anchor = s.id; }
          UI.changed(true);
        });
        tr.addEventListener('dblclick', () => { if (s.ch) App.setAccess(s.ch); });
        tr.addEventListener('contextmenu', (e) => { e.preventDefault(); rowMenu(e, side, s); });
        body.append(tr);
        return { s, tr };
      });
      if (!list.length) body.append(h('tr', {}, h('td', { colspan: 6, class: 'empty' }, side === 'src' && !App.sys.synced && sl.src.dir && sl.src.dir[0] === 'I/O Signals' ? 'Keine externen Signale – offline erst nach einer Online-Verbindung verfügbar.' : '(keine Signale)')));
    }
    UI.bind(() => {
      const k = [sigs().key, JSON.stringify(sl[side].dir), sl[side].view, sl[side].sel.join(','), side === 'src' ? sl.dst.sel.join(',') : sl.src.sel.join(','), sl.slot, JSON.stringify(M().conn).length + ':' + Object.keys(M().conn).length, JSON.stringify(M().sigLabels).length, JSON.stringify(M().protect), JSON.stringify(M().sigIso), App.online(), sl.tips, App.sys.id].join('|');
      if (k !== key) { key = k; render(); }
    });
    return { wrap, rows: () => rows };
  }

  /* ---------------- Verbindungslinien ---------------- */
  function lines(svg, srcT, dstT, mid) {
    const draw = () => {
      const S = sigs();
      const mr = mid.getBoundingClientRect();
      if (!mr.height) return;
      const sc = App.scale;
      const yOf = (tr, wrap) => {
        const r = tr.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
        const y = r.top + r.height / 2;
        if (y < wr.top + 40 * sc || y > wr.bottom) return null;
        return (y - mr.top) / sc;
      };
      const srcRows = new Map(srcT.rows().map((r) => [r.s.id, r.tr]));
      let d = '', pre = '';
      const w = mr.width / sc;
      for (const { s, tr } of dstT.rows()) {
        const cs = connOf(s);
        if (!cs || !srcRows.has(cs)) continue;
        const y1 = yOf(srcRows.get(cs), srcT.wrap), y2 = yOf(tr, dstT.wrap);
        if (y1 == null || y2 == null) continue;
        d += `M0 ${y1} C ${w / 2} ${y1}, ${w / 2} ${y2}, ${w} ${y2} `;
      }
      if (sl.src.sel.length && sl.dst.sel.length) {
        const a = srcRows.get(sl.src.sel[0]), b = dstT.rows().find((r) => r.s.id === sl.dst.sel[0]);
        if (a && b) { const y1 = yOf(a, srcT.wrap), y2 = yOf(b.tr, dstT.wrap); if (y1 != null && y2 != null && connOf(b.s) !== sl.src.sel[0]) pre = `M0 ${y1} C ${w / 2} ${y1}, ${w / 2} ${y2}, ${w} ${y2}`; }
      }
      svg.innerHTML = `<path d="${d}" stroke="#2a8cff" stroke-width="1.6" fill="none" opacity=".85"/><path d="${pre}" stroke="#ffffff" stroke-width="1.6" stroke-dasharray="4 4" fill="none"/>`;
    };
    srcT.wrap.addEventListener('scroll', draw);
    dstT.wrap.addEventListener('scroll', draw);
    UI.bind(() => requestAnimationFrame(draw));
  }

  function side(sideKey) {
    const isSrc = sideKey === 'src';
    const st = sl[sideKey];
    const dirs = isSrc ? ['User Lists', 'DSP Outputs', 'I/O Signals', 'Miscellaneous'] : ['User Lists', 'DSP Inputs', 'I/O Signals', 'Miscellaneous'];
    const dirBar = h('div', { class: 'sl-dirs' }, ...dirs.map((d) => {
      const b = h('div', { class: 'sl-dir' }, d);
      b.addEventListener('click', () => dirMenu(sideKey, d, b));
      UI.bind(() => b.classList.toggle('on', !!(st.dir && st.dir[0] === d)));
      return b;
    }), h('div', { class: 'grow' }), (() => { const a = h('div', { class: 'sl-dir' }, 'All'); a.addEventListener('click', () => { st.dir = null; st.view = 'browse'; UI.changed(true); }); UI.bind(() => a.classList.toggle('on', !st.dir)); return a; })());
    const selInfo = h('div', { class: 'sl-selinfo' });
    UI.bind(() => {
      const t = st.view === 'sod' ? 'Source of Destination' : st.view === 'dos' ? 'Destination of Source' : st.dir ? `${st.dir[0]} - ${st.dir[1]}` : isSrc ? 'All Configured Outputs' : 'All Configured Inputs';
      selInfo.innerHTML = '';
      selInfo.append('Selected: ', h('b', {}, t));
    });
    const head = h('div', { class: 'sl-head' }, h('div', { class: 'sl-title' }, isSrc ? 'Sources' : 'Destinations'),
      UI.btn('Browse', { cls: 'small', on: () => st.view === 'browse', onCls: 'on-gray', click: () => { st.view = 'browse'; } }),
      UI.btn(isSrc ? 'SoD' : 'DoS', { cls: 'small', on: () => st.view !== 'browse', onCls: 'on-gray', tip: isSrc ? 'Show Source of Destination' : 'Show Destination of Source', click: () => { st.view = isSrc ? 'sod' : 'dos'; } }));
    const t = table(sideKey);
    return { el: h('div', { class: 'panel sl-side' }, head, dirBar, selInfo, t.wrap), t };
  }
  function moreMenu(anchor) {
    const r = UI.rectApp(anchor);
    UI.menu({ x: r.x, y: r.y - 330 }, [
      { label: 'Signal Ownership Groups', dis: true },
      { label: 'Manage Signal Routing Presets', dis: true },
      { sep: true },
      { label: 'Follow Channel Access', check: sl.follow, action: () => { sl.follow = !sl.follow; sl.followed = null; } },
      { label: 'Step Connect Mode', check: sl.step, action: () => { sl.step = !sl.step; } },
      { label: 'Show Signal Mode', check: false, dis: true },
      { label: 'Show Signal Tooltips', check: sl.tips, action: () => { sl.tips = !sl.tips; } },
    ]);
  }

  Pages['signal-list'] = {
    title: 'Signal List',
    render(root) {
      const L = side('src'), R = side('dst');
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'sl-svg');
      const mid = h('div', { class: 'sl-mid' }, svg);
      lines(svg, L.t, R.t, mid);
      // Follow Channel Access
      // Auswahl nur nachziehen, wenn sich der Kanal in Access ändert –
      // eine manuelle Auswahl in der Liste bleibt sonst erhalten.
      UI.bind(() => {
        const c = App.ach();
        const acc = c ? App.sys.id + ':' + c.id : '';
        if (!sl.follow) { sl.followed = acc; return; }
        if (sl.followed === acc) return;
        sl.followed = acc;
        if (!c || c.type !== 'INP') return;
        sl.dst.sel = [`dsp:${c.id}:in:${Model.legs(c.fmt)[0]}`];
        sl.dst.anchor = sl.dst.sel[0];
        sl.dst.dir = ['DSP Inputs', 'Inputs'];
        sl.dst.view = 'browse';
      });
      const foot = h('div', { class: 'sl-foot' },
        UI.btn('User Label', { ico: 'edit', cls: 'slb', dis: () => !sl.src.sel.length, click: () => labelWin('src') }),
        UI.btn('Disconnect', { ico: 'discon', cls: 'slb', dis: () => !sl.src.sel.length, click: () => disconnect('src') }),
        (() => { const b = UI.btn('More', { ico: 'dots', cls: 'slb', click: () => moreMenu(b) }); return b; })(),
        UI.btn('Connect', { ico: 'check', cls: 'slb', dis: () => !sl.src.sel.length || !sl.dst.sel.length, click: connect }),
        UI.btn('User Label', { ico: 'edit', cls: 'slb', dis: () => !sl.dst.sel.length, click: () => labelWin('dst') }),
        UI.btn('Disconnect', { ico: 'discon', cls: 'slb', dis: () => !sl.dst.sel.length, click: () => disconnect('dst') }),
        UI.btn('', { cls: 'slb', text: () => 'Inputs ' + sl.slot, tip: 'Hauptquelle (A) bzw. Ersatzquellen (B, C) der Input-Kanäle bearbeiten', click: () => { sl.slot = sl.slot === 'A' ? 'B' : sl.slot === 'B' ? 'C' : 'A'; } }));
      root.append(h('div', { class: 'sl' }, L.el, mid, R.el, foot));
    },
    onKey(e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const side = sl.dst.sel.length && !sl.src.sel.length ? 'dst' : sl.src.sel.length ? 'src' : 'dst';
      const list = filtered(side);
      const cur = list.findIndex((s) => s.id === sl[side].sel[0]);
      const n = U.clamp(cur + (e.key === 'ArrowDown' ? 1 : -1), 0, list.length - 1);
      if (list[n]) { sl[side].sel = [list[n].id]; sl[side].anchor = list[n].id; e.preventDefault(); UI.changed(true); }
    },
  };
  return { paramsWin, sl };
})();
