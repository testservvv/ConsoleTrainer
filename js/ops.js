'use strict';
/* =====================================================================
   Kanal-Operationen, die von mehreren Seiten genutzt werden:
   Link/Couple-Weitergabe, Bus-Zuweisung, Presets, Copy/Reset.
   ===================================================================== */
const Ops = (() => {
  const M = () => App.sys.mixer;
  /** nach Änderung eines Moduls: an Link-Gruppen weitergeben */
  function touch(ch, key) {
    const m = M();
    for (const ln of m.links) {
      if (!ln.members.includes(ch.id) || !(ln.mods.includes(key) || ln.mods.includes('all'))) continue;
      for (const id of ln.members) {
        const o = m.channels[id];
        if (!o || id === ch.id) continue;
        if (key === 'fader') continue;
        o[key] = U.clone(ch[key]);
      }
    }
  }
  /** Faderpegel setzen (inkl. Couple-Gruppen, relativ) */
  function setLevel(ch, v) {
    v = U.clamp(v, -128, 15);
    const d = v - ch.fader.level;
    ch.fader.level = v;
    for (const cp of M().couples) {
      if (!cp.includes(ch.id)) continue;
      for (const id of cp) {
        const o = M().channels[id];
        if (!o || id === ch.id) continue;
        o.fader.level = v <= -127.9 ? -128 : (o.fader.level <= -127.9 ? v : U.clamp(o.fader.level + d, -128, 15));
      }
    }
  }
  function setMute(ch, v) {
    ch.fader.mute = v;
    for (const cp of M().couples) if (cp.includes(ch.id)) for (const id of cp) { const o = M().channels[id]; if (o) o.fader.mute = v; }
  }
  function setSolo(ch, kind, v) {
    if (v && M().mon.pafl === 'Exclusive') for (const c of Object.values(M().channels)) { c.fader.pfl = false; c.fader.afl = false; }
    ch.fader[kind] = v;
  }
  /* ---------------- Bus-Zuweisung ---------------- */
  function canAssign(src, busType) {
    if (!src || src.type === 'VCA') return false;
    if (busType === 'GRP') return src.type === 'INP';
    if (busType === 'SUM') return src.type === 'INP' || src.type === 'GRP';
    if (busType === 'AUX') return src.type === 'INP' || src.type === 'GRP';
    if (busType === 'VCA') return src.type !== 'VCA';
    return false;
  }
  function isAssigned(src, bus) {
    if (!src || !bus) return false;
    if (bus.type === 'GRP') return src.grp.includes(bus.num);
    if (bus.type === 'SUM') return src.sum.includes(bus.num);
    if (bus.type === 'AUX') return !!(src.aux[bus.num] && src.aux[bus.num].on);
    if (bus.type === 'VCA') return src.vca.includes(bus.num);
    return false;
  }
  function toggleAssign(src, bus, val) {
    if (!canAssign(src, bus.type)) return;
    const on = val != null ? val : !isAssigned(src, bus);
    const arrKey = { GRP: 'grp', SUM: 'sum', VCA: 'vca' }[bus.type];
    if (arrKey) {
      const a = src[arrKey].filter((n) => n !== bus.num);
      if (on) a.push(bus.num);
      src[arrKey] = a.sort((x, y) => x - y);
    } else if (bus.type === 'AUX') {
      const s = src.aux[bus.num] || { on: false, level: 0, pre: false };
      s.on = on;
      src.aux[bus.num] = s;
    }
  }
  /* ---------------- Presets ---------------- */
  const PRESET_SKIP = ['id', 'type', 'num', 'label', 'fmt', 'aux', 'grp', 'sum', 'vca', 'snapIso', 'fader'];
  function savePreset(type, ch, name) {
    const sys = App.sys;
    let data;
    if (type === 'channel') {
      const base = Model.defaultChannel(ch.type, ch.num);
      const o = {};
      for (const k of Model.MODULE_KEYS.concat(['order', 'meterPick'])) o[k] = U.clone(ch[k]);
      data = U.diff(o, (() => { const b = {}; for (const k in o) b[k] = base[k]; return b; })()) || {};
    } else data = U.clone(ch[type]);
    const ex = sys.presets.findIndex((p) => p.type === type && p.name === name);
    const p = { name, type, date: U.stamp(), data };
    if (ex >= 0) sys.presets[ex] = p; else sys.presets.push(p);
    UI.msg(`${Model.PRESET_TYPES[type].name} "${name}" saved.`);
  }
  function loadPreset(p, ch) {
    if (p.type === 'channel') {
      const base = Model.defaultChannel(ch.type, ch.num);
      for (const k of Model.MODULE_KEYS.concat(['order', 'meterPick'])) {
        if (k === 'input') { const keepAbc = ch.input.abc; ch.input = U.patch(base.input, (p.data || {}).input); ch.input.abc = keepAbc; continue; }
        ch[k] = U.patch(base[k], (p.data || {})[k]);
        touch(ch, k);
      }
    } else { ch[p.type] = U.clone(p.data); touch(ch, p.type); }
    UI.msg(`${Model.PRESET_TYPES[p.type].name} "${p.name}" loaded to ${Model.chLabel(ch)}.`);
  }
  function presetsOf(type) { return App.sys.presets.filter((p) => p.type === type); }
  /* ---------------- Copy / Reset ---------------- */
  const SEL_MAP = {
    ALL: Model.MODULE_KEYS.concat(['fader', 'aux']), MUTE: ['mute'], IMAGE: ['image'], DAMP: ['digamp'], INMIX: ['input'], GATE: ['gate'], INS: ['insert'],
    DELAY: ['delay'], EXP: ['exp'], DOUT: ['dout'], EQ: ['eq'], COMP: ['comp'], PAN: ['pan'], FILTER: ['filters'], LIM: ['lim'], FADER: ['fader'],
    SCF: ['scf'], AFV: ['afv'], DEESSER: ['deess'], UPMIX: ['upmix'], 'AUX 1-8': ['aux'], 'AUX 9-16': ['aux'], 'AUX 17-24': ['aux'], 'AUX 25-32': ['aux'], 'AUX OFFSET': ['aux'],
  };
  function keysFor(sel) {
    const s = new Set();
    for (const k of sel) for (const x of SEL_MAP[k] || []) s.add(x);
    return [...s];
  }
  function copyTo(src, dst, keys) {
    if (!src || !dst || src === dst) return;
    for (const k of keys) {
      if (k === 'mute') { dst.fader.mute = src.fader.mute; continue; }
      if (k === 'fader') { dst.fader.level = src.fader.level; continue; }
      if (k === 'input') { const abc = dst.input.abc; dst.input = U.clone(src.input); dst.input.abc = abc; continue; }
      if (dst[k] !== undefined) dst[k] = U.clone(src[k]);
    }
  }
  function resetCh(ch, keys) {
    const base = Model.defaultChannel(ch.type, ch.num);
    for (const k of keys) {
      if (k === 'mute') { ch.fader.mute = false; continue; }
      if (k === 'fader') { ch.fader.level = base.fader.level; continue; }
      if (k === 'input') { const abc = ch.input.abc; ch.input = base.input; ch.input.abc = abc; continue; }
      if (base[k] !== undefined) ch[k] = U.clone(base[k]);
    }
  }
  /* ---------------- Modul-Zwischenablage ---------------- */
  let clip = null;
  function moduleMenu(e, ch, key, after) {
    const pt = Model.PRESET_TYPES[key];
    const list = pt ? presetsOf(key) : [];
    UI.ctx(e, [
      { head: `${Model.MODULE_NAMES[key]} – ${Model.chLabel(ch)}` },
      { label: 'Load Preset', dis: !pt || !list.length, sub: list.map((p) => ({ label: p.name, action: () => { loadPreset(p, ch); after && after(); } })) },
      { label: 'Save Preset …', dis: !pt, action: () => UI.prompt(`Save ${pt.name}`, `${Model.MODULE_NAMES[key]} ${U.pad(list.length + 1, 3)}`, (n) => { if (n) savePreset(key, ch, n); }) },
      { sep: true },
      { label: 'Copy', action: () => { clip = { key, data: U.clone(ch[key]) }; UI.msg(`${Model.MODULE_NAMES[key]} copied.`); } },
      { label: 'Paste', dis: !clip || clip.key !== key, action: () => { ch[key] = U.clone(clip.data); touch(ch, key); } },
      { label: 'Reset', action: () => { resetCh(ch, [key]); touch(ch, key); UI.msg(`${Model.MODULE_NAMES[key]} reset.`); } },
    ]);
  }
  return { touch, setLevel, setMute, setSolo, canAssign, isAssigned, toggleAssign, savePreset, loadPreset, presetsOf, keysFor, copyTo, resetCh, moduleMenu, SEL_MAP };
})();
