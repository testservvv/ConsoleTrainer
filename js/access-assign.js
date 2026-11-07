'use strict';
/* =====================================================================
   Access/Assign-Fenster (virtuelles Bedienfeld der Mittelsektion)
   und Desk-Operationen (Bänke, Layer, Streifenzuweisung).
   ===================================================================== */
const AccessAssign = (() => {
  const { h } = U;
  const st = {
    mode: null, both: false, allBank: false, first: null, entry: null,
    sel: new Set(['ALL']), scope: 'ONE', what: { CH: true, BUS: false, STRP: false }, copySrc: null, done: new Set(),
    pending: [], linkOffset: false,
  };
  const M = () => App.sys.mixer;
  const D = () => App.sys.mixer.desk;
  const P = () => Model.PRODUCTS[App.product];
  const total = () => P().strips + P().main;

  /* ---------------- Desk-Helfer ---------------- */
  function chOnStrip(i) { const d = D(); const s = d.banks[d.bank][i]; return s ? s[d.layer[i] || 0] : null; }
  function stripRange(i) { return i < P().strips ? [0, P().strips] : [P().strips, total()]; }
  function assignStrip(i, chId) {
    const d = D();
    const banks = st.allBank ? [0, 1, 2, 3, 4, 5] : [d.bank];
    for (const b of banks) {
      const s = d.banks[b][i];
      if (st.both) { s[0] = chId; s[1] = chId; } else s[d.layer[i] || 0] = chId;
    }
  }
  function nextChannelId(id, step) {
    const t = id.replace(/\d+$/, ''), n = parseInt(id.slice(t.length), 10) + step;
    return M().channels[t + n] ? t + n : null;
  }
  function stripLabel(chId) {
    const c = chId && M().channels[chId];
    if (!c) return '';
    const mode = D().labelMode || 'label';
    if (mode === 'name') return Model.chName(c);
    if (mode === 'inherit' && c.type === 'INP') {
      const sid = Model.chSourceId(M(), c, Model.legs(c.fmt)[0]);
      const sig = sid && Model.signals(App.sys).byId.get(sid);
      return sig ? Model.sigShort(App.sys, sig) : Model.chName(c);
    }
    return c.label || Model.chName(c);
  }

  /* ---------------- Sel-Tasten der Faderstreifen ---------------- */
  function selState(i) {
    const id = chOnStrip(i);
    const c = id && M().channels[id];
    const acc = App.ach();
    if (st.mode === 'firstlast' && st.first === i) return 'on-green';
    if (c && (st.mode === 'couple' || st.mode === 'link') && st.pending.includes(id)) return 'on-green';
    if (c && (st.mode === 'copy' || st.mode === 'reset') && st.done.has(id)) return 'on-green';
    if (c && st.mode === 'busFwd' && acc && Ops.isAssigned(acc, c)) return 'on-green';
    if (c && st.mode === 'busRev' && acc && Ops.isAssigned(c, acc)) return 'on-green';
    if (c && st.mode === 'seliso' && c.snapIso) return 'on-green';
    if (c && st.mode === 'selective') { const set = M().isoSets[M().activeIso]; if (set && set.iso[id] && set.iso[id].length) return 'on-green'; }
    if (c && acc && acc.id === id) return 'on-yellow';
    return '';
  }
  function selPress(i) {
    const id = chOnStrip(i);
    const c = id && M().channels[id];
    const acc = App.ach();
    switch (st.mode) {
      case 'assign': assignStrip(i, acc.id); UI.msg(`${Model.chLabel(acc)} assigned to strip ${i + 1}.`); break;
      case 'insert': {
        const [a, b] = stripRange(i);
        const d = D(), L = d.layer[i] || 0;
        const bank = d.banks[d.bank];
        for (let k = b - 1; k > i; k--) bank[k][L] = bank[k - 1][L];
        bank[i][L] = acc.id;
        void a;
        UI.msg(`${Model.chLabel(acc)} inserted at strip ${i + 1}; following strips moved right.`);
        break;
      }
      case 'firstlast': {
        if (st.first == null) { st.first = i; UI.msg('FIRST gesetzt – jetzt Sel auf dem letzten Streifen drücken.'); break; }
        const a = Math.min(st.first, i), b = Math.max(st.first, i);
        let cid = acc.id;
        for (let k = a; k <= b && cid; k++) { assignStrip(k, cid); cid = nextChannelId(cid, 1); }
        UI.msg(`Strips ${a + 1}–${b + 1} assigned starting with ${Model.chName(acc)}.`);
        st.first = null; st.mode = null;
        if (typeof Help !== 'undefined') Help.flag('firstlast');
        break;
      }
      case 'clear': assignStrip(i, null); UI.msg(`Strip ${i + 1} cleared.`); break;
      case 'busFwd': if (c && acc) { if (!Ops.canAssign(acc, c.type)) UI.msg(`${Model.chName(acc)} kann nicht auf ${Model.chName(c)} geroutet werden.`); else Ops.toggleAssign(acc, c); } break;
      case 'busRev': if (c && acc) { if (!Ops.canAssign(c, acc.type)) UI.msg(`${Model.chName(c)} kann nicht auf ${Model.chName(acc)} geroutet werden.`); else Ops.toggleAssign(c, acc); } break;
      case 'copy': case 'reset': {
        if (!c) break;
        applyCopy(c);
        if (st.scope === 'ONE') { st.mode = null; st.done.clear(); }
        break;
      }
      case 'couple': case 'link': if (c) { const k = st.pending.indexOf(id); if (k >= 0) st.pending.splice(k, 1); else st.pending.push(id); } break;
      case 'seliso': if (c) c.snapIso = !c.snapIso; break;
      case 'selective': if (c) {
        if (M().activeIso < 0) { if (!M().isoSets.length) M().isoSets.push({ name: 'Iso Set 1', iso: {} }); M().activeIso = 0; }
        const set = M().isoSets[M().activeIso];
        const keys = Ops.keysFor(st.sel);
        const curr = set.iso[id] || [];
        set.iso[id] = curr.length ? [] : keys;
        UI.msg(`${Model.chLabel(c)}: module isolate ${curr.length ? 'off' : 'on'} (${set.name}).`);
        break;
      }
      default: if (c) App.setAccess(id);
    }
    UI.changed();
  }
  function applyCopy(target) {
    const keys = [];
    if (st.what.CH) keys.push(...Ops.keysFor(st.sel));
    if (st.mode === 'copy') {
      const src = M().channels[st.copySrc];
      if (!src) return;
      Ops.copyTo(src, target, keys.filter((k) => k !== 'aux'));
      if (st.what.BUS || keys.includes('aux')) { target.grp = U.clone(src.grp); target.sum = U.clone(src.sum); target.aux = U.clone(src.aux); }
    } else {
      Ops.resetCh(target, keys);
      if (st.what.BUS) { target.grp = []; target.sum = []; target.aux = {}; }
    }
    st.done.add(target.id);
  }

  /* ---------------- Fenster ---------------- */
  function toggle() { if (UI.isOpen('access-assign')) close(); else open(); }
  function close() { UI.closeWin('access-assign'); }
  function setMode(m) {
    if (st.mode === m) { st.mode = null; } else st.mode = m;
    st.first = null; st.done.clear();
    if (m === 'copy' && st.mode === 'copy') { st.copySrc = App.ach().id; }
  }
  function open() {
    UI.fwin({
      id: 'access-assign', title: 'Access/Assign', w: 1240, x: 660, y: 60, cls: 'aawin',
      build: () => {
        const B = (label, o) => UI.btn(label, Object.assign({ cls: 'wrap aa' }, o));
        const modeBtn = (label, m, tip) => B(label, { on: () => st.mode === m, tip, click: () => setMode(m) });
        /* ACCESS */
        const disp = h('div', { class: 'aa-disp' }, h('div', { class: 'aa-d1' }), h('div', { class: 'aa-d2' }));
        UI.bind(() => {
          const c = App.ach();
          if (st.entry && st.entry.resolved && c && st.entry.resolved !== c.id) st.entry = null;
          disp.firstChild.textContent = st.entry ? `${st.entry.type}  ${st.entry.digits || '_'}` : c ? `${c.type}   ${c.num}` : '';
          disp.lastChild.textContent = c ? c.label : '';
        });
        const TYPES = [['INP', 'INP'], ['MON', null], ['AUX', 'AUX'], ['GPC', null], ['RPx\nINP', null], ['GRP', 'GRP'], ['SUR', null], ['SUM', 'SUM'], ['VCA', 'VCA'], ['RPx\nAUX', null], ['MAIN', 'MAIN'], ['', ''], ['', ''], ['', ''], ['STRIP', 'STRIP']];
        const typeBtns = TYPES.map(([label, t]) => (label === '' ? h('div') : B(label, {
          on: () => st.entry && st.entry.type === t,
          dis: () => !t,
          tip: t ? undefined : 'Dieser Kanaltyp ist in der Trainer-Konfiguration nicht vorhanden',
          click: () => { st.entry = { type: t, digits: '' }; },
        })));
        const digit = (d) => B(String(d), { click: () => {
          if (!st.entry) st.entry = { type: App.ach().type, digits: '' };
          st.entry.digits = (st.entry.digits + d).slice(-3);
          const n = parseInt(st.entry.digits, 10);
          let id = null;
          if (st.entry.type === 'STRIP') id = n >= 1 && n <= P().strips ? chOnStrip(n - 1) : null;
          else if (st.entry.type === 'MAIN') id = n >= 1 && n <= P().main ? chOnStrip(P().strips + n - 1) : null;
          else id = st.entry.type + n;
          if (id && M().channels[id]) { App.setAccess(id); st.entry.resolved = id; if (typeof Help !== 'undefined') Help.flag('keypad'); }
        } });
        const keypad = h('div', { class: 'aa-keys' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit),
          B('', { ico: 'left', tip: 'Letzte Ziffer löschen', click: () => { if (st.entry) st.entry.digits = st.entry.digits.slice(0, -1); } }), digit(0),
          B('', { ico: 'right', tip: 'Eingabe abschließen', click: () => { st.entry = null; } }),
          h('div'), h('div'), B('ESC', { click: () => { st.entry = null; } }));
        const stepCh = (d) => { const c = App.ach(); const n = c && nextChannelId(c.id, d); if (n) App.setAccess(n); };
        const stepStrip = (d) => {
          const c = App.ach(); if (!c) return;
          let i = -1; for (let k = 0; k < total(); k++) if (chOnStrip(k) === c.id) { i = k; break; }
          for (let k = i + d; k >= 0 && k < total(); k += d) { const id = chOnStrip(k); if (id) { App.setAccess(id); return; } }
        };
        const nav = h('div', { class: 'aa-nav' },
          h('div'), UI.btn('NEXT', { cls: 'navkey', click: () => stepCh(1) }), h('div'),
          UI.btn('LEFT', { cls: 'navkey', click: () => stepStrip(-1) }), UI.btn('RET', { cls: 'aa', click: () => { const p = App.sys.prevAccess; if (p) App.setAccess(p); } }), UI.btn('RIGHT', { cls: 'navkey', click: () => stepStrip(1) }),
          h('div'), UI.btn('PREV', { cls: 'navkey', click: () => stepCh(-1) }), h('div'));
        const access = h('div', { class: 'aa-sec aa-access' }, UI.sect('ACCESS'), disp, h('div', { class: 'aa-types' }, ...typeBtns), keypad, nav);
        /* STRIP ASSIGNMENT etc. */
        const stripSec = h('div', { class: 'aa-sec' }, UI.sect('STRIP ASSIGNMENT'), h('div', { class: 'aa-g3' },
          modeBtn('STRIP\nASSIGN', 'assign', 'Sel eines Streifens weist den Kanal in Access zu'),
          modeBtn('INSERT\nMOVE', 'insert', 'Kanal einfügen, folgende Streifen rücken nach rechts'),
          modeBtn('FIRST\nLAST', 'firstlast', 'Sel ersten + letzten Streifen: fortlaufende Kanäle ab Access-Kanal zuweisen'),
          B('BOTH\nLAYER', { on: () => st.both, click: () => { st.both = !st.both; } }),
          B('ALL\nBANK', { on: () => st.allBank, click: () => { st.allBank = !st.allBank; } }),
          modeBtn('CLEAR', 'clear', 'Sel eines Streifens löscht die Zuweisung'),
          B('CLEAR\nBAY-ISO', { click: () => UI.msg('No isolated bays configured.') }),
          B('CLEAR\nBANK', { click: () => UI.confirm(`Clear all strip assignments of bank B${D().bank + 1}?`, () => { D().banks[D().bank].forEach((s) => { s[0] = null; s[1] = null; }); }) }),
          modeBtn('COPY\nBANK', 'copyBank', 'Danach Zielbank B1–B6 drücken')));
        const busSec = h('div', { class: 'aa-sec' }, UI.sect('BUS ASSIGN - FADER'), h('div', { class: 'aa-g2' },
          modeBtn('REVERSE', 'busRev', 'Access-Kanal ist ein Bus: Sel zeigt/schaltet, welche Kanäle darauf geroutet sind'),
          modeBtn('FORWARD', 'busFwd', 'Sel auf Bus-Streifen schaltet das Routing des Access-Kanals')));
        const bankSec = h('div', { class: 'aa-sec' }, UI.sect('BANK'), h('div', { class: 'aa-g3 bank' }, ...[0, 1, 2, 3, 4, 5].map((b) => B('B' + (b + 1), {
          on: () => D().bank === b,
          click: () => {
            if (st.mode === 'copyBank') { D().banks[b] = U.clone(D().banks[D().bank]); UI.msg(`Bank B${D().bank + 1} copied to B${b + 1}.`); st.mode = null; return; }
            D().bank = b;
          },
        }))));
        const layerSec = h('div', { class: 'aa-sec' }, UI.sect('LAYER'), h('div', { class: 'aa-g4' },
          B('MAIN\nBAY', { on: () => D().layer[P().strips] === 1, click: () => { const v = D().layer[P().strips] === 1 ? 0 : 1; for (let i = P().strips; i < total(); i++) D().layer[i] = v; } }),
          B('STRIP\n2ND', { click: () => { for (let i = 0; i < P().strips; i++) D().layer[i] = 1; } }),
          B('ALL\n1ST', { click: () => { D().layer.fill(0); } }),
          B('FLIP', { on: () => D().layer.some((x) => x === 1), click: () => { for (let i = 0; i < total(); i++) D().layer[i] = D().layer[i] ? 0 : 1; } })));
        const labelSec = h('div', { class: 'aa-sec' }, UI.sect('LABEL'), h('div', { class: 'aa-g3' },
          ...[['NAME', 'name'], ['LABEL', 'label'], ['INHERIT', 'inherit']].map(([l, v]) => B(l, { on: () => (D().labelMode || 'label') === v, click: () => { D().labelMode = v; } }))));
        /* rechte Spalte */
        const cdisp = h('div', { class: 'aa-cdisp' });
        UI.bind(() => {
          let t = '';
          if (st.mode === 'copy') t = `COPY from ${st.copySrc} → Sel targets (${st.scope})`;
          else if (st.mode === 'reset') t = `RESET → Sel targets (${st.scope})`;
          else if (st.mode === 'couple') t = `COUPLE: ${st.pending.length} selected – press COUPLE to finish`;
          else if (st.mode === 'link') t = `MODULE LINK: ${st.pending.length} selected – press MODULE LINK to finish`;
          else if (st.mode === 'firstlast') t = st.first == null ? 'FIRST LAST: press Sel of first strip' : `FIRST = strip ${st.first + 1}: press Sel of last strip`;
          cdisp.textContent = t;
        });
        const copyAll = () => {
          if (!st.mode || !['copy', 'reset'].includes(st.mode)) { UI.msg('Zuerst COPY oder RESET wählen.'); return; }
          const src = App.ach();
          for (const c of Model.chList(M(), src.type)) if (c.id !== st.copySrc) applyCopy(c);
          UI.msg(`${st.mode.toUpperCase()} applied to all ${Model.TYPE_INFO[src.type].plural}.`);
          st.mode = null; st.done.clear();
        };
        const copySec = h('div', { class: 'aa-sec' }, UI.sect('COPY AUDIO'), cdisp, h('div', { class: 'aa-g3' },
          modeBtn('RESET', 'reset'), h('div'), modeBtn('COPY', 'copy'),
          B('ONE', { on: () => st.scope === 'ONE', click: () => { st.scope = 'ONE'; } }),
          B('MLT', { on: () => st.scope === 'MLT', click: () => { st.scope = 'MLT'; } }),
          B('ALL', { click: () => { st.scope = 'ALL'; copyAll(); } }),
          ...['CH', 'BUS', 'STRP'].map((k) => B(k, { on: () => st.what[k], click: () => { st.what[k] = !st.what[k]; } })),
          h('div'), B('CLR', { click: () => { st.mode = null; st.done.clear(); st.pending = []; } }), h('div')));
        const finishGroup = (kind) => {
          if (st.mode !== kind) { st.mode = kind; st.pending = [App.ach().id]; return; }
          if (st.pending.length > 1) {
            if (kind === 'couple') { M().couples = M().couples.filter((g) => !g.some((x) => st.pending.includes(x))); M().couples.push([...st.pending]); UI.msg(`Couple group created (${st.pending.length} channels).`); }
            else { M().links.push({ members: [...st.pending], mods: Ops.keysFor(st.sel), offset: st.linkOffset }); UI.msg(`Module link created for ${Ops.keysFor(st.sel).join(', ')}.`); }
          }
          st.mode = null; st.pending = [];
        };
        const linkSec = h('div', { class: 'aa-sec' }, UI.sect('LINK'), h('div', { class: 'aa-g3' },
          B('MODULE\nLINK', { on: () => st.mode === 'link', click: () => finishGroup('link') }),
          B('LINK\nOFFSET', { on: () => st.linkOffset, click: () => { st.linkOffset = !st.linkOffset; } }),
          B('COUPLE', { on: () => st.mode === 'couple', click: () => finishGroup('couple') })));
        const isoSec = h('div', { class: 'aa-sec' }, UI.sect('MODULE ISO'), h('div', { class: 'aa-g3' },
          modeBtn('SEL\nISO', 'seliso', 'Sel schaltet SNAP ISO des Kanals (vom Snapshot-Laden ausgenommen)'),
          B('CLEAR\nCURRENT', { click: () => { for (const c of Object.values(M().channels)) c.snapIso = false; UI.msg('All channel isolates cleared.'); } }),
          modeBtn('SELECTIVE\nENABLE', 'selective', 'Sel isoliert die bei SEL gewählten Module im aktiven Iso Set')));
        const SELS = ['ALL', 'UPMIX', 'MUTE', 'AUX 1-8', 'IMAGE', 'DAMP', 'INMIX', 'AUX 9-16', 'GATE', 'INS', 'DELAY', 'AUX 17-24', 'EXP', 'DOUT', 'EQ', 'AUX 25-32', 'COMP', 'PAN', 'FILTER', 'AUX OFFSET', 'LIM', 'FADER', 'SCF', 'AFV', '', 'DEESSER', '', 'SEL'];
        const selSec = h('div', { class: 'aa-sec' }, UI.sect('SEL'), h('div', { class: 'aa-g4 sel' }, ...SELS.map((s) => (s === '' ? h('div') : B(s, {
          cls: 'aa small',
          on: () => (s === 'SEL' ? false : st.sel.has(s)),
          click: () => {
            if (s === 'SEL') { st.sel.clear(); return; }
            if (s === 'ALL') { st.sel = new Set(st.sel.has('ALL') ? [] : ['ALL']); return; }
            st.sel.delete('ALL');
            if (st.sel.has(s)) st.sel.delete(s); else st.sel.add(s);
          },
        })))));
        return h('div', { class: 'aa-grid' },
          access,
          h('div', { class: 'aa-colm' }, stripSec, busSec, bankSec, layerSec, labelSec),
          h('div', { class: 'aa-colr' }, copySec, linkSec, isoSec, selSec));
      },
    });
  }
  return { toggle, open, close, selState, selPress, chOnStrip, stripLabel, st, total };
})();
