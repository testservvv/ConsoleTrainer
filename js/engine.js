'use strict';
/* =====================================================================
   Simulations-Engine: erzeugt plausible Signalpegel für alle Quellen,
   rechnet Kanalzüge (Gain, EQ, Dynamik, Fader, VCA, Mute), Busse,
   Monitoring, Loudness, Timecode. Nur aktiv, wenn online (Remote-
   System mit "Core") – offline gibt es wie im Original kein Audio.
   ===================================================================== */
const Engine = (() => {
  const NONE = -140;
  const st = {
    active: false, sysId: null, t0: performance.now() / 1000, last: 0,
    lv: {}, dyn: {}, disp: {}, srcCache: {}, prevOut: {},
    loud: { sum: 0, n: 0, mom: NONE, int: NONE, run: true },
    cam: 1, tally: {},
  };
  const CTR = {
    kick: 60, snare: 250, hihat: 7000, tom: 120, ohL: 3000, ohR: 3000, bass: 80, guitar: 900, acoustic: 1200, keysL: 600, keysR: 600,
    brass: 700, brass2: 700, vocal: 900, vocal2: 900, vocal3: 900, speech: 500, speech2: 500, speech3: 500, speech4: 500,
    crowdL: 1500, crowdR: 1500, crowd: 1500, crowd2: 1500, kickball: 200, music: 500, musicR: 500, jingle: 800, jingleR: 800,
    fxL: 1500, fxR: 1500, codec: 1000, codec2: 1000, strings: 800, strings2: 800, woodwind: 1200, timp: 90, none: 1000,
  };
  const BEAT = 60 / 112;
  const env = (dt, tau) => (dt < 0 ? 0 : Math.exp(-dt / tau));
  function hits(t, period, offs, tau) {
    const ph = t % period;
    let b = 0;
    for (const o of offs) { let dt = ph - o; if (dt < 0) dt += period; b = Math.max(b, env(dt, tau)); }
    return b;
  }
  const lin = (db) => Math.pow(10, db / 20);
  const ldb = (l) => (l <= 1e-7 ? NONE : 20 * Math.log10(l));
  const vn = U.vnoise;

  /** Rohpegel einer Quelle (dBFS bei 0 dB Gain) */
  function gen(g, t) {
    const s = g.seed || 1, bar = BEAT * 4;
    switch (g.type) {
      case 'kick': return ldb(lin(-26) * hits(t, bar, [0, 1.5 * BEAT, 2 * BEAT], 0.07) + lin(-64) * vn(t * 3, s));
      case 'snare': return ldb(lin(-30) * hits(t, bar, [BEAT, 3 * BEAT], 0.1) + lin(-44) * hits(t, bar, [2.75 * BEAT], 0.05) + lin(-58) * vn(t * 3, s));
      case 'hihat': return ldb(lin(-40) * hits(t, BEAT / 2, [0], 0.035) * (0.7 + 0.3 * vn(t * 2, s)) + lin(-62) * vn(t * 5, s));
      case 'tom': {
        const inFill = Math.floor(t / bar) % 4 === 3;
        return ldb((inFill ? lin(-32) * hits(t, BEAT / 2, [0], 0.18) * (t % bar > 3 * BEAT ? 1 : 0) : 0) + lin(-60) * hits(t, bar, [0, BEAT * 2], 0.07) + lin(-70));
      }
      case 'ohL': case 'ohR': {
        const k = g.type === 'ohL' ? 1 : 0.9;
        return ldb(k * (lin(-48) * hits(t, bar, [0, 1.5 * BEAT, 2 * BEAT], 0.07) + lin(-40) * hits(t, bar, [BEAT, 3 * BEAT], 0.12) + lin(-44) * hits(t, BEAT / 2, [0], 0.05)) + lin(-62));
      }
      case 'bass': return ldb(lin(-14) * (0.35 + 0.65 * hits(t, BEAT / 2, [0], 0.4)) * (0.8 + 0.2 * vn(t, s)));
      case 'guitar': return ldb(lin(-30) * (0.25 + 0.75 * hits(t, bar, [0, 1.5 * BEAT, 2.5 * BEAT, 3 * BEAT], 0.5)) * (0.7 + 0.3 * vn(t * 0.5, s)));
      case 'acoustic': return ldb(lin(-38) * (0.3 + 0.7 * hits(t, BEAT / 2, [0], 0.3)) * (0.7 + 0.3 * vn(t * 0.3, s)));
      case 'keysL': case 'keysR': return ldb(lin(g.type === 'keysL' ? -16 : -17) * (0.25 + 0.75 * hits(t, BEAT * 2, [0], 1.0)) * (0.8 + 0.2 * vn(t * 0.7, s)));
      case 'brass': case 'brass2': {
        const on = vn(t / 4, s) > 0.42;
        return on ? -34 + 8 * vn(t * 3, s) - 4 : -72 + 4 * vn(t * 2, s);
      }
      case 'vocal': case 'vocal2': case 'vocal3': {
        const lead = g.type === 'vocal';
        const ph = t % (bar * 8);
        const on = lead ? ph < bar * 6 : ph > bar * 4;
        if (!on) return -70 + 5 * vn(t * 2, s);
        const syl = vn(t * 5.3, s), wob = vn(t * 0.9, s + 3);
        return -44 + 14 * syl * (0.6 + 0.4 * wob) - (syl < 0.18 ? 18 : 0);
      }
      case 'speech': case 'speech2': case 'speech3': case 'speech4': {
        const on = vn(t / 3.2, s) > 0.5;
        if (!on) return -78 + 4 * vn(t * 3, s);
        const syl = vn(t * 6.1, s);
        return -46 + 15 * syl - (syl < 0.2 ? 20 : 0);
      }
      case 'crowdL': case 'crowdR': case 'crowd': case 'crowd2': {
        const swell = Math.max(0, Math.sin((t / 40) * Math.PI * 2 + s) - 0.7) * 30;
        return -50 + 4 * vn(t * 0.4, s) + 3 * vn(t * 7, s) + swell;
      }
      case 'kickball': {
        const i = Math.floor(t * 1.3), dt = t * 1.3 - i;
        const hit = U.hash(i * 31 + s) > 0.82;
        return ldb((hit ? lin(-24) * env(dt / 1.3, 0.06) : 0) + lin(-58) * vn(t * 4, s));
      }
      case 'music': case 'musicR': return -12 + 3 * vn(t * 2, s) + 2 * vn(t * 8, s) - 3;
      case 'jingle': case 'jingleR': return (t % 30) < 8 ? -10 + 2 * vn(t * 6, s) : NONE;
      case 'fxL': case 'fxR': return -26 + 4 * vn(t * 1.5, s);
      case 'codec': case 'codec2': {
        const on = vn(t / 2.7, s) > 0.45;
        return on ? -20 + 10 * vn(t * 6, s) - 5 : -62;
      }
      case 'strings': case 'strings2': return -34 + 6 * vn(t * 0.5, s) + 2 * vn(t * 4, s);
      case 'woodwind': return -38 + 7 * vn(t * 0.8, s);
      case 'timp': return ldb(lin(-22) * hits(t, bar * 2, [0, BEAT * 5], 0.6) + lin(-66));
      default: return -96;
    }
  }

  /* ---------------- Hilfsfunktionen Pegelsumme ---------------- */
  const pw = (db) => (db <= -139 ? 0 : Math.pow(10, db / 10));
  const pdb = (p) => (p <= 1e-14 ? NONE : 10 * Math.log10(p));
  function psum(arr) { let p = 0; for (const v of arr) p += pw(v); return pdb(p); }

  /** Pegel auf Ziel-Busbeine verteilen (Pan) */
  function toLegs(ch, levels, tgtLegs) {
    const src = Model.legs(ch.fmt);
    const out = new Array(tgtLegs.length).fill(0); // Leistung
    if (tgtLegs.length === 1) { out[0] = levels.reduce((a, v) => a + pw(v), 0); return out.map(pdb); }
    const lr = ch.pan.on ? ch.pan.lr / 100 : 0, fb = ch.pan.on ? ch.pan.fb / 100 : 0;
    const th = (lr + 1) * Math.PI / 4;
    const gL = Math.cos(th) ** 2, gR = Math.sin(th) ** 2;
    const idx = (leg) => tgtLegs.indexOf(leg);
    if (src.length === 1) {
      const p = pw(levels[0]);
      if (tgtLegs.length === 2) { out[0] = p * gL; out[1] = p * gR; }
      else {
        const ph = (fb + 1) * Math.PI / 4, front = Math.cos(ph) ** 2, rear = Math.sin(ph) ** 2;
        const cShare = ch.pan.div < 100 ? (1 - ch.pan.div / 100) * (1 - Math.abs(lr)) : 0;
        out[idx('L')] = p * front * gL * (1 - cShare); out[idx('R')] = p * front * gR * (1 - cShare);
        out[idx('C')] = p * front * cShare; out[idx('Ls')] = p * rear * gL; out[idx('Rs')] = p * rear * gR;
        if (ch.pan.lfe > -127) out[idx('LFE')] = p * pw(ch.pan.lfe);
      }
    } else if (src.length === 2) {
      const bl = lr > 0 ? 1 - lr : 1, br = lr < 0 ? 1 + lr : 1;
      out[0] += pw(levels[0]) * bl * bl; out[1] += pw(levels[1]) * br * br;
    } else {
      if (tgtLegs.length === 2) {
        const [L, R, C, , Ls, Rs] = levels.map(pw);
        out[0] = L + 0.5 * C + 0.5 * Ls; out[1] = R + 0.5 * C + 0.5 * Rs;
      } else src.forEach((leg, i) => { const j = idx(leg); if (j >= 0) out[j] += pw(levels[i]); });
    }
    return out.map(pdb);
  }

  /* ---------------- Dynamik-Zustand ---------------- */
  function dstate(id) { return st.dyn[id] || (st.dyn[id] = { g: 0, open: false, holdT: 0, e: 0, c: 0, l: 0, d: 0, afv: 0, am: 0 }); }
  function smooth(cur, target, attMs, relMs, dt) {
    const tau = (target > cur ? attMs : relMs) / 1000;
    return cur + (target - cur) * (1 - Math.exp(-dt / Math.max(tau, 0.002)));
  }

  /** Kanalzug rechnen. inLv: dB pro Bein */
  function proc(sys, ch, inLv, dt, t, ctr, sib) {
    const m = sys.mixer, ds = dstate(ch.id);
    let x = inLv.slice();
    const inp = ch.input;
    if (x.length === 2) {
      if (inp.ms) { const s = psum(x); x = [s, s - 1]; }
      if (inp.lToB) x[1] = x[0];
      if (inp.rToB) x[0] = x[1];
      if (inp.swap) x = [x[1], x[0]];
      if (inp.mono) { const s = psum(x) - 3; x = [s, s]; }
      if (inp.bal) { const b = inp.bal / 100; if (b > 0) x[0] += ldb(1 - b); else x[1] += ldb(1 + b); }
    }
    x = x.map((v) => v + inp.inmix);
    const res = { in: x.slice(), gr: { gate: 0, exp: 0, comp: 0, lim: 0, deess: 0 }, ins: NONE, dout: NONE };
    const lvl = () => Math.max(...x);
    for (const mod of ch.order) {
      switch (mod) {
        case 'filters': if (ch.filters.on) { const d = Dsp.modDb(ch.filters, 'filters', ctr); x = x.map((v) => v + d); } break;
        case 'eq': if (ch.eq.on) { const d = Dsp.modDb(ch.eq, 'eq', ctr); x = x.map((v) => v + d); } break;
        case 'insert': if (ch.insert.on) { res.ins = lvl() + ch.insert.send; x = x.map((v) => v + ch.insert.send); } break;
        case 'digamp': if (ch.digamp.on) x = x.map((v) => v + ch.digamp.gain); break;
        case 'gate': {
          const p = ch.gate;
          if (!p.on) { ds.g = 0; break; }
          const L = lvl();
          const open = L >= p.thr || (ds.open && L >= p.thr - p.hys);
          if (open) ds.holdT = 0; else ds.holdT += dt * 1000;
          ds.open = open;
          const tgt = open || ds.holdT < p.hold ? 0 : -p.floor;
          ds.g = smooth(ds.g, tgt, p.rel, p.att, dt);
          res.gr.gate = ds.g;
          x = x.map((v) => v - ds.g);
          break;
        }
        case 'exp': {
          const p = ch.exp;
          if (!p.on) { ds.e = 0; break; }
          ds.e = smooth(ds.e, Dsp.targetGr('exp', p, lvl()), p.rel, p.att, dt);
          res.gr.exp = ds.e; x = x.map((v) => v - ds.e);
          break;
        }
        case 'comp': {
          const p = ch.comp;
          if (!p.on) { ds.c = 0; break; }
          ds.c = smooth(ds.c, Dsp.targetGr('comp', p, lvl()), p.att, p.rel, dt);
          res.gr.comp = ds.c;
          const mix = p.mix / 100;
          x = x.map((v) => pdb(mix * pw(v - ds.c + p.makeup) + (1 - mix) * pw(v)));
          break;
        }
        case 'lim': {
          const p = ch.lim;
          if (!p.on) { ds.l = 0; break; }
          ds.l = smooth(ds.l, Dsp.targetGr('lim', p, lvl()), p.att, p.rel, dt);
          res.gr.lim = ds.l; x = x.map((v) => v - ds.l);
          break;
        }
        case 'deess': {
          const p = ch.deess;
          if (!p.on) { ds.d = 0; break; }
          const near = p.mode === 'De-Boom' ? ctr < 200 : sib;
          const tgt = near ? U.clamp((lvl() - p.thr) * 0.6, 0, -p.range) : 0;
          ds.d = smooth(ds.d, tgt, 2, 80, dt);
          res.gr.deess = ds.d; x = x.map((v) => v - ds.d);
          break;
        }
        default: break;
      }
    }
    // Automix
    res.pre = x;
    // Fader, VCA, Mute
    let off = 0, muted = ch.fader.mute;
    for (const v of ch.vca) { const vc = m.channels['VCA' + v]; if (vc) { off += vc.fader.level <= -127.9 ? -200 : vc.fader.level; if (vc.fader.mute) muted = true; } }
    for (const g of m.muteGroups) if (g.on && g.members.includes(ch.id)) muted = true;
    if (ch.afv.on) {
      const tgt = st.cam === ch.afv.cam ? 0 : -ch.afv.level;
      ds.afv = smooth(ds.afv, Math.max(0, tgt), ch.afv.rel, ch.afv.att, dt);
      off -= ds.afv;
    }
    const fl = ch.fader.level <= -127.9 ? -200 : ch.fader.level + off;
    res.post = x.map((v) => (muted ? NONE : Math.max(NONE, v + fl)));
    res.muted = muted;
    if (ch.dout.on) {
      const base = ch.dout.pick === 'Post Fader' ? res.post : ch.dout.pick === 'Pre Fader' ? res.pre : res.in;
      res.dout = Math.max(...base) + ch.dout.send;
    }
    return res;
  }

  /** Pegel einer Signalquelle (für Kanal-Eingänge) */
  function srcLevel(sys, sid, t) {
    if (!sid) return NONE;
    if (st.srcCache[sid] !== undefined) return st.srcCache[sid];
    let v = NONE;
    const m = sys.mixer, S = m.sys;
    if (sid === 'misc:sine1') v = S.oscL1;
    else if (sid === 'misc:sine2') v = S.oscL2;
    else if (sid === 'misc:pink') v = S.pinkL + 0.5 * U.vnoise(t * 20, 9);
    else if (sid.startsWith('dsp:')) v = st.prevOut[sid] !== undefined ? st.prevOut[sid] : NONE;
    else {
      const sig = Model.signals(sys).byId.get(sid);
      if (sig && sig.gen) {
        v = gen(sig.gen, t);
        if (sig.mic) {
          const io = m.io[sid] || Model.defIO();
          v += io.gain + (io.pad ? -20 : 0);
          const lc = io.lowcut === 'Off' ? 0 : parseInt(io.lowcut, 10);
          const c = CTR[sig.gen.type] || 1000;
          if (lc && c < lc * 1.6) v -= 6 * Math.log2((lc * 1.6) / c) + 3;
        }
      }
    }
    st.srcCache[sid] = v;
    return v;
  }

  /* ---------------- Haupt-Takt ---------------- */
  function tick() {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, now - (st.last || now));
    st.last = now;
    const sys = App.sys;
    if (!sys || !App.online()) {
      if (st.active) { st.active = false; st.lv = {}; st.disp = {}; st.dyn = {}; }
      return;
    }
    if (st.sysId !== sys.id) { st.sysId = sys.id; st.lv = {}; st.dyn = {}; st.disp = {}; st.prevOut = {}; resetLoudness(); }
    st.active = true;
    const t = now - st.t0;
    st.srcCache = {};
    const m = sys.mixer;
    const sigs = Model.signals(sys).byId;
    const lv = {};
    const out = {};
    // Inputs
    const busAcc = {};
    const addBus = (busId, levels) => {
      const b = m.channels[busId];
      if (!b) return;
      const L = Model.legs(b.fmt);
      const acc = busAcc[busId] || (busAcc[busId] = new Array(L.length).fill(0));
      levels.forEach((v, i) => { acc[i] += pw(v); });
    };
    const inputs = Model.chList(m, 'INP');
    const automixGain = {};
    for (const am of m.automix) {
      if (!am.on) continue;
      // Gain-Sharing über die Mitglieder
      const ids = Object.keys(am.members);
      const p = ids.map((id) => { const ch = m.channels[id]; return ch ? pw(st.lv[id] ? Math.max(...st.lv[id].pre) : NONE) : 0; });
      const tot = p.reduce((a, b) => a + b, 0) + 1e-12;
      ids.forEach((id, i) => { automixGain[id] = Math.max(-25, 10 * Math.log10(p[i] / tot + 1e-4)) * 0.6; });
    }
    for (const ch of inputs) {
      const L = Model.legs(ch.fmt);
      let ctr = 1000, sib = false;
      const inLv = L.map((leg) => {
        if (ch.input.tone) return m.sys.oscL1;
        const sid = Model.chSourceId(m, ch, leg);
        const sig = sid && sigs.get(sid);
        if (sig && sig.gen) { ctr = CTR[sig.gen.type] || 1000; if (/vocal|speech/.test(sig.gen.type)) sib = U.hash(Math.floor(t * 4) * 13 + sig.gen.seed) > 0.78; }
        if (sid === 'misc:sine1') ctr = m.sys.oscF1; else if (sid === 'misc:sine2') ctr = m.sys.oscF2;
        return srcLevel(sys, sid, t);
      });
      if (ch.input.tone) ctr = m.sys.oscF1;
      ch._ctr = ctr;
      const r = proc(sys, ch, inLv, dt, t, ctr, sib);
      if (automixGain[ch.id] !== undefined) { r.post = r.post.map((v) => v + automixGain[ch.id]); r.am = -automixGain[ch.id]; }
      lv[ch.id] = r;
      L.forEach((leg, i) => { out[`dsp:${ch.id}:dout:${leg}`] = ch.dout.on ? r.dout : NONE; });
      for (const g of ch.grp) addBus('GRP' + g, toLegs(ch, r.post, Model.legs((m.channels['GRP' + g] || {}).fmt)));
      for (const s of ch.sum) addBus('SUM' + s, toLegs(ch, r.post, Model.legs((m.channels['SUM' + s] || {}).fmt)));
      for (const a in ch.aux) {
        const as = ch.aux[a];
        if (!as.on || as.level <= -127.9) continue;
        const base = as.pre ? r.pre.map((v) => (r.muted ? NONE : v)) : r.post;
        addBus('AUX' + a, toLegs(ch, base.map((v) => v + as.level), Model.legs((m.channels['AUX' + a] || {}).fmt)));
      }
    }
    // Groups
    for (const ch of Model.chList(m, 'GRP')) {
      const L = Model.legs(ch.fmt);
      const inLv = (busAcc[ch.id] || new Array(L.length).fill(0)).map(pdb);
      const r = proc(sys, ch, inLv, dt, t, 800, false);
      lv[ch.id] = r;
      L.forEach((leg, i) => { out[`dsp:${ch.id}:out:${leg}`] = r.post[i]; });
      for (const s of ch.sum) addBus('SUM' + s, toLegs(ch, r.post, Model.legs((m.channels['SUM' + s] || {}).fmt)));
      for (const a in ch.aux) { const as = ch.aux[a]; if (as.on) addBus('AUX' + a, toLegs(ch, r.post.map((v) => v + as.level), Model.legs((m.channels['AUX' + a] || {}).fmt))); }
    }
    for (const type of ['SUM', 'AUX']) {
      for (const ch of Model.chList(m, type)) {
        const L = Model.legs(ch.fmt);
        const inLv = (busAcc[ch.id] || new Array(L.length).fill(0)).map(pdb);
        const r = proc(sys, ch, inLv, dt, t, 800, false);
        lv[ch.id] = r;
        L.forEach((leg, i) => { out[`dsp:${ch.id}:out:${leg}`] = r.post[i]; });
      }
    }
    // VCA-Meter = lautestes Mitglied
    for (const ch of Model.chList(m, 'VCA')) {
      let best = NONE;
      for (const id in lv) { const c = m.channels[id]; if (c && c.vca.includes(ch.num)) best = Math.max(best, ...lv[id].post); }
      lv[ch.id] = { in: [best], pre: [best], post: [ch.fader.mute ? NONE : best], gr: {} };
    }
    // Monitoring
    const mon = m.mon;
    const solo = Model.chList(m).filter((c) => c.fader.pfl || c.fader.afl);
    const monLv = (crm) => {
      if (crm.cut) return [NONE, NONE];
      let base;
      if (solo.length) {
        const p = [0, 0];
        for (const c of solo) { const r = lv[c.id]; if (!r) continue; const lg = toLegs(c, c.fader.pfl ? r.pre : r.post, ['L', 'R']); p[0] += pw(lg[0]); p[1] += pw(lg[1]); }
        base = p.map(pdb);
      } else {
        const r = lv[crm.src];
        const c = m.channels[crm.src];
        base = r && c ? toLegs(c, r.post, ['L', 'R']) : [NONE, NONE];
      }
      if (crm.mono) { const s = psum(base) - 3; base = [s, s]; }
      return base.map((v) => v + crm.vol + (crm.dim ? m.mon.dimLevel : 0) + 20);
    };
    lv.CRM1 = { post: monLv(mon.crm1) }; lv.CRM2 = { post: monLv(mon.crm2) };
    out['dsp:CRM1:out:L'] = lv.CRM1.post[0]; out['dsp:CRM1:out:R'] = lv.CRM1.post[1];
    out['dsp:CRM2:out:L'] = lv.CRM2.post[0]; out['dsp:CRM2:out:R'] = lv.CRM2.post[1];
    st.prevOut = out;
    st.lv = lv;
    // Loudness
    const lc = m.sys.loudCh && lv[m.sys.loudCh];
    if (lc) {
      const mom = psum(lc.post) - 3 - 12;
      st.loud.mom = mom;
      if (m.sys.loudRun && mom > -70) { st.loud.sum += pw(mom); st.loud.n++; st.loud.int = pdb(st.loud.sum / st.loud.n); }
    } else { st.loud.mom = NONE; }
    // Command Triggers (Tally)
    for (const tr of m.cmdTriggers) {
      const ch = m.channels[tr.ch];
      let on = false;
      if (ch) {
        if (tr.cond === 'Fader open') on = ch.fader.level > -60 && !ch.fader.mute;
        else if (tr.cond === 'Channel on') on = !ch.fader.mute && ch.fader.level > -127;
        else if (tr.cond === 'PFL') on = ch.fader.pfl;
      }
      st.tally[tr.id] = on;
    }
  }
  function resetLoudness() { st.loud.sum = 0; st.loud.n = 0; st.loud.int = NONE; st.loud.mom = NONE; }

  /* ---------------- Abfragen für die Anzeige ---------------- */
  /** Rohpegel (dB-Array) eines Kanals an einem Messpunkt */
  function raw(chId, point) {
    const r = st.lv[chId];
    if (!r) return null;
    if (point === 'Input') return r.in;
    if (point === 'Pre Fader') return r.pre;
    return r.post;
  }
  /** Anzeige-Werte mit Rücklauf & Peak-Hold. Liefert {v:[..], pk:[..]} */
  function meter(chId, point, nLegs) {
    const key = chId + '|' + point;
    const now = performance.now() / 1000;
    let d = st.disp[key];
    if (!d || d.v.length !== nLegs) d = st.disp[key] = { v: new Array(nLegs).fill(NONE), pk: new Array(nLegs).fill(NONE), pkt: new Array(nLegs).fill(0), t: now };
    if (d.t === now) return d;
    const dtt = now - d.t;
    d.t = now;
    const r = st.active ? raw(chId, point) : null;
    const S = App.sys ? App.sys.mixer.sys : { meterFall: 24, peakHold: 2 };
    for (let i = 0; i < nLegs; i++) {
      const v = r ? (r[i] !== undefined ? r[i] : r[0]) : NONE;
      d.v[i] = Math.max(v, d.v[i] - S.meterFall * dtt);
      if (v >= d.pk[i]) { d.pk[i] = v; d.pkt[i] = now; }
      else if (now - d.pkt[i] > S.peakHold) d.pk[i] = Math.max(d.v[i], d.pk[i] - 20 * dtt);
    }
    return d;
  }
  function gr(chId) { const r = st.lv[chId]; return r && r.gr ? r.gr : { gate: 0, exp: 0, comp: 0, lim: 0, deess: 0 }; }
  function lvl(chId, point) { const r = raw(chId, point); return r ? Math.max(...r) : NONE; }
  function ins(chId) { const r = st.lv[chId]; return r ? r.ins : NONE; }
  function dout(chId) { const r = st.lv[chId]; return r ? r.dout : NONE; }
  function tc() {
    const S = App.sys ? App.sys.mixer.sys : { tcRate: 25 };
    const el = performance.now() / 1000 - st.t0;
    const fps = S.tcRate || 25;
    const f = Math.floor(el * fps);
    const ff = f % fps, s = Math.floor(f / fps) % 60, mi = Math.floor(f / fps / 60) % 60, hh = Math.floor(f / fps / 3600);
    return `${hh}:${U.pad(mi)}:${U.pad(s)}:${U.pad(ff)}`;
  }
  function loudness() { return st.loud; }
  function setCam(n) { st.cam = n; }

  let timer = null;
  function start() { if (!timer) timer = setInterval(tick, 33); }
  return { start, tick, meter, raw, gr, lvl, ins, dout, tc, loudness, resetLoudness, setCam, get cam() { return st.cam; }, get active() { return st.active; }, tally: st.tally, NONE, CTR };
})();
