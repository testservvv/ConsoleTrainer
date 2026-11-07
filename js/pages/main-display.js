'use strict';
/* =====================================================================
   Main Display: alle Mix-Parameter des Kanals in Access
   ===================================================================== */
(() => {
  const { h } = U;
  const C = () => App.ach();
  const S = () => App.sys;
  const ui = { mod: 'eq', sense: true, sel: false };
  const isInp = () => C() && C().type === 'INP';
  const isVca = () => C() && C().type === 'VCA';
  const stereo = () => C() && C().fmt !== 'mono';
  const mic = () => (C() ? Model.chMicSource(S(), C()) : null);
  const io = () => { const s = mic(); return s ? Model.ioOf(S().mixer, s.id) : null; };
  const mode = () => (mic() ? C().input.mode : 'inmix');
  const set = (key, fn) => { const c = C(); if (!c) return; fn(c[key], c); Ops.touch(c, key); };
  const tog = (key, prop) => set(key, (o) => { o[prop] = !o[prop]; });

  const DYN = {
    gate: { name: 'Gate', ico: 'gate', params: [['Threshold', 'thr', 'db', -80, 0], ['Attack', 'att', 'ms', 0.1, 250], ['Hold', 'hold', 'ms', 0, 500], ['Release', 'rel', 'ms', 40, 10000], ['Floor', 'floor', 'db', -128, 0], ['Hysteresis', 'hys', 'db', 0, 6], ['Lookahead', 'look', 'ms', 0, 10]], toggles: [['Ext Key', 'key'], ['SCF', 'scf']] },
    exp: { name: 'Expander', ico: 'dyn', params: [['Threshold', 'thr', 'db', -80, 0], ['Ratio', 'ratio', 'ratio', 0.1, 1], ['Attack', 'att', 'ms', 0.1, 250], ['Release', 'rel', 'ms', 40, 10000], ['Floor', 'floor', 'db', -40, 0], ['Lookahead', 'look', 'ms', 0, 10]], toggles: [] },
    comp: { name: 'Compressor', ico: 'dyn', params: [['Threshold', 'thr', 'db', -70, 20], ['Ratio', 'ratio', 'ratio', 1, 10], ['Attack', 'att', 'ms', 0.1, 20], ['Release', 'rel', 'ms', 40, 10000], ['Make Up', 'makeup', 'db', -20, 20], ['Mix', 'mix', 'pct', 0, 100], ['Lookahead', 'look', 'ms', 0, 10]], toggles: [['Ext Key', 'key'], ['SCF', 'scf']], knee: true },
    lim: { name: 'Limiter', ico: 'dyn', params: [['Threshold', 'thr', 'db', -20, 20], ['Attack', 'att', 'ms', 0.1, 20], ['Hold', 'hold', 'ms', 0, 500], ['Release', 'rel', 'ms', 40, 10000], ['Lookahead', 'look', 'ms', 0, 10]], toggles: [], knee: true },
    deess: { name: 'De-Esser', ico: 'deess', params: [['Frequency', 'freq', 'hz', 20, 10728], ['Q', 'q', 'q', 0.5, 50], ['Threshold', 'thr', 'db', -50, 10], ['Range', 'range', 'db', -30, 0]], toggles: [['Listen', 'listen']] },
  };
  const MOD_OPTS = [
    { v: 'eq', label: 'EQ' }, { v: 'filters', label: 'Filters' }, { v: 'scf', label: 'SCF' }, { v: 'gate', label: 'Gate' }, { v: 'exp', label: 'Expander' },
    { v: 'comp', label: 'Compressor' }, { v: 'lim', label: 'Limiter' }, { v: 'deess', label: 'De-Esser' }, { v: 'pan', label: 'Pan' }, { v: 'afv', label: 'AfV' },
    { v: 'image', label: 'Image' }, { v: 'upmix', label: 'AMBIT' },
  ];

  /* ---------------- linke Spalte: Input ---------------- */
  function inputPanel() {
    const p = h('div', { class: 'panel md-input' });
    const ddSrc = UI.dropdown({
      options: [{ v: 'source', label: 'Source' }, { v: 'inmix', label: 'InMix' }],
      get: mode, set: (v) => { C().input.mode = v; }, dis: () => !isInp() || !mic(), st: () => (mode() === 'inmix' && isInp() ? 'inmix' : ''),
      tip: 'Source = Vorverstärker-Gain der Quelle (Stagebox); InMix = Gain im Kanal-DSP',
    });
    const gain = UI.param({
      label: 'Gain', kind: 'db',
      get: () => (mode() === 'source' && io() ? io().gain : C().input.inmix),
      set: (v) => { if (mode() === 'source' && io()) io().gain = U.clamp(v, -18, 78); else C().input.inmix = U.clamp(v, -128, 80); },
      min: -128, max: 80, dis: () => isVca(), cls: 'inmix', clsOn: () => mode() === 'inmix' && isInp(),
    });
    const bal = UI.param({ label: 'Balance', kind: 'pan', get: () => C().input.bal, set: (v) => { C().input.bal = v; }, min: -100, max: 100, dis: () => !stereo() || !isInp() });
    const line = UI.btn('Line/On', { on: () => !!(io() && io().line), dis: () => !io(), click: () => { io().line = !io().line; } });
    const sp = UI.btn('', { ico: 'toggle', dis: () => !mic(), tip: 'Signal Parameters', click: () => SignalList.paramsWin(mic().id) });
    const pad = UI.btn('PAD', { on: () => !!(io() && io().pad), dis: () => !io() || io().line, click: () => { io().pad = !io().pad; } });
    const p48 = UI.btn('48V', { on: () => !!(io() && io().p48), onCls: 'on-red', dis: () => !io() || io().line, click: () => { io().p48 = !io().p48; } });
    const ms = UI.btn('M/S', { on: () => C().input.ms, dis: () => !stereo() || !isInp(), click: () => tog('input', 'ms') });
    const lc = UI.dropdown({ cls: 'lowcut', options: ['Off', '40Hz', '80Hz', '140Hz'].map((v) => ({ v, label: v })), get: () => (io() ? io().lowcut : 'Off'), set: (v) => { io().lowcut = v; }, dis: () => !io(), text: (v) => (v === 'Off' ? 'Low Cut' : 'Low Cut ' + v) });
    const ph1 = UI.btn('1', { ico: 'phase', on: () => C().input.ph1, dis: () => !isInp(), click: () => tog('input', 'ph1') });
    const mono = UI.btn('M', { on: () => C().input.mono, dis: () => !stereo() || !isInp(), click: () => tog('input', 'mono') });
    const ph2 = UI.btn('2', { ico: 'phase', on: () => C().input.ph2, dis: () => !isInp(), click: () => tog('input', 'ph2') });
    const ll = UI.btn('LL', { ico: 'll', on: () => C().input.lToB, dis: () => !stereo() || !isInp(), click: () => set('input', (o) => { o.lToB = !o.lToB; o.rToB = false; }) });
    const sw = UI.btn('', { ico: 'swap', on: () => C().input.swap, dis: () => !stereo() || !isInp(), tip: 'Left/Right reverse', click: () => tog('input', 'swap') });
    const rr = UI.btn('RR', { ico: 'rr', on: () => C().input.rToB, dis: () => !stereo() || !isInp(), click: () => set('input', (o) => { o.rToB = !o.rToB; o.lToB = false; }) });
    const abc = ['A', 'B', 'C'].map((s) => UI.btn(s, {
      on: () => C().input.abc === s && Model.hasSlot(S().mixer, C(), s), onCls: 'on-blue',
      dis: () => !isInp() || C().input.tone || !Model.hasSlot(S().mixer, C(), s),
      tip: `Alternativer Eingang ${s} (Quellen im Signal List unter "Inputs ${s}" zuweisen)`,
      click: () => { C().input.abc = s; },
    }));
    const tone = UI.btn('Tone', { on: () => C().input.tone, onCls: 'on-white', dis: () => !isInp(), click: () => tog('input', 'tone') });
    p.append(
      h('div', { class: 'r2' }, ddSrc, UI.btn('Sel', { cls: 'selbtn', on: () => ui.sel, click: () => { ui.sel = !ui.sel; } })),
      gain, bal,
      h('div', { class: 'g2' }, line, sp),
      h('div', { class: 'g3' }, pad, p48, ms),
      h('div', { class: 'r-right' }, lc),
      h('div', { class: 'g3' }, ph1, mono, ph2),
      h('div', { class: 'g3' }, ll, sw, rr),
      h('div', { class: 'g4' }, ...abc, tone));
    return p;
  }

  /* ---------------- Fader ---------------- */
  function faderPanel() {
    const fd = W.fader({ get: () => C().fader.level, set: (v) => Ops.setLevel(C(), v), capH: 46 });
    const lvl = UI.param({ kind: 'fader', get: () => C().fader.level, set: (v) => Ops.setLevel(C(), v), min: -128, max: 15, nobtn: true });
    lvl.classList.add('md-lvl');
    return h('div', { class: 'panel md-fader' },
      h('div', { class: 'ptitle' }, 'Fader'),
      h('div', { class: 'mdf-body' }, fd,
        h('div', { class: 'mdf-btns' },
          UI.btn('Mute', { cls: 'mute', on: () => C().fader.mute, onCls: 'on-red', click: () => Ops.setMute(C(), !C().fader.mute) }),
          UI.btn('', { ico: 'plus', repeat: true, click: (e) => Ops.setLevel(C(), UI.STEPS.fader(C().fader.level, 1, e.shiftKey)) }),
          lvl,
          UI.btn('', { ico: 'minus', repeat: true, click: (e) => Ops.setLevel(C(), UI.STEPS.fader(C().fader.level, -1, e.shiftKey)) }),
          h('div', { class: 'grow' }),
          UI.btn('AFL', { on: () => C().fader.afl, onCls: 'on-yellow', click: () => Ops.setSolo(C(), 'afl', !C().fader.afl) }),
          UI.btn('PFL', { on: () => C().fader.pfl, onCls: 'on-yellow', click: () => Ops.setSolo(C(), 'pfl', !C().fader.pfl) }))));
  }

  /* ---------------- mittlere Spalte ---------------- */
  function modBtn(label, ico, key, extraDis) {
    return UI.btn(label, { ico, cls: 'modbtn', on: () => C()[key].on, onCls: 'on-white', dis: () => isVca() || (extraDis && extraDis()), click: () => tog(key, 'on'), ctx: (e) => Ops.moduleMenu(e, C(), key) });
  }
  function col2() {
    const MODES = { ms: 'ms', m: 'm', fr: 'Frames' };
    const delayParam = UI.param({
      label: 'Time', kind: 'delay',
      get: () => { const d = C().delay; return d.mode === 'm' ? Math.round(d.time * 0.343 * 100) / 100 : d.mode === 'fr' ? Math.round((d.time / 40) * 100) / 100 : d.time; },
      set: (v) => set('delay', (d) => { d.time = U.clamp(d.mode === 'm' ? v / 0.343 : d.mode === 'fr' ? v * 40 : v, 0, 2730); }),
      fmt: (v) => { const d = C().delay; return d.mode === 'm' ? v.toFixed(2) + 'm' : d.mode === 'fr' ? v.toFixed(2) + 'fr' : v.toFixed(2) + 'ms'; },
      min: 0, max: 2730, dis: () => isVca(),
    });
    return h('div', { class: 'md-col2' },
      h('div', { class: 'panel md-small' }, modBtn('Digamp', 'amp', 'digamp'),
        UI.param({ label: 'Gain', kind: 'db', get: () => C().digamp.gain, set: (v) => set('digamp', (d) => { d.gain = v; }), min: -24, max: 24, dis: () => isVca() })),
      h('div', { class: 'panel md-small' }, modBtn('Delay', 'clock', 'delay'), delayParam,
        UI.btn('', { text: () => 'MODE: ' + MODES[C().delay.mode], dis: () => isVca(), click: () => set('delay', (d) => { d.mode = d.mode === 'ms' ? 'm' : d.mode === 'm' ? 'fr' : 'ms'; }) })),
      h('div', { class: 'panel md-small' }, modBtn('Insert', 'ins', 'insert'), W.hbar(() => (C() && C().insert.on ? Engine.ins(C().id) : -140)),
        UI.param({ label: 'Send', kind: 'db', get: () => C().insert.send, set: (v) => set('insert', (d) => { d.send = v; }), min: -128, max: 24, dis: () => isVca() }),
        UI.param({ label: 'Mix', kind: 'pct', get: () => C().insert.mix, set: (v) => set('insert', (d) => { d.mix = v; }), min: 0, max: 100, dis: () => isVca() }),
        UI.btn('Meter Return', { on: () => C().insert.ret, dis: () => isVca(), click: () => tog('insert', 'ret') })),
      h('div', { class: 'panel md-small' }, modBtn('Direct Output', 'dout', 'dout', () => !isInp()), W.hbar(() => (C() && C().dout.on ? Engine.dout(C().id) : -140)),
        UI.param({ label: 'Send', kind: 'db', get: () => C().dout.send, set: (v) => set('dout', (d) => { d.send = v; }), min: -128, max: 24, dis: () => isVca() || !isInp() })),
      h('div', { class: 'panel md-meter' }, h('div', { class: 'ptitle' }, 'Meter'), h('div', { class: 'mdm-wrap' }, W.chMeter(() => (C() ? C().id : null), { scale: 'full' }))));
  }

  /* ---------------- Editor (Mitte) ---------------- */
  function bandCol(kind, i) {
    const role = Dsp.ROLES[kind][i];
    const B = () => C()[kind].b[i];
    const sb = (fn) => set(kind, (m) => fn(m.b[i]));
    const isSlope = () => B().type === 'Filter' || B().type === 'Shelf';
    const noGain = () => ['Filter', 'Notch', 'Off'].includes(B().type);
    return h('div', { class: 'band' },
      UI.dropdown({ options: Dsp.TYPE_OPTS[role].map((v) => ({ v, label: v })), get: () => B().type, set: (v) => sb((b) => { b.type = v; }), dis: () => isVca() }),
      UI.param({ kind: 'q', get: () => (isSlope() ? B().slope : B().q), set: (v) => sb((b) => { if (isSlope()) b.slope = v; else b.q = U.clamp(v, 0.1, 80); }),
        step: (v, d) => (isSlope() ? (d > 0 ? 12 : 6) : UI.STEPS.q(v, d)), fmt: (v) => (isSlope() ? v + 'dB/Oct' : U.fmtQ(v)), min: 0.1, max: 80, dis: () => isVca() || B().type === 'Off' }),
      UI.param({ kind: 'hz', get: () => B().freq, set: (v) => sb((b) => { b.freq = v; }), min: 20, max: 19998, dis: () => isVca() || B().type === 'Off' }),
      UI.param({ kind: 'db', get: () => B().gain, set: (v) => sb((b) => { b.gain = v; }), min: -24, max: 24, dis: () => isVca() || noGain() }));
  }
  function labelsCol(first) {
    const lb = (t) => h('div', { class: 'blbl' }, t);
    const qLbl = h('div', { class: 'blbl' }, 'Q');
    return h('div', { class: 'band labels' }, lb('Type'), qLbl, lb('Frequency'), lb('Gain'));
  }
  function edEq(kind) {
    const n = C() ? C()[kind].b.length : 4;
    const cols = [];
    if (n === 4) cols.push(bandCol(kind, 0), bandCol(kind, 1), labelsCol(), bandCol(kind, 2), bandCol(kind, 3));
    else cols.push(bandCol(kind, 0), labelsCol(), bandCol(kind, 1));
    const extra = kind === 'scf' ? h('div', { class: 'scf-target' }, h('span', {}, 'Sidechain filters feed:'),
      ...['Gate', 'Compressor'].map((t) => UI.btn(t, { on: () => C().scf.target === t, onCls: 'on-blue', click: () => set('scf', (m) => { m.target = t; }) })),
      UI.btn('On', { on: () => C().scf.on, onCls: 'on-blue', click: () => tog('scf', 'on') })) : null;
    return h('div', { class: 'ed-eq' }, W.eqGraph(C, kind), h('div', { class: 'bands n' + n }, ...cols), extra);
  }
  function edDyn(kind) {
    const D = DYN[kind];
    const params = D.params.map(([label, key, k, mn, mx]) => UI.param({ label, kind: k, get: () => C()[kind][key], set: (v) => set(kind, (m) => { m[key] = v; }), min: mn, max: mx, dis: () => isVca() }));
    const tg = D.toggles.map(([label, key]) => UI.btn(label, { on: () => C()[kind][key], onCls: key === 'listen' ? 'on-yellow' : 'on-pink', dis: () => isVca(), click: () => tog(kind, key) }));
    if (D.knee) tg.push(UI.btn('', { text: () => 'Knee: ' + C()[kind].knee, dis: () => isVca(), click: () => set(kind, (m) => { m.knee = m.knee === 'Soft' ? 'Hard' : 'Soft'; }) }));
    if (kind === 'deess') tg.unshift(UI.btn('', { text: () => 'Mode: ' + C().deess.mode, click: () => set('deess', (m) => { m.mode = m.mode === 'De-Ess' ? 'De-Boom' : 'De-Ess'; }) }));
    const id = () => (C() ? C().id : null);
    const meters = h('div', { class: 'dyn-meters' },
      h('div', { class: 'dm' }, h('div', { class: 'dm-l' }, 'In'), W.meter({ ch: id, legs: () => ['M'], point: () => 'Input', ctx: false, cls: 'dm-m' })),
      h('div', { class: 'dm' }, h('div', { class: 'dm-l' }, 'GR'), W.grbar(() => (C() ? Engine.gr(C().id)[kind] : 0), 'dm-gr')),
      h('div', { class: 'dm' }, h('div', { class: 'dm-l' }, 'Out'), W.meter({ ch: id, legs: () => ['M'], point: () => 'Pre Fader', ctx: false, cls: 'dm-m' })));
    return h('div', { class: 'ed-dyn' },
      h('div', { class: 'ed-dyn-top' },
        h('div', { class: 'ed-dyn-graph' }, W.dynCurve(C, kind, true)), meters,
        h('div', { class: 'ed-dyn-params' }, UI.btn(D.name, { ico: D.ico, cls: 'modbtn', on: () => C()[kind].on, onCls: 'on-pink', dis: () => isVca(), click: () => tog(kind, 'on') }), ...params, h('div', { class: 'g2' }, ...tg))));
  }
  function edPan() {
    return h('div', { class: 'ed-pan' }, h('div', { class: 'ed-pan-graph' }, W.panGraph(C, true)),
      h('div', { class: 'ed-side' },
        UI.btn('Pan', { ico: 'pan', cls: 'modbtn', on: () => C().pan.on, onCls: 'on-yellow', dis: () => isVca(), click: () => tog('pan', 'on') }),
        UI.param({ label: 'L / R', kind: 'pan', get: () => C().pan.lr, set: (v) => set('pan', (p) => { p.lr = v; }), min: -100, max: 100, dis: () => isVca() }),
        UI.param({ label: 'F / B', kind: 'pan', get: () => C().pan.fb, set: (v) => set('pan', (p) => { p.fb = v; }), fmt: U.fmtFB, min: -100, max: 100, dis: () => isVca() }),
        UI.param({ label: 'Diverg.', kind: 'pct', get: () => C().pan.div, set: (v) => set('pan', (p) => { p.div = v; }), min: 0, max: 100, dis: () => isVca() }),
        UI.param({ label: 'LFE', kind: 'db', get: () => C().pan.lfe, set: (v) => set('pan', (p) => { p.lfe = v; }), min: -128, max: 10, dis: () => isVca() }),
        UI.btn('Centre', { dis: () => isVca(), click: () => set('pan', (p) => { p.lr = 0; p.fb = 0; }) }),
        h('div', { class: 'hint' }, 'F/B und Divergenz wirken auf Surround-Busse (z. B. PGM 5.1). Der Mono-Kanal wird mit konstanter Leistung (-3 dB Mitte) verteilt.')));
  }
  function edAfv() {
    return h('div', { class: 'ed-afv' },
      h('div', { class: 'ed-side' },
        UI.btn('AfV', { ico: 'cam', cls: 'modbtn', on: () => C().afv.on, onCls: 'on-white', dis: () => isVca(), click: () => tog('afv', 'on') }),
        h('div', { class: 'prow nobtn' }, h('div', { class: 'plbl' }, 'Camera'), UI.dropdown({ options: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ v: n, label: 'Cam ' + n })), get: () => C().afv.cam, set: (v) => set('afv', (a) => { a.cam = v; }) })),
        UI.param({ label: 'Off-Air', kind: 'db', get: () => C().afv.level, set: (v) => set('afv', (a) => { a.level = v; }), min: -60, max: 0 }),
        UI.param({ label: 'Attack', kind: 'ms', get: () => C().afv.att, set: (v) => set('afv', (a) => { a.att = v; }), min: 10, max: 5000 }),
        UI.param({ label: 'Release', kind: 'ms', get: () => C().afv.rel, set: (v) => set('afv', (a) => { a.rel = v; }), min: 10, max: 10000 })),
      h('div', { class: 'ed-side' }, h('div', { class: 'sect' }, h('span', {}, 'Bildmischer-Tally (Simulation)')),
        h('div', { class: 'g4' }, ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => UI.btn('Cam ' + n, { on: () => Engine.cam === n, onCls: 'on-red', click: () => Engine.setCam(n) }))),
        h('div', { class: 'hint' }, 'Audio-follows-Video: Ist die gewählte Kamera nicht „on air“, wird der Kanal um den Off-Air-Wert abgesenkt. Schalte hier die On-Air-Kamera um und beobachte das Meter.')));
  }
  function edImage() {
    return h('div', { class: 'ed-afv' }, h('div', { class: 'ed-side' },
      UI.btn('Image', { ico: 'img', cls: 'modbtn', on: () => C().image.on, onCls: 'on-blue', dis: () => !stereo(), click: () => tog('image', 'on') }),
      UI.param({ label: 'Width', kind: 'pct', get: () => C().image.width, set: (v) => set('image', (a) => { a.width = v; }), min: 0, max: 200, dis: () => !stereo() }),
      UI.param({ label: 'Rotation', kind: 'int', fmt: (v) => v + '°', get: () => C().image.rot, set: (v) => set('image', (a) => { a.rot = v; }), min: -45, max: 45, dis: () => !stereo() }),
      h('div', { class: 'hint' }, 'Image (Stereobreite) ist nur für Stereo-Kanäle verfügbar.')));
  }
  function edUpmix() {
    return h('div', { class: 'ed-afv' }, h('div', { class: 'ed-side' }, h('div', { class: 'hint' }, 'AMBIT (Upmix Stereo → Surround) steht nur für Stereo-Kanäle zur Verfügung, die einer Upmix-Gruppe zugeordnet sind. Diese Funktion ist im Trainer nicht simuliert.')));
  }
  function editor() {
    const body = h('div', { class: 'ed-body' });
    let shown = null;
    const renderBody = () => {
      shown = ui.mod;
      body.textContent = '';
      const k = ui.mod;
      const content = k === 'eq' || k === 'filters' || k === 'scf' ? edEq(k) : DYN[k] ? edDyn(k) : k === 'pan' ? edPan() : k === 'afv' ? edAfv() : k === 'image' ? edImage() : edUpmix();
      body.append(content);
    };
    UI.bind(() => { if (shown !== ui.mod) renderBody(); });
    const head = h('div', { class: 'ed-head' },
      UI.dropdown({ cls: 'ed-dd', options: MOD_OPTS, get: () => ui.mod, set: (v) => { ui.mod = v; } }),
      UI.btn('Sel', { cls: 'selbtn', on: () => ui.sel, click: () => { ui.sel = !ui.sel; }, tip: 'Modul für die Bedienelemente der Konsole auswählen' }),
      UI.btn('Sense', { cls: 'selbtn', on: () => ui.sense, tip: 'Sense: Klick auf eine Übersichtsgrafik öffnet das Modul hier', click: () => { ui.sense = !ui.sense; } }));
    return h('div', { class: 'panel md-editor' }, head, body);
  }

  /* ---------------- Übersichts-Kacheln ---------------- */
  function thumb(key, label, ico, onCls, graph, o = {}) {
    const dis = () => (o.dis ? o.dis() : isVca());
    const b = UI.btn(label, { ico, cls: 'th-btn', on: () => C()[key].on && !dis(), onCls, dis, click: () => tog(key, 'on') });
    const more = UI.btn('', { ico: 'dots', cls: 'th-more', dis, click: (e) => Ops.moduleMenu(e, C(), key) });
    const body = h('div', { class: 'th-body' }, graph, o.gr ? W.grbar(() => (C() ? Engine.gr(C().id)[key] || 0 : 0), 'th-gr') : null);
    body.addEventListener('click', () => { if (!dis() && ui.sense) { ui.mod = key; UI.changed(true); } });
    UI.bind(() => {
      body.classList.toggle('on', !!(C() && C()[key].on && !dis()));
      body.classList.toggle('dis', dis());
      body.classList.toggle('cur', ui.mod === key);
      body.dataset.c = onCls;
    });
    return h('div', { class: 'panel thumb' + (o.cls ? ' ' + o.cls : '') }, h('div', { class: 'th-head' }, b, more), body);
  }
  function presets() {
    return h('div', { class: 'panel md-presets' }, h('div', { class: 'ptitle' }, 'Channel Presets'),
      h('div', { class: 'g2' },
        UI.btn('Save', { click: () => UI.prompt('Save Channel Preset', (C().label || Model.chName(C())) + ' Preset', (n) => { if (n) Ops.savePreset('channel', C(), n); }) }),
        UI.btn('Load', { click: () => UI.pick('Load Channel Preset', Ops.presetsOf('channel').map((p) => ({ label: p.name, sub: p.date, p })), (it) => Ops.loadPreset(it.p, C()), { empty: 'Noch keine Channel Presets gespeichert.' }) })));
  }

  Pages['main-display'] = {
    title: 'Main Display',
    render(root) {
      const grid = h('div', { class: 'md' });
      grid.append(
        h('div', { class: 'md-col1' }, inputPanel(), faderPanel()),
        col2(),
        editor(),
        h('div', { class: 'md-c4' }, presets(),
          thumb('eq', 'EQ', 'eq', 'on-blue', W.thumbEq(C, 'eq')),
          thumb('filters', 'Filters', 'filt', 'on-blue', W.thumbEq(C, 'filters')),
          thumb('scf', 'SCF', 'filt', 'on-blue', W.thumbEq(C, 'scf'))),
        h('div', { class: 'md-c5' },
          h('div', { class: 'panel md-presets g2b' }, UI.btn('X-Tra\nButtons', { cls: 'wrap tall', click: () => Shell.go('extra-buttons') }), UI.btn('Channel\nConfig', { cls: 'wrap tall', click: () => Shell.go('channel-config') })),
          thumb('afv', 'AfV', 'cam', 'on-white', W.afvGraph(C)),
          thumb('upmix', 'AMBIT', 'star', 'on-blue', h('div', { class: 'th-empty' }), { dis: () => true }),
          thumb('image', 'Image', 'img', 'on-blue', W.imageGraph(C), { dis: () => !stereo() })),
        h('div', { class: 'md-dyn' },
          thumb('gate', 'Gate', 'gate', 'on-pink', W.dynCurve(C, 'gate'), { gr: true }),
          thumb('exp', 'Expander', 'dyn', 'on-pink', W.dynCurve(C, 'exp'), { gr: true }),
          thumb('comp', 'Compressor', 'dyn', 'on-pink', W.dynCurve(C, 'comp'), { gr: true }),
          thumb('lim', 'Limiter', 'dyn', 'on-pink', W.dynCurve(C, 'lim'), { gr: true })),
        h('div', { class: 'md-deess' }, thumb('deess', 'De-Esser', 'deess', 'on-pink', W.dynCurve(C, 'deess'), { gr: true })),
        h('div', { class: 'md-pan' }, thumb('pan', 'Pan', 'pan', 'on-yellow', W.panGraph(C))));
      root.append(grid);
    },
  };
  window.MainDisplay = { ui };
})();
