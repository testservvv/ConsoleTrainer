'use strict';
/* =====================================================================
   Datenmodell: Produkte, Systeme (lokal/remote), Mischer-Zustand,
   Signalliste, Produktionen, Snapshots, Demo-Inhalte.
   ===================================================================== */
const Model = (() => {
  /* ---------------- Produkte / Emulationen ---------------- */
  const PRODUCTS = {
    '36mk2-16': { family: '36', model: 'mc² 36 MK2', variant: '16 Faders', title: 'mc2 36 mk2', strips: 0, main: 16 },
    '36mk2-32': { family: '36', model: 'mc² 36 MK2', variant: '32 Faders', title: 'mc2 36 mk2', strips: 16, main: 16 },
    '36mk2-48': { family: '36', model: 'mc² 36 MK2', variant: '48 Faders', title: 'mc2 36 mk2', strips: 32, main: 16 },
    '36xp-16': { family: '36', model: 'mc² 36 MK2 xp', variant: '16 Faders', title: 'mc2 36 mk2 xp', strips: 0, main: 16 },
    '36xp-32': { family: '36', model: 'mc² 36 MK2 xp', variant: '32 Faders', title: 'mc2 36 mk2 xp', strips: 16, main: 16 },
    '36xp-48': { family: '36', model: 'mc² 36 MK2 xp', variant: '48 Faders', title: 'mc2 36 mk2 xp', strips: 32, main: 16 },
    '56mk3': { family: '56', model: 'mc² 56 MK3', variant: '', title: 'mc2 56 mk3', strips: 32, main: 16 },
    '96': { family: '96', model: 'mc² 96', variant: '', title: 'mc2 96', strips: 48, main: 16 },
    '96x': { family: '96', model: 'mc² 96 Xtra', variant: '', title: 'mc2 96 xtra', strips: 48, main: 24 },
  };
  const DEFAULT_CFG = {
    '36': { INP: 32, GRP: 8, AUX: 8, SUM: 4, VCA: 8 },
    '56': { INP: 48, GRP: 16, AUX: 16, SUM: 8, VCA: 16 },
    '96': { INP: 64, GRP: 24, AUX: 24, SUM: 8, VCA: 16 },
  };
  const CFG_MAX = { INP: 128, GRP: 32, AUX: 32, SUM: 16, VCA: 32 };
  const SW_VERSION = '10.8.0.1';

  const TYPES = ['INP', 'GRP', 'AUX', 'SUM', 'VCA'];
  const TYPE_INFO = {
    INP: { long: 'Input', plural: 'Inputs', tint: 'inp' },
    GRP: { long: 'Group', plural: 'Groups', tint: 'grp' },
    AUX: { long: 'Aux', plural: 'Auxes', tint: 'aux' },
    SUM: { long: 'Sum', plural: 'Sums', tint: 'sum' },
    VCA: { long: 'VCA', plural: 'VCAs', tint: 'vca' },
  };
  const LEGS = { mono: ['M'], stereo: ['L', 'R'], '5.1': ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'] };
  const LEG_NAME = { M: 'Mono', L: 'Left', R: 'Right', C: 'Centre', LFE: 'LFE', Ls: 'Left Surround', Rs: 'Right Surround' };
  const LEG_TAG = { M: 'M', L: 'L', R: 'R', C: 'C', LFE: 'e', Ls: 's', Rs: 's' };
  const legs = (fmt) => LEGS[fmt] || LEGS.mono;

  /* ---------------- Modul-Standardwerte ---------------- */
  const band = (type, freq, extra) => Object.assign({ type, q: 1.0, slope: 12, freq, gain: 0 }, extra || {});
  const defEq = () => [band('Bell', 100), band('Bell', 400), band('Bell', 2500), band('Bell', 8000)];
  const defFilt = () => [band('Filter', 20), band('Filter', 19998)];
  const defIO = () => ({ gain: 0, pad: false, p48: false, lowcut: 'Off', line: false });
  const MODULE_KEYS = ['input', 'digamp', 'delay', 'insert', 'dout', 'filters', 'eq', 'scf', 'gate', 'exp', 'comp', 'lim', 'deess', 'pan', 'image', 'afv', 'upmix'];
  const MODULE_NAMES = {
    input: 'Input', digamp: 'Digamp', delay: 'Delay', insert: 'Insert', dout: 'Direct Output', filters: 'Filters', eq: 'EQ', scf: 'SCF',
    gate: 'Gate', exp: 'Expander', comp: 'Compressor', lim: 'Limiter', deess: 'De-Esser', pan: 'Pan', image: 'Image', afv: 'AfV', upmix: 'AMBIT',
  };
  const PRESET_TYPES = {
    channel: { name: 'Channel Preset', ext: '.pch' }, eq: { name: 'EQ Preset', ext: '.peq' }, filters: { name: 'Filter Preset', ext: '.pfi' },
    scf: { name: 'SCF Preset', ext: '.psc' }, gate: { name: 'Gate Preset', ext: '.pga' }, exp: { name: 'Expander Preset', ext: '.pex' },
    comp: { name: 'Compressor Preset', ext: '.pco' }, lim: { name: 'Limiter Preset', ext: '.pli' }, deess: { name: 'De-Esser Preset', ext: '.pde' },
    pan: { name: 'Pan Preset', ext: '.ppa' }, delay: { name: 'Delay Preset', ext: '.pdl' }, digamp: { name: 'Digamp Preset', ext: '.pdg' },
    afv: { name: 'AfV Preset', ext: '.paf' }, image: { name: 'Image Preset', ext: '.pim' },
  };

  function defaultChannel(type, num) {
    return {
      id: type + num, type, num, label: '',
      fmt: (type === 'GRP' || type === 'SUM') ? 'stereo' : 'mono',
      input: { mode: 'source', inmix: 0, bal: 0, ms: false, mono: false, lToB: false, rToB: false, swap: false, ph1: false, ph2: false, abc: 'A', tone: false },
      digamp: { on: false, gain: 0 },
      delay: { on: false, time: 0, mode: 'ms' },
      insert: { on: false, send: 0, mix: 100, ret: false },
      dout: { on: false, send: 0, pick: 'Post Fader' },
      filters: { on: false, b: defFilt() },
      eq: { on: false, b: defEq() },
      scf: { on: false, target: 'Compressor', b: [band('Filter', 120), band('Bell', 4000)] },
      gate: { on: false, thr: -50, att: 0.5, hold: 20, rel: 200, floor: -80, hys: 3, look: 0, key: false, scf: false },
      exp: { on: false, thr: -40, ratio: 0.5, att: 1, rel: 200, floor: -20, look: 0 },
      comp: { on: false, thr: -20, ratio: 4, att: 5, rel: 200, makeup: 0, mix: 100, look: 0, knee: 'Soft', key: false, scf: false },
      lim: { on: false, thr: 0, att: 1, hold: 10, rel: 200, look: 0, knee: 'Hard' },
      deess: { on: false, mode: 'De-Ess', listen: false, freq: 6000, q: 2, thr: -20, range: -10 },
      pan: { on: true, lr: 0, fb: 0, div: 100, lfe: -128 },
      image: { on: false, width: 100, rot: 0 },
      afv: { on: false, cam: 1, level: -10, att: 200, rel: 1000 },
      upmix: { on: false },
      fader: { level: type === 'INP' ? -128 : 0, mute: false, afl: false, pfl: false },
      aux: {}, grp: [], sum: [], vca: [],
      meterPick: type === 'INP' ? 'Pre Fader' : 'Post Fader',
      color: null,
      order: ['filters', 'eq', 'insert', 'gate', 'exp', 'comp', 'lim', 'deess', 'delay', 'digamp'],
      snapIso: false,
    };
  }
  const ORDER_DEFAULT = defaultChannel('INP', 1).order;

  function defaultMonitoring() {
    return {
      crm1: { src: 'SUM1', vol: -20, dim: false, cut: false, mono: false, spk: 'Main' },
      crm2: { src: 'AUX1', vol: -24, dim: false, cut: false, mono: false, spk: 'Main' },
      hp: { vol: -18, follow: 'CRM 1' },
      pafl: 'PFL', tb: { mon: false, codec: false, all: false }, tbLevel: -6,
      dimLevel: -20,
    };
  }
  function defaultSysSettings() {
    return {
      headline: 'time', loudCh: '', loudRun: true, centralMetering: true, peakHold: 2, meterFall: 24,
      loudStd: 'EBU R128', tcSource: 'Internal', tcRate: 25, oscF1: 1000, oscL1: -18, oscF2: 440, oscL2: -18, pinkL: -20,
      backupLimit: 0, backupInt: 60, isoProhibit: false, tooltips: true, labelMode: 'label', fbStep: 0.25,
    };
  }
  function defaultExtraButtons() {
    const fns = ['Bank 1', 'Bank 2', 'Mute Group 1', 'Mute Group 2', 'PFL/AFL Clear', 'Tone All Off', 'Talkback Mon', 'Talkback Codec',
      'Next Cue', 'Previous Cue', 'Central Metering', 'Oscillator', '', '', '', '', '', '', '', '', '', '', '', ''];
    return fns.map((f, i) => ({ id: i + 1, fn: f, label: f }));
  }
  function defaultUserButtons() {
    return [
      { id: 1, fn: 'Talkback Mon', label: 'TB Mon' }, { id: 2, fn: 'Talkback Codec', label: 'TB Codec' },
      { id: 3, fn: 'Mute Group 1', label: 'MG 1' }, { id: 4, fn: 'Mute Group 2', label: 'MG 2' },
      { id: 5, fn: 'Next Cue', label: 'Cue +' }, { id: 6, fn: 'Previous Cue', label: 'Cue -' },
      { id: 7, fn: '', label: '' }, { id: 8, fn: '', label: '' },
    ];
  }

  /* ---------------- Mischer ---------------- */
  function createMixer(cfg, productKey) {
    const m = {
      channels: {}, conn: {}, sigLabels: {}, sigIso: {}, protect: {}, io: {},
      desk: null, mon: defaultMonitoring(),
      snapFolders: [{ name: 'Default', snaps: [] }], curFolder: 0,
      cuelists: [{ name: 'Cuelist 1', cues: [] }], curCuelist: 0, cuePos: -1,
      isoSets: [{ name: 'Iso Set 1', iso: {} }], activeIso: -1,
      fadeSets: [{ name: 'Default', times: { fader: 2, pan: 2, aux: 2, eq: 0, dyn: 0 } }], activeFade: 0,
      trimSets: [{ name: 'Trim 1', active: false, trims: {} }],
      gIso: { desk: false, connection: false, abc: false, label: false, dsp: false, io: false, bay: false, plugin: false },
      sys: defaultSysSettings(),
      cmdTriggers: [],
      automix: [{ name: 'Automix 1', on: false, members: {} }, { name: 'Automix 2', on: false, members: {} }],
      muteGroups: [{ name: 'Mute Group 1', on: false, members: [] }, { name: 'Mute Group 2', on: false, members: [] }],
      couples: [], links: [], userLists: [],
    };
    for (const t of TYPES) for (let n = 1; n <= (cfg[t] || 0); n++) m.channels[t + n] = defaultChannel(t, n);
    m.desk = defaultDesk(cfg, productKey, m);
    return m;
  }

  function stripCount(productKey) { const p = PRODUCTS[productKey]; return p.strips + p.main; }

  function defaultDesk(cfg, productKey, m) {
    const p = PRODUCTS[productKey];
    const total = p.strips + p.main;
    const ids = (t, from, n) => { const out = []; for (let i = 0; i < n; i++) { const id = t + (from + i); out.push(cfg[t] >= from + i ? id : null); } return out; };
    const banks = [];
    for (let b = 0; b < 6; b++) banks.push(Array.from({ length: total }, () => [null, null]));
    // Bank 1: Kanalstreifen = Inputs, Hauptstreifen = VCA/Groups/Sums
    const s1 = ids('INP', 1, p.strips), s2 = ids('INP', 1 + p.strips, p.strips);
    const mainA = [...ids('VCA', 1, 8), ...ids('GRP', 1, 4), ...ids('SUM', 1, 4), ...ids('SUM', 5, 4), ...ids('GRP', 5, 4)].slice(0, p.main);
    const mainB = [...ids('AUX', 1, 16), ...ids('GRP', 5, 8)].slice(0, p.main);
    for (let i = 0; i < p.strips; i++) banks[0][i] = [s1[i], s2[i] || ids('AUX', 1, p.strips)[i]];
    for (let i = 0; i < p.main; i++) banks[0][p.strips + i] = [mainA[i] || null, mainB[i] || null];
    // Bank 2: Aux & Groups
    const a1 = [...ids('AUX', 1, 16), ...ids('GRP', 1, 16)], a2 = [...ids('INP', 1, 32)];
    for (let i = 0; i < p.strips; i++) banks[1][i] = [a1[i] || null, a2[i] || null];
    const m2 = [...ids('SUM', 1, 8), ...ids('VCA', 9, 8)];
    for (let i = 0; i < p.main; i++) banks[1][p.strips + i] = [m2[i] || null, null];
    // Bei 16-Fader-Varianten: Inputs auf Bank 1 Layer 2 der Hauptstreifen
    if (p.strips === 0) for (let i = 0; i < p.main; i++) banks[0][i] = [ids('INP', 1, 16)[i], ids('VCA', 1, 16)[i]];
    return { bank: 0, banks, layer: Array(total).fill(0), labelMode: 'label' };
  }

  /* ---------------- Systeme ---------------- */
  function makeSystem(o) {
    const fam = PRODUCTS[o.product].family;
    const cfg = Object.assign({}, DEFAULT_CFG[fam], o.cfg || {});
    return {
      id: o.id, name: o.name, kind: o.kind, product: o.product, ip1: o.ip1, ip2: o.ip2 || '',
      sw: SW_VERSION, cfg, io: o.io || [], synced: !!(o.io && o.io.length),
      mixer: createMixer(cfg, o.product), activeProd: '', lastSnap: '',
      prods: [], fallback: [], presets: [], configStamp: U.stamp(),
      xtra: defaultExtraButtons(), userBtns: defaultUserButtons(),
      thumbs: [{ name: 'README.txt', type: 'Text' }],
      log: [],
    };
  }

  /* ---------------- I/O-Geräte & Signale ---------------- */
  // gen = Signalprofil für die Pegelsimulation, ctr = spektraler Schwerpunkt (Hz)
  function ioDevice(code, dev, kind, nIn, nOut, gens) {
    const out = [];
    for (let i = 1; i <= nIn; i++) {
      const g = gens && gens[i - 1];
      out.push({
        id: `ext:${code}:in:${i}`, dir: 'src', dev, code, n: i, ext: true, mic: kind === 'mic', fmt: 'M',
        label: `${dev} ${kind === 'mic' ? 'Mic' : 'In'} ${i}`, short: `${code} ${i}`,
        desc: `${dev} / ${kind === 'mic' ? 'Mic-Line' : 'Line In'} ${i}`, path: ['I/O Signals', dev],
        gen: g ? { type: g, seed: (code.charCodeAt(0) * 31 + i * 7) } : { type: 'none', seed: i },
      });
    }
    for (let i = 1; i <= nOut; i++) {
      out.push({
        id: `ext:${code}:out:${i}`, dir: 'dst', dev, code, n: i, ext: true, fmt: 'M',
        label: `${dev} Out ${i}`, short: `${code}o ${i}`, desc: `${dev} / Line Out ${i}`, path: ['I/O Signals', dev],
      });
    }
    return out;
  }

  function studioIO(variant) {
    const band = ['kick', 'snare', 'hihat', 'tom', 'tom', 'ohL', 'ohR', 'bass', 'guitar', 'acoustic', 'keysL', 'keysR', 'brass', 'brass2', 'vocal', 'vocal2', 'vocal3'];
    const news = ['speech', 'speech2', 'speech3', 'speech4'];
    if (variant === 'news') {
      return [
        ...ioDevice('SB1', 'Stagebox 1', 'mic', 16, 8, ['speech', 'speech2', 'speech3', 'speech4', 'crowdL', 'crowdR']),
        ...ioDevice('PO', 'Playout', 'line', 8, 0, ['music', 'musicR', 'jingle', 'jingleR']),
        ...ioDevice('CDC', 'Codec', 'line', 4, 4, ['codec', 'codec2']),
        ...ioDevice('REC', 'Recorder', 'line', 0, 8),
        ...ioDevice('TX', 'Broadcast Out', 'line', 0, 8),
        ...ioDevice('CRM', 'Monitoring', 'line', 0, 6),
      ];
    }
    if (variant === 'ob') {
      return [
        ...ioDevice('SB1', 'Stadion Box', 'mic', 24, 8, ['crowdL', 'crowdR', 'crowd', 'crowd2', 'kickball', 'kickball', 'kickball', 'kickball', 'speech', 'speech2']),
        ...ioDevice('CDC', 'Codec', 'line', 4, 4, ['codec', 'codec2']),
        ...ioDevice('PO', 'EVS', 'line', 8, 0, ['music', 'musicR']),
        ...ioDevice('TX', 'Broadcast Out', 'line', 0, 8),
        ...ioDevice('CRM', 'Monitoring', 'line', 0, 6),
      ];
    }
    if (variant === 'opera') {
      const orch = ['strings', 'strings2', 'strings', 'strings2', 'brass', 'brass2', 'woodwind', 'woodwind', 'timp', 'ohL', 'ohR', 'vocal', 'vocal2', 'vocal3', 'vocal', 'crowdL', 'crowdR'];
      return [
        ...ioDevice('SB1', 'Orchestergraben', 'mic', 32, 8, orch),
        ...ioDevice('SB2', 'Bühne', 'mic', 32, 8, ['vocal', 'vocal2', 'vocal3', 'vocal', 'vocal2', 'vocal3', 'ohL', 'ohR']),
        ...ioDevice('TX', 'Broadcast Out', 'line', 0, 8),
        ...ioDevice('REC', 'Recorder', 'line', 0, 32),
        ...ioDevice('CRM', 'Monitoring', 'line', 0, 6),
      ];
    }
    return [
      ...ioDevice('SB1', 'Stagebox 1', 'mic', 32, 16, band),
      ...ioDevice('SB2', 'Stagebox 2', 'mic', 16, 8, [...news.slice(0, 2), 'crowdL', 'crowdR']),
      ...ioDevice('PO', 'Playout', 'line', 8, 0, ['music', 'musicR', 'jingle', 'jingleR']),
      ...ioDevice('FX', 'FX Unit', 'line', 4, 4, ['fxL', 'fxR']),
      ...ioDevice('CDC', 'Codec', 'line', 2, 2, ['codec', 'codec2']),
      ...ioDevice('REC', 'Recorder', 'line', 0, 16),
      ...ioDevice('TX', 'Broadcast Out', 'line', 0, 8),
      ...ioDevice('CRM', 'Monitoring', 'line', 0, 6),
    ];
  }

  /** Alle Signale eines Systems (extern + DSP), gecacht über Version */
  const sigCache = new WeakMap();
  function signals(sys) {
    const m = sys.mixer;
    const key = JSON.stringify([sys.cfg, sys.io.length, sys.synced, Object.values(m.channels).map((c) => c.fmt + c.label).join('|'), sys._sigv || 0]);
    const c = sigCache.get(sys);
    if (c && c.key === key) return c;
    const src = [], dst = [];
    for (const s of sys.io) (s.dir === 'src' ? src : dst).push(s);
    const chs = Object.values(m.channels);
    for (const ch of chs) {
      const L = legs(ch.fmt), tl = TYPE_INFO[ch.type].long;
      if (ch.type === 'VCA') continue;
      for (const leg of L) {
        const ln = LEG_NAME[leg];
        const base = ch.label || `${tl} ${ch.num}`;
        if (ch.type === 'INP') {
          dst.push({ id: `dsp:${ch.id}:in:${leg}`, dir: 'dst', ch: ch.id, leg, fmt: leg, dspIn: true, label: `${base} ${ln}`, short: ch.label || `INP ${ch.num}`, desc: `Inputs / Input ${ch.num} ${ln}`, path: ['DSP Inputs', 'Inputs'] });
          src.push({ id: `dsp:${ch.id}:dout:${leg}`, dir: 'src', ch: ch.id, leg, fmt: leg, dsp: 'dout', label: `${base} Direct Out ${ln}`, short: ch.label || `INP ${ch.num}`, desc: `Direct Outs / Input ${ch.num} ${ln}`, path: ['DSP Outputs', 'Direct Outs'] });
        } else {
          src.push({ id: `dsp:${ch.id}:out:${leg}`, dir: 'src', ch: ch.id, leg, fmt: leg, dsp: 'out', label: `${base} ${ln}`, short: ch.label || `${ch.type} ${ch.num}`, desc: `${TYPE_INFO[ch.type].plural} / ${tl} ${ch.num} ${ln}`, path: ['DSP Outputs', TYPE_INFO[ch.type].plural] });
        }
      }
    }
    for (let k = 1; k <= 8; k++) dst.push({ id: `dsp:KEY${k}:in:M`, dir: 'dst', key: k, fmt: 'M', label: `ExtKey ${k} Mono`, short: `ExtKey ${k}`, desc: `External Keys / ExtKey ${k} Mono`, path: ['DSP Inputs', 'External Keys'] });
    for (const [mon, nm] of [['CRM1', 'CRM 1'], ['CRM2', 'CRM 2'], ['HP', 'Headphones']]) {
      for (const leg of ['L', 'R']) src.push({ id: `dsp:${mon}:out:${leg}`, dir: 'src', mon, leg, fmt: leg, label: `${nm} ${LEG_NAME[leg]}`, short: `${nm}`, desc: `Monitoring / ${nm} ${LEG_NAME[leg]}`, path: ['DSP Outputs', 'Monitoring'] });
    }
    src.push({ id: 'misc:sine1', dir: 'src', fmt: 'M', osc: 1, label: 'Sine 1', short: 'Sine 1', desc: 'Oscillator / Sine 1', path: ['Miscellaneous', 'Oscillator'] });
    src.push({ id: 'misc:sine2', dir: 'src', fmt: 'M', osc: 2, label: 'Sine 2', short: 'Sine 2', desc: 'Oscillator / Sine 2', path: ['Miscellaneous', 'Oscillator'] });
    src.push({ id: 'misc:pink', dir: 'src', fmt: 'M', osc: 3, label: 'Pink Noise', short: 'Pink', desc: 'Oscillator / Pink Noise', path: ['Miscellaneous', 'Oscillator'] });
    const byId = new Map();
    for (const s of src) byId.set(s.id, s);
    for (const s of dst) byId.set(s.id, s);
    const res = { key, src, dst, byId };
    sigCache.set(sys, res);
    return res;
  }
  function sigLabel(sys, sig) { const o = sys.mixer.sigLabels[sig.id]; return (o && o.label) || sig.label; }
  function sigShort(sys, sig) { const o = sys.mixer.sigLabels[sig.id]; return (o && o.short) || sig.short; }

  /* ---------------- Kanal-Helfer ---------------- */
  const chName = (ch) => (ch ? `${ch.type} ${ch.num}` : '');
  const chLabel = (ch) => (ch ? (ch.label || chName(ch)) : '');
  function chList(m, type) {
    const out = [];
    for (const t of type ? [type] : TYPES) {
      let n = 1;
      while (m.channels[t + n]) { out.push(m.channels[t + n]); n++; }
    }
    return out;
  }
  function inKey(ch, leg, slot) { return `dsp:${ch.id}:in:${leg}#${slot}`; }
  function chSourceId(m, ch, leg, slot) { return m.conn[inKey(ch, leg, slot || ch.input.abc)] || null; }
  function hasSlot(m, ch, slot) { return legs(ch.fmt).some((l) => !!m.conn[inKey(ch, l, slot)]); }
  /** erstes Mikrofon-/Quellsignal des Kanals (für Source-Gain) */
  function chMicSource(sys, ch) {
    if (ch.type !== 'INP') return null;
    const sid = chSourceId(sys.mixer, ch, legs(ch.fmt)[0]);
    if (!sid) return null;
    const sig = signals(sys).byId.get(sid);
    return sig && sig.mic ? sig : null;
  }
  function ioOf(m, sid) { if (!m.io[sid]) m.io[sid] = defIO(); return m.io[sid]; }

  /* ---------------- Kompakte Speicherung ---------------- */
  function compactChannels(chs) {
    const out = {};
    for (const id in chs) {
      const c = chs[id];
      const d = U.diff(c, defaultChannel(c.type, c.num));
      out[id] = d || 0;
    }
    return out;
  }
  function expandChannels(data) {
    const out = {};
    for (const id in data) {
      const t = id.replace(/\d+$/, ''), n = parseInt(id.slice(t.length), 10);
      const base = defaultChannel(t, n);
      out[id] = data[id] ? U.patch(base, data[id]) : base;
      // fehlende neue Felder auffüllen
      for (const k in base) if (out[id][k] === undefined) out[id][k] = U.clone(base[k]);
    }
    return out;
  }
  function packMixer(m) {
    const o = {};
    for (const k in m) if (k !== 'channels') o[k] = U.clone(m[k]);
    o.channels = compactChannels(m.channels);
    return o;
  }
  function unpackMixer(d, cfg, product) {
    const m = createMixer(cfg, product);
    for (const k in d) if (k !== 'channels') m[k] = U.clone(d[k]);
    m.channels = Object.assign(m.channels, expandChannels(d.channels || {}));
    // Kanäle außerhalb der Konfiguration entfernen
    for (const id in m.channels) {
      const c = m.channels[id];
      if (c.num > (cfg[c.type] || 0)) delete m.channels[id];
    }
    // Monitoring/Systemfelder ergänzen
    m.mon = Object.assign(defaultMonitoring(), m.mon || {});
    m.sys = Object.assign(defaultSysSettings(), m.sys || {});
    m.gIso = Object.assign(createMixer({}, product).gIso, m.gIso || {});
    if (!m.desk || !m.desk.banks || m.desk.banks[0].length !== stripCount(product)) m.desk = defaultDesk(cfg, product, m);
    return m;
  }
  function productionData(sys) { return { cfg: U.clone(sys.cfg), mixer: packMixer(sys.mixer) }; }
  function sizeOf(o) { try { return JSON.stringify(o).length * 6; } catch (e) { return 0; } }

  /* ---------------- Snapshots ---------------- */
  function snapshotData(m) {
    return {
      channels: compactChannels(m.channels), conn: U.clone(m.conn), sigLabels: U.clone(m.sigLabels),
      io: U.clone(m.io), desk: U.clone(m.desk),
    };
  }
  /** Snapshot laden – beachtet globale ISO, Kanal-ISO, Iso-Sets, Signal-Isolate.
   *  Gibt Liste der zu überblendenden Parameter zurück (für Crossfades). */
  function applySnapshot(sys, data, opt = {}) {
    const m = sys.mixer, g = m.gIso;
    const target = expandChannels(data.channels || {});
    const isoSet = opt.isoSet != null && opt.isoSet >= 0 ? m.isoSets[opt.isoSet] : null;
    const fades = [];
    const fadeSet = m.fadeSets[m.activeFade] || null;
    if (!g.dsp) {
      for (const id in m.channels) {
        const cur = m.channels[id];
        const tgt = target[id];
        if (!tgt || cur.snapIso) continue;
        const modIso = (isoSet && isoSet.iso[id]) || [];
        const keep = { label: cur.label, abc: cur.input.abc };
        const dur = (mk) => (opt.useFade ? (opt.fade > 0 ? opt.fade : (fadeSet && fadeSet.times[mk]) || 0) : 0);
        for (const k of MODULE_KEYS.concat(['fader', 'aux', 'grp', 'sum', 'vca', 'order', 'meterPick', 'fmt'])) {
          if (modIso.includes(k)) continue;
          if (k === 'fader' && dur('fader') > 0 && cur.fader.level !== tgt.fader.level) {
            fades.push({ ch: id, key: 'level', from: cur.fader.level, to: tgt.fader.level, t: dur('fader') });
            const lvl = cur.fader.level;
            cur.fader = U.clone(tgt.fader); cur.fader.level = lvl;
            continue;
          }
          if (k === 'pan' && dur('pan') > 0 && cur.pan.lr !== tgt.pan.lr) {
            fades.push({ ch: id, key: 'pan', from: cur.pan.lr, to: tgt.pan.lr, t: dur('pan') });
            const lr = cur.pan.lr; cur.pan = U.clone(tgt.pan); cur.pan.lr = lr; continue;
          }
          cur[k] = U.clone(tgt[k]);
        }
        if (g.label) cur.label = keep.label; else cur.label = tgt.label;
        if (g.abc) cur.input.abc = keep.abc; else cur.input.abc = tgt.input.abc;
      }
    } else if (!g.label) {
      for (const id in m.channels) if (target[id] && !m.channels[id].snapIso) m.channels[id].label = target[id].label;
    }
    if (!g.connection) {
      const nc = {};
      for (const k in m.conn) { const dst = k.split('#')[0]; if (m.sigIso[dst] || m.protect[dst] || m.sigIso[m.conn[k]]) nc[k] = m.conn[k]; }
      for (const k in data.conn || {}) { const dst = k.split('#')[0]; if (m.sigIso[dst] || m.protect[dst]) continue; nc[k] = data.conn[k]; }
      m.conn = nc;
    }
    if (!g.label) {
      const nl = {};
      for (const k in m.sigLabels) if (m.sigIso[k]) nl[k] = m.sigLabels[k];
      for (const k in data.sigLabels || {}) if (!m.sigIso[k]) nl[k] = data.sigLabels[k];
      m.sigLabels = nl;
    }
    if (!g.io) for (const k in data.io || {}) if (!m.sigIso[k]) m.io[k] = U.clone(data.io[k]);
    if (!g.desk && data.desk) { const lm = m.desk.labelMode; m.desk = U.clone(data.desk); m.desk.labelMode = lm; }
    // Trim-Sets (Snapshot-Offsets) anwenden
    for (const ts of m.trimSets) {
      if (!ts.active) continue;
      for (const id in ts.trims) {
        const ch = m.channels[id];
        if (!ch) continue;
        const f = fades.find((x) => x.ch === id && x.key === 'level');
        if (f) f.to = U.clamp(f.to + ts.trims[id], -128, 15);
        else ch.fader.level = U.clamp(ch.fader.level + ts.trims[id], -128, 15);
      }
    }
    return fades;
  }

  /* ---------------- DSP-Konfiguration ändern ---------------- */
  function applyCfg(sys, cfg) {
    const m = sys.mixer;
    for (const t of TYPES) {
      const n = cfg[t];
      for (let i = 1; i <= Math.max(n, sys.cfg[t] || 0); i++) {
        const id = t + i;
        if (i <= n && !m.channels[id]) m.channels[id] = defaultChannel(t, i);
        if (i > n && m.channels[id]) delete m.channels[id];
      }
    }
    sys.cfg = U.clone(cfg);
    // ungültige Referenzen entfernen
    for (const b of m.desk.banks) for (const s of b) for (let l = 0; l < 2; l++) if (s[l] && !m.channels[s[l]]) s[l] = null;
    for (const ch of Object.values(m.channels)) {
      ch.grp = ch.grp.filter((n) => n <= cfg.GRP); ch.sum = ch.sum.filter((n) => n <= cfg.SUM); ch.vca = ch.vca.filter((n) => n <= cfg.VCA);
      for (const a in ch.aux) if (+a > cfg.AUX) delete ch.aux[a];
    }
    for (const k in m.conn) {
      const mm = /^dsp:([A-Z]+)(\d+):/.exec(k) || /^dsp:([A-Z]+)(\d+):/.exec(m.conn[k]);
      if (mm && TYPES.includes(mm[1]) && !m.channels[mm[1] + mm[2]]) delete m.conn[k];
    }
    sys._sigv = (sys._sigv || 0) + 1;
  }

  /* =================== Demo-Inhalte =================== */
  function S(code, n) { return `ext:${code}:in:${n}`; }
  /** Teil-Einstellungen auf Module anwenden; Bänder werden mit Standardwerten ergänzt */
  function applyMods(ch, mods) {
    for (const k in mods) {
      const base = U.clone(ch[k]);
      const bands = mods[k].b;
      const rest = Object.assign({}, mods[k]); delete rest.b;
      ch[k] = U.patch(base, rest);
      if (bands) ch[k].b = base.b.map((db, i) => Object.assign({}, db, bands[i] || {}));
    }
  }
  /** Produktion aus Spezifikation bauen */
  function buildMixer(sys, spec) {
    const m = createMixer(sys.cfg, sys.product);
    const setLbl = (sid, l, s) => { m.sigLabels[sid] = { label: l, short: s || l.slice(0, 8) }; };
    (spec.inputs || []).forEach((s, i) => {
      const ch = m.channels['INP' + (i + 1)];
      if (!ch || !s) return;
      ch.label = s.l; ch.fmt = s.f || 'mono';
      const L = legs(ch.fmt);
      (s.src || []).forEach((sid, li) => {
        if (!sid || !L[li]) return;
        m.conn[inKey(ch, L[li], 'A')] = sid;
        if (s.g != null && sid.startsWith('ext:')) m.io[sid] = Object.assign(defIO(), { gain: s.g, p48: !!s.p48, lowcut: s.lc || 'Off' });
        const base = s.l.replace(/\s*LR$/, '');
        setLbl(sid, L.length > 1 ? `${base} ${LEG_NAME[L[li]]}` : s.l, L.length > 1 ? `${base.slice(0, 6)} ${L[li]}` : s.l.slice(0, 8));
      });
      if (s.b) (s.b || []).forEach((sid, li) => { if (sid && L[li]) m.conn[inKey(ch, L[li], 'B')] = sid; });
      ch.fader.level = s.fd != null ? s.fd : -128;
      ch.fader.mute = !!s.mute;
      ch.grp = s.grp || []; ch.sum = s.sum || []; ch.vca = s.vca || [];
      if (s.pan != null) ch.pan.lr = s.pan;
      if (s.aux) for (const [n, lvl, pre] of s.aux) ch.aux[n] = { on: true, level: lvl, pre: !!pre };
      if (s.mod) applyMods(ch, s.mod);
      if (s.inmix) ch.input.inmix = s.inmix;
    });
    for (const t of ['GRP', 'AUX', 'SUM', 'VCA']) {
      (spec[t] || []).forEach((s, i) => {
        const ch = m.channels[t + (i + 1)];
        if (!ch || !s) return;
        ch.label = s.l; if (s.f) ch.fmt = s.f;
        if (s.fd != null) ch.fader.level = s.fd;
        if (s.sum) ch.sum = s.sum;
        if (s.mod) applyMods(ch, s.mod);
      });
    }
    for (const [dst, src] of spec.outs || []) m.conn[dst] = src;
    if (spec.mon) Object.assign(m.mon.crm1, spec.mon);
    if (spec.muteGroups) spec.muteGroups.forEach((g, i) => Object.assign(m.muteGroups[i], g));
    if (spec.automix) spec.automix.forEach((g, i) => Object.assign(m.automix[i], g));
    m.sys.loudCh = spec.loudCh || 'SUM1';
    return m;
  }
  function makeSnap(name, sysm, mutate, memo1) {
    const clone = { channels: U.clone(sysm.channels), conn: sysm.conn, sigLabels: sysm.sigLabels, io: sysm.io, desk: sysm.desk };
    if (mutate) mutate(clone.channels);
    return { name, type: 'Full', date: U.stamp(new Date(Date.now() - 86400000 * 2)), prot: false, memo1: memo1 || '', memo2: '', isoset: '', data: snapshotData(clone) };
  }
  const adj = (chs, ids, f) => { for (const id of ids) if (chs[id]) f(chs[id]); };

  /* --- Studio 1: Konzert --- */
  function specConcert() {
    const D = [1], B = [2], V = [3], SP = [4];
    const eqKick = { on: true, b: [{ type: 'Shelf', freq: 70, gain: 3 }, { type: 'Bell', freq: 380, gain: -6, q: 2 }, { type: 'Bell', freq: 2500, gain: 0 }, { type: 'Shelf', freq: 5000, gain: 2.5 }] };
    const compVox = { on: true, thr: -24, ratio: 3, att: 3, rel: 180, makeup: 3 };
    return {
      inputs: [
        { l: 'Kick', src: [S('SB1', 1)], g: 28, fd: -3, grp: D, vca: [1], mod: { eq: eqKick, gate: { on: true, thr: -40 }, filters: { on: true, b: [{ type: 'Filter', freq: 30 }, { type: 'Filter', freq: 19998 }] } }, aux: [[4, -6, 1]] },
        { l: 'Snare', src: [S('SB1', 2)], g: 30, fd: -5, grp: D, vca: [1], mod: { comp: { on: true, thr: -18, ratio: 3 }, eq: { on: true, b: [{}, { freq: 900, gain: -2 }, { freq: 5000, gain: 2.5 }, {}] } }, aux: [[4, -6, 1], [5, -14]] },
        { l: 'Hi-Hat', src: [S('SB1', 3)], g: 26, fd: -9, grp: D, vca: [1], pan: 30, mod: { filters: { on: true, b: [{ type: 'Filter', freq: 220 }, { type: 'Filter', freq: 19998 }] } }, aux: [[4, -10, 1]] },
        { l: 'Tom 1', src: [S('SB1', 4)], g: 30, fd: -7, grp: D, vca: [1], pan: 20, mod: { gate: { on: true, thr: -36 } } },
        { l: 'Tom 2', src: [S('SB1', 5)], g: 30, fd: -7, grp: D, vca: [1], pan: -25, mod: { gate: { on: true, thr: -36 } } },
        { l: 'OH LR', f: 'stereo', src: [S('SB1', 6), S('SB1', 7)], g: 34, p48: true, fd: -8, grp: D, vca: [1], mod: { filters: { on: true, b: [{ type: 'Filter', freq: 180 }, { type: 'Filter', freq: 19998 }] } } },
        { l: 'Bass DI', src: [S('SB1', 8)], g: 4, fd: -4, grp: B, vca: [2], mod: { comp: { on: true, thr: -16, ratio: 4, att: 10 } }, aux: [[1, -10, 1], [4, -4, 1]] },
        { l: 'E-Git', src: [S('SB1', 9)], g: 24, fd: -6, grp: B, vca: [3], pan: -40, mod: { eq: { on: true, b: [{ type: 'Filter', freq: 90 }, { freq: 250, gain: -3 }, { freq: 2800, gain: 2 }, {}] } }, aux: [[1, -12, 1], [2, -6, 1]] },
        { l: 'A-Git', src: [S('SB1', 10)], g: 32, p48: true, fd: -8, grp: B, vca: [3], pan: 40, aux: [[2, -8, 1]] },
        { l: 'Keys LR', f: 'stereo', src: [S('SB1', 11), S('SB1', 12)], g: 6, fd: -6, grp: B, vca: [4], aux: [[1, -8, 1], [3, -6, 1]] },
        { l: 'Sax', src: [S('SB1', 13)], g: 30, fd: -6, grp: B, vca: [5], pan: -15, aux: [[5, -12]] },
        { l: 'Trompete', src: [S('SB1', 14)], g: 30, fd: -6, grp: B, vca: [5], pan: 15 },
        { l: 'Vox Lead', src: [S('SB1', 15)], g: 36, p48: false, fd: -2, grp: V, vca: [6], mod: { comp: compVox, deess: { on: true, thr: -26 }, filters: { on: true, b: [{ type: 'Filter', freq: 100 }, { type: 'Filter', freq: 19998 }] } }, aux: [[1, 0, 1], [2, -6, 1], [3, -4, 1], [5, -8]] },
        { l: 'Vox BG 1', src: [S('SB1', 16)], g: 36, fd: -8, grp: V, vca: [6], pan: -30, mod: { comp: { on: true, thr: -22, ratio: 2.5 } }, aux: [[2, -6, 1], [5, -10]] },
        { l: 'Vox BG 2', src: [S('SB1', 17)], g: 36, fd: -8, grp: V, vca: [6], pan: 30, mod: { comp: { on: true, thr: -22, ratio: 2.5 } }, aux: [[3, -6, 1], [5, -10]] },
        { l: 'Mod 1', src: [S('SB2', 1)], g: 40, p48: true, fd: -4, mute: true, grp: SP, vca: [7], mod: { comp: { on: true, thr: -26, ratio: 3 }, filters: { on: true, b: [{ type: 'Filter', freq: 90 }, { type: 'Filter', freq: 19998 }] } } },
        { l: 'Mod 2', src: [S('SB2', 2)], g: 40, p48: true, fd: -4, mute: true, grp: SP, vca: [7], mod: { comp: { on: true, thr: -26, ratio: 3 } } },
        { l: 'Publikum', f: 'stereo', src: [S('SB2', 3), S('SB2', 4)], g: 38, p48: true, fd: -12, sum: [1, 2, 3], vca: [8] },
        { l: 'Zuspieler', f: 'stereo', src: [S('PO', 1), S('PO', 2)], fd: -128, sum: [1, 2, 3], vca: [8] },
        { l: 'Hall Rt', f: 'stereo', src: [S('FX', 1), S('FX', 2)], fd: -6, sum: [1, 2, 3] },
        { l: 'Codec 1', src: [S('CDC', 1)], fd: -128, grp: SP },
        { l: 'Codec 2', src: [S('CDC', 2)], fd: -128, grp: SP },
      ],
      GRP: [{ l: 'Drums', fd: -2, sum: [1, 2, 3] }, { l: 'Band', fd: -1, sum: [1, 2, 3] }, { l: 'Vocals', fd: 0, sum: [1, 2, 3], mod: { comp: { on: true, thr: -14, ratio: 2 } } }, { l: 'Sprache', fd: 0, sum: [1, 2, 3, 4] }],
      AUX: [{ l: 'Mon 1' }, { l: 'Mon 2' }, { l: 'Mon 3' }, { l: 'IEM Drum' }, { l: 'Hall' }],
      SUM: [{ l: 'PGM ST', mod: { lim: { on: true, thr: -1 } } }, { l: 'PGM 5.1', f: '5.1' }, { l: 'Rec ST' }, { l: 'N-1 Codec', f: 'mono' }],
      VCA: [{ l: 'Drums' }, { l: 'Bass' }, { l: 'Gitarren' }, { l: 'Keys' }, { l: 'Bläser' }, { l: 'Vocals' }, { l: 'Sprache' }, { l: 'Atmo' }],
      outs: [
        ['ext:SB1:out:1', 'dsp:AUX1:out:M'], ['ext:SB1:out:2', 'dsp:AUX2:out:M'], ['ext:SB1:out:3', 'dsp:AUX3:out:M'], ['ext:SB1:out:4', 'dsp:AUX4:out:M'],
        ['ext:FX:out:1', 'dsp:AUX5:out:M'], ['ext:TX:out:1', 'dsp:SUM1:out:L'], ['ext:TX:out:2', 'dsp:SUM1:out:R'],
        ['ext:TX:out:3', 'dsp:SUM2:out:L'], ['ext:TX:out:4', 'dsp:SUM2:out:R'], ['ext:TX:out:5', 'dsp:SUM2:out:C'], ['ext:TX:out:6', 'dsp:SUM2:out:LFE'], ['ext:TX:out:7', 'dsp:SUM2:out:Ls'], ['ext:TX:out:8', 'dsp:SUM2:out:Rs'],
        ['ext:REC:out:1', 'dsp:SUM3:out:L'], ['ext:REC:out:2', 'dsp:SUM3:out:R'], ['ext:CDC:out:1', 'dsp:SUM4:out:M'],
        ['ext:CRM:out:1', 'dsp:CRM1:out:L'], ['ext:CRM:out:2', 'dsp:CRM1:out:R'],
      ],
      muteGroups: [{ name: 'Band', members: ['INP1', 'INP2', 'INP3', 'INP4', 'INP5', 'INP6', 'INP7', 'INP8', 'INP9', 'INP10', 'INP11', 'INP12'] }, { name: 'Moderation', members: ['INP16', 'INP17'] }],
    };
  }
  function specNews() {
    return {
      inputs: [
        { l: 'Sprecher 1', src: [S('SB1', 1)], g: 42, p48: true, fd: -2, grp: [1], vca: [1], mod: { comp: { on: true, thr: -26, ratio: 3 }, filters: { on: true, b: [{ type: 'Filter', freq: 90 }, { type: 'Filter', freq: 19998 }] } } },
        { l: 'Sprecher 2', src: [S('SB1', 2)], g: 42, p48: true, fd: -2, grp: [1], vca: [1], mod: { comp: { on: true, thr: -26, ratio: 3 } } },
        { l: 'Gast 1', src: [S('SB1', 3)], g: 44, p48: true, fd: -128, grp: [1], vca: [1] },
        { l: 'Gast 2', src: [S('SB1', 4)], g: 44, p48: true, fd: -128, grp: [1], vca: [1] },
        { l: 'Studio Atmo', f: 'stereo', src: [S('SB1', 5), S('SB1', 6)], g: 36, fd: -20, sum: [1] },
        { l: 'Zuspieler', f: 'stereo', src: [S('PO', 1), S('PO', 2)], fd: -6, sum: [1], vca: [2] },
        { l: 'Jingle', f: 'stereo', src: [S('PO', 3), S('PO', 4)], fd: -6, sum: [1], vca: [2] },
        { l: 'Reporter', src: [S('CDC', 1)], fd: -4, grp: [1], vca: [3] },
        { l: 'Korresp.', src: [S('CDC', 2)], fd: -128, grp: [1], vca: [3] },
      ],
      GRP: [{ l: 'Sprache', sum: [1, 2] }],
      AUX: [{ l: 'N-1 Rep' }, { l: 'N-1 Korr' }],
      SUM: [{ l: 'PGM ST', mod: { lim: { on: true, thr: -1 } } }, { l: 'Rec' }],
      VCA: [{ l: 'Sprache' }, { l: 'Zuspiel' }, { l: 'Leitungen' }],
      outs: [['ext:TX:out:1', 'dsp:SUM1:out:L'], ['ext:TX:out:2', 'dsp:SUM1:out:R'], ['ext:CDC:out:1', 'dsp:AUX1:out:M'], ['ext:CDC:out:2', 'dsp:AUX2:out:M'], ['ext:CRM:out:1', 'dsp:CRM1:out:L'], ['ext:CRM:out:2', 'dsp:CRM1:out:R']],
      automix: [{ name: 'Sprache', on: true, members: { INP1: 0, INP2: 0, INP3: 0, INP4: 0 } }],
    };
  }
  function specSport() {
    return {
      inputs: [
        { l: 'Atmo Haupt', f: 'stereo', src: [S('SB1', 1), S('SB1', 2)], g: 30, p48: true, fd: -6, grp: [1], vca: [1] },
        { l: 'Fans Nord', src: [S('SB1', 3)], g: 34, p48: true, fd: -10, grp: [1], vca: [1], pan: -40 },
        { l: 'Fans Süd', src: [S('SB1', 4)], g: 34, p48: true, fd: -10, grp: [1], vca: [1], pan: 40 },
        { l: 'Ball 1', src: [S('SB1', 5)], g: 40, p48: true, fd: -8, grp: [2], vca: [2], mod: { gate: { on: true, thr: -42 } } },
        { l: 'Ball 2', src: [S('SB1', 6)], g: 40, p48: true, fd: -8, grp: [2], vca: [2], mod: { gate: { on: true, thr: -42 } } },
        { l: 'Ball 3', src: [S('SB1', 7)], g: 40, p48: true, fd: -8, grp: [2], vca: [2] },
        { l: 'Ball 4', src: [S('SB1', 8)], g: 40, p48: true, fd: -8, grp: [2], vca: [2] },
        { l: 'Kommentar', src: [S('SB1', 9)], g: 38, p48: true, fd: 0, grp: [3], vca: [3], mod: { comp: { on: true, thr: -22, ratio: 4 } } },
        { l: 'Co-Kom.', src: [S('SB1', 10)], g: 38, p48: true, fd: -128, grp: [3], vca: [3] },
        { l: 'EVS LR', f: 'stereo', src: [S('PO', 1), S('PO', 2)], fd: -128, sum: [1] },
      ],
      GRP: [{ l: 'Atmo', sum: [1] }, { l: 'Effekte', sum: [1] }, { l: 'Kommentar', sum: [1] }],
      AUX: [{ l: 'N-1 Kom' }],
      SUM: [{ l: 'PGM ST', mod: { lim: { on: true, thr: -1 } } }, { l: 'Int. Ton' }],
      VCA: [{ l: 'Atmo' }, { l: 'Effekte' }, { l: 'Kommentar' }],
      outs: [['ext:TX:out:1', 'dsp:SUM1:out:L'], ['ext:TX:out:2', 'dsp:SUM1:out:R'], ['ext:CRM:out:1', 'dsp:CRM1:out:L'], ['ext:CRM:out:2', 'dsp:CRM1:out:R']],
    };
  }
  function specOpera() {
    const st = (l, a, b, g, fd, pan) => ({ l, src: [S('SB1', a)], g, p48: true, fd, grp: [1], vca: [1], pan });
    return {
      inputs: [
        st('Violine 1', 1, 0, 34, -6, -50), st('Violine 2', 2, 0, 34, -6, -25), st('Viola', 3, 0, 34, -7, 20), st('Cello', 4, 0, 32, -6, 45),
        { l: 'Hörner', src: [S('SB1', 5)], g: 26, p48: true, fd: -8, grp: [1], vca: [2], pan: -20 },
        { l: 'Posaunen', src: [S('SB1', 6)], g: 26, p48: true, fd: -8, grp: [1], vca: [2], pan: 20 },
        { l: 'Holz 1', src: [S('SB1', 7)], g: 32, p48: true, fd: -8, grp: [1], vca: [2] },
        { l: 'Holz 2', src: [S('SB1', 8)], g: 32, p48: true, fd: -8, grp: [1], vca: [2] },
        { l: 'Pauken', src: [S('SB1', 9)], g: 22, p48: true, fd: -10, grp: [1], vca: [2] },
        { l: 'Decca LR', f: 'stereo', src: [S('SB1', 10), S('SB1', 11)], g: 36, p48: true, fd: -3, grp: [1] },
        { l: 'Sopran', src: [S('SB2', 1)], g: 30, fd: -4, grp: [2], vca: [3], mod: { comp: { on: true, thr: -20, ratio: 2 } } },
        { l: 'Tenor', src: [S('SB2', 2)], g: 30, fd: -4, grp: [2], vca: [3] },
        { l: 'Bariton', src: [S('SB2', 3)], g: 30, fd: -4, grp: [2], vca: [3] },
        { l: 'Bühne LR', f: 'stereo', src: [S('SB2', 7), S('SB2', 8)], g: 36, fd: -10, grp: [2] },
        { l: 'Publikum', f: 'stereo', src: [S('SB1', 16), S('SB1', 17)], g: 38, fd: -14, sum: [1, 2] },
      ],
      GRP: [{ l: 'Orchester', sum: [1, 2] }, { l: 'Solisten', sum: [1, 2] }],
      AUX: [{ l: 'Souffleur' }],
      SUM: [{ l: 'PGM ST' }, { l: 'PGM 5.1', f: '5.1' }],
      VCA: [{ l: 'Streicher' }, { l: 'Bläser' }, { l: 'Solisten' }],
      outs: [['ext:TX:out:1', 'dsp:SUM1:out:L'], ['ext:TX:out:2', 'dsp:SUM1:out:R'], ['ext:CRM:out:1', 'dsp:CRM1:out:L'], ['ext:CRM:out:2', 'dsp:CRM1:out:R']],
    };
  }
  function specDefault(sys) {
    // 1:1-Patch Stagebox 1 → Inputs, ohne Labels
    const ins = [];
    const mics = sys.io.filter((s) => s.dir === 'src' && s.mic);
    for (let i = 0; i < Math.min(mics.length, sys.cfg.INP); i++) ins.push({ l: '', src: [mics[i].id], g: 20, fd: -128, sum: [1] });
    return { inputs: ins, SUM: [{ l: '' }], outs: [['ext:CRM:out:1', 'dsp:CRM1:out:L'], ['ext:CRM:out:2', 'dsp:CRM1:out:R']] };
  }

  function addProduction(sys, name, mixer, date, opts = {}) {
    const p = { name, date: date || U.stamp(), prot: !!opts.prot, data: { cfg: U.clone(sys.cfg), mixer: packMixer(mixer) } };
    p.size = sizeOf(p.data);
    (opts.fallback ? sys.fallback : sys.prods).push(p);
    return p;
  }
  function loadProductionInto(sys, prod) {
    const d = prod.data;
    if (d.cfg) sys.cfg = Object.assign({}, sys.cfg, d.cfg);
    sys.mixer = unpackMixer(d.mixer, sys.cfg, sys.product);
    sys.activeProd = prod.name; sys.lastSnap = '';
    sys._sigv = (sys._sigv || 0) + 1;
    // "best effort": Verbindungen zu unbekannten Signalen verwerfen
    const known = signals(sys).byId;
    let dropped = 0;
    for (const k in sys.mixer.conn) {
      const dst = k.split('#')[0];
      if (!known.has(dst) || !known.has(sys.mixer.conn[k])) { delete sys.mixer.conn[k]; dropped++; }
    }
    return dropped;
  }
  function demoSnapshots(sys, m, kind) {
    if (kind === 'concert') {
      const show = { name: 'Show', snaps: [] }, probe = { name: 'Probe', snaps: [] };
      show.snaps.push(makeSnap('Soundcheck', m, null, 'Grundmix Band'));
      show.snaps.push(makeSnap('Moderation', m, (c) => { adj(c, ['INP16', 'INP17'], (x) => { x.fader.mute = false; x.fader.level = 0; }); adj(c, ['GRP1', 'GRP2', 'GRP3'], (x) => { x.fader.level = -18; }); }, 'Mods offen, Band leise'));
      show.snaps.push(makeSnap('Song 1', m, (c) => { adj(c, ['INP13'], (x) => { x.fader.level = 0; }); adj(c, ['INP8'], (x) => { x.fader.level = -4; }); }, 'Gitarre vorn'));
      show.snaps.push(makeSnap('Song 2 Ballade', m, (c) => { adj(c, ['INP1', 'INP2', 'INP3', 'INP4', 'INP5'], (x) => { x.fader.level -= 6; }); adj(c, ['INP10'], (x) => { x.fader.level = -2; }); adj(c, ['INP9'], (x) => { x.fader.level = -3; }); }, 'Keys + A-Git'));
      show.snaps.push(makeSnap('Applaus', m, (c) => { adj(c, ['INP18'], (x) => { x.fader.level = -2; }); adj(c, ['INP16', 'INP17'], (x) => { x.fader.mute = false; x.fader.level = -6; }); }, 'Publikum hoch'));
      probe.snaps.push(makeSnap('snapshot0000', m));
      m.snapFolders = [show, probe];
      m.cuelists = [{ name: 'Show', cues: [{ folder: 'Show', snap: 'Soundcheck', fade: 0 }, { folder: 'Show', snap: 'Moderation', fade: 2 }, { folder: 'Show', snap: 'Song 1', fade: 3 }, { folder: 'Show', snap: 'Applaus', fade: 2 }, { folder: 'Show', snap: 'Song 2 Ballade', fade: 4 }, { folder: 'Show', snap: 'Moderation', fade: 2 }] }];
      m.isoSets = [{ name: 'Moderation fix', iso: { INP16: ['fader'], INP17: ['fader'] } }];
    } else {
      m.snapFolders = [{ name: 'Default', snaps: [makeSnap('Grundeinstellung', m)] }];
    }
  }

  /* --- Remote-Systeme (simulierte Konsolen im Netzwerk) --- */
  const REMOTE_DEFS = [
    { id: 'studio1', name: 'Studio 1 mc2 56', product: '56mk3', ip1: '192.168.102.56', ip2: '192.168.102.57', io: 'band' },
    { id: 'studio2', name: 'Studio 2 mc2 56', product: '56mk3', ip1: '192.168.102.58', ip2: '192.168.102.59', io: 'news' },
    { id: 'ob1', name: 'Ü-Wagen 1 mc2 36', product: '36mk2-32', ip1: '192.168.102.36', ip2: '192.168.102.37', io: 'ob' },
    { id: 'studio3', name: 'Studio 3 mc2 96', product: '96', ip1: '192.168.102.96', ip2: '192.168.102.97', io: 'opera' },
  ];
  function buildRemote(def) {
    const sys = makeSystem({ id: def.id, name: def.name, kind: 'remote', product: def.product, ip1: def.ip1, ip2: def.ip2, io: studioIO(def.io) });
    const old = U.stamp(new Date(Date.now() - 86400000 * 9));
    if (def.io === 'band') {
      const live = buildMixer(sys, specConcert()); demoSnapshots(sys, live, 'concert');
      addProduction(sys, 'Konzert Live', live, U.stamp(new Date(Date.now() - 3600000 * 5)));
      const news = buildMixer(sys, specNews()); demoSnapshots(sys, news);
      addProduction(sys, 'News', news, old);
      const def0 = buildMixer(sys, specDefault(sys)); demoSnapshots(sys, def0);
      addProduction(sys, 'Studio 1 Default', def0, old, { prot: true });
      sys.mixer = unpackMixer(sys.prods[0].data.mixer, sys.cfg, sys.product);
      sys.activeProd = 'Konzert Live'; sys.lastSnap = 'Soundcheck';
    } else if (def.io === 'news') {
      const news = buildMixer(sys, specNews()); demoSnapshots(sys, news);
      addProduction(sys, 'Nachrichten 19 Uhr', news, U.stamp(new Date(Date.now() - 3600000 * 30)));
      const def0 = buildMixer(sys, specDefault(sys)); demoSnapshots(sys, def0);
      addProduction(sys, 'Studio 2 Default', def0, old, { prot: true });
      sys.mixer = unpackMixer(sys.prods[0].data.mixer, sys.cfg, sys.product);
      sys.activeProd = 'Nachrichten 19 Uhr'; sys.lastSnap = 'Grundeinstellung';
    } else if (def.io === 'ob') {
      const sp = buildMixer(sys, specSport()); demoSnapshots(sys, sp);
      addProduction(sys, 'Fußball Live', sp, U.stamp(new Date(Date.now() - 3600000 * 50)));
      sys.mixer = unpackMixer(sys.prods[0].data.mixer, sys.cfg, sys.product);
      sys.activeProd = 'Fußball Live'; sys.lastSnap = 'Grundeinstellung';
    } else {
      const op = buildMixer(sys, specOpera()); demoSnapshots(sys, op);
      addProduction(sys, 'Oper Premiere', op, U.stamp(new Date(Date.now() - 3600000 * 70)));
      sys.mixer = unpackMixer(sys.prods[0].data.mixer, sys.cfg, sys.product);
      sys.activeProd = 'Oper Premiere'; sys.lastSnap = 'Grundeinstellung';
    }
    for (const n of ['Basic Setup', 'Notbetrieb', 'Sport Standard']) addProduction(sys, n, buildMixer(sys, specDefault(sys)), old, { fallback: true });
    sys.presets = demoPresets();
    return sys;
  }
  function demoPresets() {
    const t = U.stamp(new Date(Date.now() - 86400000 * 20));
    const vox = defaultChannel('INP', 1);
    vox.comp = Object.assign(vox.comp, { on: true, thr: -24, ratio: 3, makeup: 3 });
    vox.filters.on = true; vox.filters.b[0].freq = 100;
    vox.eq = { on: true, b: [band('Shelf', 120, { gain: -2 }), band('Bell', 300, { gain: -2, q: 1.5 }), band('Bell', 3500, { gain: 2 }), band('Shelf', 10000, { gain: 2 })] };
    return [
      { name: 'Sprache Standard', type: 'channel', date: t, data: U.diff(vox, defaultChannel('INP', 1)) },
      { name: 'Kick Punch', type: 'eq', date: t, data: { on: true, b: [band('Shelf', 70, { gain: 3 }), band('Bell', 380, { gain: -6, q: 2 }), band('Bell', 2500), band('Shelf', 5000, { gain: 2.5 })] } },
      { name: 'Vocal 3zu1', type: 'comp', date: t, data: { on: true, thr: -24, ratio: 3, att: 3, rel: 180, makeup: 3, mix: 100, look: 0, knee: 'Soft', key: false, scf: false } },
      { name: 'Limiter -1dB', type: 'lim', date: t, data: { on: true, thr: -1, att: 1, hold: 10, rel: 200, look: 5, knee: 'Hard' } },
    ];
  }
  function buildLocal(product) {
    const sys = makeSystem({ id: 'local:' + product, name: 'Local Control System', kind: 'local', product, ip1: 'localhost', io: [] });
    const m = createMixer(sys.cfg, product);
    m.snapFolders = [{ name: 'Default', snaps: [] }];
    addProduction(sys, 'Local Default', m, U.stamp(new Date(Date.now() - 86400000 * 30)));
    addProduction(sys, 'Basic Setup', createMixer(sys.cfg, product), U.stamp(new Date(Date.now() - 86400000 * 30)), { fallback: true });
    sys.mixer = createMixer(sys.cfg, product);
    sys.activeProd = 'Local Default';
    return sys;
  }

  /* ---------------- Persistenz einzelner Systeme ---------------- */
  function packSystem(sys) {
    const o = {};
    for (const k in sys) if (k !== 'mixer' && !k.startsWith('_')) o[k] = U.clone(sys[k]);
    o.mixer = packMixer(sys.mixer);
    return o;
  }
  function unpackSystem(o) {
    const sys = Object.assign({}, o);
    sys.mixer = unpackMixer(o.mixer, o.cfg, o.product);
    return sys;
  }

  return {
    PRODUCTS, DEFAULT_CFG, CFG_MAX, SW_VERSION, TYPES, TYPE_INFO, LEGS, LEG_NAME, LEG_TAG, MODULE_KEYS, MODULE_NAMES, PRESET_TYPES, ORDER_DEFAULT, REMOTE_DEFS,
    legs, band, defEq, defFilt, defIO, defaultChannel, defaultMonitoring, defaultSysSettings, createMixer, defaultDesk, stripCount,
    makeSystem, signals, sigLabel, sigShort, chName, chLabel, chList, inKey, chSourceId, hasSlot, chMicSource, ioOf,
    compactChannels, expandChannels, packMixer, unpackMixer, productionData, sizeOf, snapshotData, applySnapshot, applyCfg,
    addProduction, loadProductionInto, buildRemote, buildLocal, packSystem, unpackSystem, studioIO,
  };
})();
