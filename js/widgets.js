'use strict';
/* =====================================================================
   Widgets: Fader, Pegelmeter, EQ-/Dynamik-/Pan-Grafiken
   ===================================================================== */
const W = (() => {
  const { h } = U;
  /* ---------------- Fader-Kennlinie ---------------- */
  const FADER_PTS = [[1, 15], [0.92, 10], [0.84, 5], [0.76, 0], [0.68, -5], [0.6, -10], [0.52, -15], [0.44, -20], [0.37, -25], [0.3, -30], [0.24, -35], [0.15, -50], [0.07, -70], [0, -128]];
  function posToDb(p) {
    p = U.clamp(p, 0, 1);
    if (p <= 0.001) return -128;
    for (let i = 0; i < FADER_PTS.length - 1; i++) {
      const [p1, d1] = FADER_PTS[i], [p2, d2] = FADER_PTS[i + 1];
      if (p <= p1 && p >= p2) {
        if (i === FADER_PTS.length - 2) return Math.round(U.lerp(d2 === -128 ? -100 : d2, d1, (p - p2) / (p1 - p2)) * 4) / 4;
        return Math.round(U.lerp(d2, d1, (p - p2) / (p1 - p2)) * 8) / 8;
      }
    }
    return 15;
  }
  function dbToPos(db) {
    if (db <= -127.9) return 0;
    for (let i = 0; i < FADER_PTS.length - 1; i++) {
      const [p1, d1] = FADER_PTS[i], [p2, d2raw] = FADER_PTS[i + 1];
      const d2 = d2raw === -128 ? -100 : d2raw;
      if (db <= d1 && db >= d2) return U.lerp(p2, p1, (db - d2) / (d1 - d2));
    }
    return db > 15 ? 1 : 0.01;
  }
  const FADER_TICKS = [15, 10, 5, 0, 5, 10, 15, 20, 25, 30, 35, 50, 70, '∞'];
  const FADER_TICK_DB = [15, 10, 5, 0, -5, -10, -15, -20, -25, -30, -35, -50, -70, -128];

  /**
   * Fader: {get, set, dis, scale:true, capH}
   */
  function fader(o) {
    const capH = o.capH || 52;
    const track = h('div', { class: 'fd-track' });
    const cap = h('div', { class: 'fd-cap' }, h('div', { class: 'fd-line' }));
    const sc = h('div', { class: 'fd-scale' });
    const el = h('div', { class: 'fader' + (o.cls ? ' ' + o.cls : '') }, sc, h('div', { class: 'fd-area' }, track, cap));
    el.style.setProperty('--capH', capH + 'px');
    FADER_TICKS.forEach((t, i) => { const s = h('span', {}, String(t)); s.style.top = `calc(${(1 - dbToPos(FADER_TICK_DB[i])) * 100}% )`; sc.append(s); });
    const area = el.lastChild;
    const setPos = () => {
      const p = dbToPos(o.get());
      cap.style.top = `calc(${(1 - p)} * (100% - ${capH}px))`;
    };
    UI.bind(() => { setPos(); el.classList.toggle('dis', !!(o.dis && o.dis())); });
    let drag = null;
    area.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (o.dis && o.dis())) return;
      e.preventDefault();
      const r = area.getBoundingClientRect();
      const usable = r.height - capH * App.scale;
      const cr = cap.getBoundingClientRect();
      if (e.target !== cap && !cap.contains(e.target)) {
        // Klick auf Bahn: Kappe springt an diese Stelle
        const p = 1 - (e.clientY - r.top - capH * App.scale / 2) / usable;
        o.set(posToDb(p)); UI.changed();
      }
      drag = { y: e.clientY, p: dbToPos(o.get()), usable };
      area.setPointerCapture(e.pointerId);
      cap.classList.add('grab');
      void cr;
    });
    area.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const fine = e.shiftKey ? 0.25 : 1;
      const p = drag.p - ((e.clientY - drag.y) / drag.usable) * fine;
      o.set(posToDb(p));
      UI.changed();
    });
    const end = () => { drag = null; cap.classList.remove('grab'); };
    area.addEventListener('pointerup', end);
    area.addEventListener('pointercancel', end);
    area.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (o.dis && o.dis()) return;
      o.set(UI.STEPS.fader(o.get(), e.deltaY < 0 ? 1 : -1, e.shiftKey));
      UI.changed();
    }, { passive: false });
    return el;
  }

  /* ---------------- Pegelmeter ---------------- */
  const meters = new Set();
  const mpos = (db) => U.clamp((db + 60) / 60, 0, 1);
  /**
   * meter({ch:()=>id, point:()=>'Pre Fader', legs:()=>['L','R'], scale:'full'|'compact'|null, ctx:true})
   */
  function meter(o) {
    const el = h('div', { class: 'meter ' + (o.cls || '') });
    const scale = h('div', { class: 'mscale' });
    const ticks = o.scale === 'compact' ? [0, 10, 20, 30, 40, 50, 60] : [0, 5, 10, 15, 20, 25, 30, 35, 40, 50, 60];
    if (o.scale) {
      for (const t of ticks) { const s = h('span', {}, String(t)); s.style.top = (t / 60) * 100 + '%'; scale.append(s); }
      el.append(scale);
    }
    const col = h('div', { class: 'mcol' });
    const barsEl = h('div', { class: 'mbars' });
    const legEl = h('div', { class: 'mlegs' });
    col.append(barsEl, legEl);
    el.append(col);
    let bars = [], curLegs = '';
    const build = (L) => {
      barsEl.textContent = ''; legEl.textContent = '';
      bars = L.map((leg) => {
        const cover = h('div', { class: 'mcover' }), pk = h('div', { class: 'mpk' });
        const b = h('div', { class: 'mbar leg-' + leg }, cover, pk);
        barsEl.append(b);
        legEl.append(h('span', {}, Model.LEG_TAG[leg] || leg));
        return { cover, pk, lastV: -1, lastP: -1 };
      });
    };
    const api = {
      el,
      update() {
        const id = o.ch();
        const L = id ? o.legs() : ['M'];
        const k = L.join(',');
        if (k !== curLegs) { curLegs = k; build(L); el.classList.toggle('multi', L.length > 2); }
        const d = id ? Engine.meter(id, o.point ? o.point() : 'Post Fader', L.length) : null;
        bars.forEach((b, i) => {
          const v = d ? mpos(d.v[i]) : 0, p = d ? mpos(d.pk[i]) : 0;
          if (Math.abs(v - b.lastV) > 0.002) { b.cover.style.height = (1 - v) * 100 + '%'; b.lastV = v; }
          if (Math.abs(p - b.lastP) > 0.002) { b.pk.style.top = (1 - p) * 100 + '%'; b.pk.style.display = p > 0.01 ? 'block' : 'none'; b.lastP = p; }
        });
      },
    };
    if (o.ctx !== false) {
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const id = o.ch();
        const ch = id && App.sys.mixer.channels[id];
        if (!ch) return;
        UI.ctx(e, [
          { head: 'Meter Pick-up (' + Model.chLabel(ch) + ')' },
          ...['Input', 'Pre Fader', 'Post Fader'].map((p) => ({ label: p, check: ch.meterPick === p, action: () => { ch.meterPick = p; } })),
        ]);
      });
    }
    meters.add(api);
    el._meter = api;
    return el;
  }
  function chMeter(chIdFn, o = {}) {
    const fixed = o.point;
    return meter(Object.assign({}, o, {
      ch: chIdFn,
      legs: () => { const c = App.sys.mixer.channels[chIdFn()]; return c ? Model.legs(c.fmt) : ['M']; },
      point: () => { const c = App.sys.mixer.channels[chIdFn()]; return fixed || (c ? c.meterPick : 'Post Fader'); },
    }));
  }
  function tickMeters() {
    for (const m of meters) {
      if (!m.el.isConnected) { meters.delete(m); continue; }
      m.update();
    }
  }
  /** horizontaler Mini-Balken (Insert/Direct Out) */
  function hbar(getDb) {
    const fill = h('div', { class: 'hb-fill' });
    const el = h('div', { class: 'hbar' }, fill);
    const api = { el, update() { const v = mpos(getDb()); fill.style.width = v * 100 + '%'; } };
    meters.add(api);
    return el;
  }
  /** Gain-Reduction-Balken (von oben) */
  function grbar(getGr, cls) {
    const fill = h('div', { class: 'gr-fill' });
    const el = h('div', { class: 'grbar ' + (cls || '') }, fill);
    const api = { el, update() { const g = U.clamp(getGr() / 30, 0, 1); fill.style.height = g * 100 + '%'; } };
    meters.add(api);
    return el;
  }

  /* ---------------- Grafiken ---------------- */
  const FMIN = 20, FMAX = 20000;
  const fx = (f, w) => (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * w;
  function gridEq(g, w, hh, opt = {}) {
    const range = opt.range || 24;
    g.fillStyle = opt.bg || '#171717';
    g.fillRect(0, 0, w, hh);
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    const freqs = [20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 20000];
    if (!opt.thumb) for (const f of freqs) { const x = Math.round(fx(f, w)) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); }
    else for (const f of [100, 1000, 10000]) { const x = Math.round(fx(f, w)) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); }
    for (const d of opt.thumb ? [-12, 0, 12] : [-24, -12, 0, 12, 24]) {
      const y = Math.round(hh / 2 - (d / range) * (hh / 2)) + 0.5;
      g.strokeStyle = d === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)';
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
  }
  function drawCurve(g, w, hh, mod, kind, color, fill, opt = {}) {
    const range = opt.range || 24;
    const pts = Dsp.FREQS.map((f) => [fx(f, w), hh / 2 - (U.clamp(Dsp.modDb(mod, kind, f, true), -range * 1.2, range * 1.2) / range) * (hh / 2)]);
    if (fill) {
      g.beginPath(); g.moveTo(0, hh / 2);
      for (const [x, y] of pts) g.lineTo(x, y);
      g.lineTo(w, hh / 2); g.closePath();
      g.fillStyle = fill; g.fill();
    }
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = color; g.lineWidth = opt.lw || 2; g.stroke();
  }
  function bandMarkers(g, w, hh, mod, color, labelOffset = 0, labels) {
    g.font = '600 13px Inter, system-ui, sans-serif';
    mod.b.forEach((b, i) => {
      if (b.type === 'Off') return;
      const x = Math.round(fx(b.freq, w)) + 0.5;
      g.strokeStyle = color; g.globalAlpha = 0.65; g.setLineDash([3, 4]);
      g.beginPath(); g.moveTo(x, 18); g.lineTo(x, hh); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
      g.fillStyle = color;
      g.fillText(labels ? labels[i] : String(i + 1), x - 4, 14 + labelOffset);
    });
  }
  /** große EQ-Grafik inkl. Achsen */
  function eqGraph(getCh, kind) {
    const wrap = h('div', { class: 'eqg' });
    const yax = h('div', { class: 'eqg-y' });
    for (const d of [24, 12, 0, -12, -24]) { const s = h('span', {}, (d > 0 ? '+' : '') + d); s.style.top = ((24 - d) / 48) * 100 + '%'; yax.append(s); }
    const xax = h('div', { class: 'eqg-x' });
    const cv = UI.canvas('eqg-cv', (g, w, hh) => {
      const ch = getCh();
      if (!ch) { gridEq(g, w, hh); return; }
      gridEq(g, w, hh);
      const filt = ch.filters, eq = ch.eq, scf = ch.scf;
      if (kind === 'eq') {
        drawCurve(g, w, hh, filt, 'filters', filt.on ? '#ff453a' : 'rgba(255,69,58,0.35)', filt.on ? 'rgba(255,69,58,0.18)' : null);
        drawCurve(g, w, hh, eq, 'eq', eq.on ? '#2a8cff' : 'rgba(42,140,255,0.4)', eq.on ? 'rgba(42,140,255,0.22)' : null);
        bandMarkers(g, w, hh, filt, '#ff453a', 0);
        bandMarkers(g, w, hh, eq, '#2a8cff', 0);
      } else if (kind === 'filters') {
        drawCurve(g, w, hh, filt, 'filters', filt.on ? '#ff453a' : 'rgba(255,69,58,0.4)', filt.on ? 'rgba(255,69,58,0.2)' : null);
        bandMarkers(g, w, hh, filt, '#ff453a', 0);
      } else {
        drawCurve(g, w, hh, scf, 'scf', scf.on ? '#2a8cff' : 'rgba(42,140,255,0.4)', scf.on ? 'rgba(42,140,255,0.2)' : null);
        bandMarkers(g, w, hh, scf, '#2a8cff', 0);
      }
    }, () => { const ch = getCh(); return ch ? JSON.stringify([ch.id, ch.eq, ch.filters, ch.scf, kind]) : 'none'; });
    for (const [f, l] of [[20, '20'], [50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k'], [20000, '20k']]) {
      const s = h('span', {}, l); s.style.left = (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * 100 + '%'; xax.append(s);
    }
    wrap.append(yax, h('div', { class: 'eqg-main' }, cv, xax));
    return wrap;
  }
  /** kleine Übersichtsgrafik für Module */
  function thumbEq(getCh, kind) {
    return UI.canvas('thumb-cv', (g, w, hh) => {
      const ch = getCh();
      gridEq(g, w, hh, { thumb: true, range: 24, bg: '#141414' });
      if (!ch) return;
      if (kind === 'eq') {
        drawCurve(g, w, hh, ch.filters, 'filters', ch.filters.on ? '#ff453a' : 'rgba(255,69,58,0.35)', ch.filters.on ? 'rgba(255,69,58,0.25)' : null, { lw: 1.5 });
        drawCurve(g, w, hh, ch.eq, 'eq', ch.eq.on ? '#2a8cff' : 'rgba(42,140,255,0.35)', ch.eq.on ? 'rgba(42,140,255,0.25)' : null, { lw: 1.5 });
      } else if (kind === 'filters') drawCurve(g, w, hh, ch.filters, 'filters', ch.filters.on ? '#ff453a' : 'rgba(255,69,58,0.4)', ch.filters.on ? 'rgba(255,69,58,0.25)' : null, { lw: 1.5 });
      else drawCurve(g, w, hh, ch.scf, 'scf', ch.scf.on ? '#2a8cff' : 'rgba(42,140,255,0.4)', ch.scf.on ? 'rgba(42,140,255,0.22)' : null, { lw: 1.5 });
    }, () => { const ch = getCh(); return ch ? JSON.stringify([ch.id, ch.eq, ch.filters, ch.scf, kind]) : 'none'; });
  }
  /** Dynamik-Kennlinie */
  function dynCurve(getCh, kind, big) {
    return UI.canvas(big ? 'dyn-cv big' : 'thumb-cv', (g, w, hh) => {
      const ch = getCh();
      const lo = -80, hi = 20;
      const X = (d) => ((d - lo) / (hi - lo)) * w, Y = (d) => hh - ((d - lo) / (hi - lo)) * hh;
      g.fillStyle = '#141414'; g.fillRect(0, 0, w, hh);
      g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
      for (let d = lo; d <= hi; d += big ? 10 : 20) { g.beginPath(); g.moveTo(X(d) + 0.5, 0); g.lineTo(X(d) + 0.5, hh); g.stroke(); g.beginPath(); g.moveTo(0, Y(d) + 0.5); g.lineTo(w, Y(d) + 0.5); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.beginPath(); g.moveTo(X(lo), Y(lo)); g.lineTo(X(hi), Y(hi)); g.stroke();
      if (big) {
        g.fillStyle = '#8a8a8a'; g.font = '12px Inter, system-ui, sans-serif';
        for (let d = lo; d <= hi; d += 20) { g.fillText(String(d), X(d) + 3, hh - 4); g.fillText(String(d), 3, Y(d) - 3); }
      }
      if (!ch) return;
      const p = ch[kind];
      const on = p.on;
      const col = on ? '#ff2d78' : 'rgba(255,45,120,0.45)';
      const pts = [];
      for (let i = 0; i <= 200; i++) { const x = lo + ((hi - lo) * i) / 200; pts.push([X(x), Y(U.clamp(Dsp.dynOut(kind, p, x), lo - 10, hi + 10))]); }
      if (on) {
        g.beginPath(); g.moveTo(X(lo), hh);
        for (const [x, y] of pts) g.lineTo(x, y);
        g.lineTo(X(hi), hh); g.closePath(); g.fillStyle = 'rgba(255,45,120,0.22)'; g.fill();
      }
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = col; g.lineWidth = big ? 2.5 : 1.5; g.stroke();
      // Schwelle
      g.setLineDash([3, 4]); g.strokeStyle = on ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.2)';
      g.beginPath(); g.moveTo(X(p.thr) + 0.5, 0); g.lineTo(X(p.thr) + 0.5, hh); g.stroke(); g.setLineDash([]);
    }, () => { const ch = getCh(); return ch ? JSON.stringify([ch.id, ch[kind]]) : 'none'; });
  }
  /** Pan-Grafik */
  function panGraph(getCh, big) {
    return UI.canvas(big ? 'pan-cv big' : 'thumb-cv pan', (g, w, hh) => {
      const ch = getCh();
      const on = ch && ch.pan.on;
      const s = Math.min(w, hh) - (big ? 30 : 10);
      const x0 = (w - s) / 2, y0 = (hh - s) / 2;
      g.fillStyle = '#141414'; g.fillRect(0, 0, w, hh);
      const col = on ? '#ffd60a' : 'rgba(255,214,10,0.35)';
      g.strokeStyle = col; g.lineWidth = big ? 2 : 1.5;
      g.strokeRect(x0 + 0.5, y0 + 0.5, s, s);
      g.strokeStyle = on ? 'rgba(255,214,10,0.3)' : 'rgba(255,214,10,0.12)'; g.lineWidth = 1;
      for (let i = 1; i < 4; i++) { const xx = x0 + (s * i) / 4; g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y0 + s); g.stroke(); g.beginPath(); g.moveTo(x0, y0 + (s * i) / 4); g.lineTo(x0 + s, y0 + (s * i) / 4); g.stroke(); }
      if (!ch) return;
      const fmt = ch.fmt;
      const px = x0 + ((ch.pan.lr + 100) / 200) * s, py = y0 + ((ch.pan.fb + 100) / 200) * s;
      // Halbkreis "vorne"
      g.strokeStyle = col; g.lineWidth = big ? 2.5 : 2;
      g.beginPath(); g.arc(px, y0, s * 0.11, 0, Math.PI); g.stroke();
      g.beginPath(); g.arc(px, y0, s * 0.18, 0, Math.PI); g.stroke();
      g.fillStyle = col;
      g.beginPath(); g.arc(px, py, big ? 9 : 5, 0, Math.PI * 2); g.fill();
      if (fmt === 'stereo') { g.globalAlpha = 0.6; g.beginPath(); g.arc(Math.max(x0, px - s * 0.2), py, big ? 6 : 3, 0, 7); g.arc(Math.min(x0 + s, px + s * 0.2), py, big ? 6 : 3, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (big) {
        g.fillStyle = '#9a9a9a'; g.font = '13px Inter, system-ui, sans-serif';
        g.fillText('L', x0 - 16, y0 + s / 2 + 4); g.fillText('R', x0 + s + 6, y0 + s / 2 + 4);
        g.fillText('Front', x0 + s / 2 - 16, y0 - 6); g.fillText('Rear', x0 + s / 2 - 14, y0 + s + 18);
      }
    }, () => { const ch = getCh(); return ch ? JSON.stringify([ch.id, ch.pan, ch.fmt]) : 'none'; });
  }
  /** AfV-Hüllkurve */
  function afvGraph(getCh) {
    return UI.canvas('thumb-cv', (g, w, hh) => {
      const ch = getCh();
      g.fillStyle = ch && ch.afv.on ? '#f4f4f4' : '#141414'; g.fillRect(0, 0, w, hh);
      const on = ch && ch.afv.on;
      g.strokeStyle = on ? '#2a8cff' : 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
      const top = hh * 0.22, bot = hh * 0.85;
      g.beginPath(); g.moveTo(4, bot); g.lineTo(w * 0.35, bot); g.lineTo(w * 0.45, top); g.lineTo(w * 0.55, top); g.lineTo(w * 0.7, bot); g.lineTo(w - 4, bot); g.stroke();
      g.strokeStyle = on ? '#ffd60a' : 'rgba(255,214,10,0.4)';
      g.beginPath(); g.moveTo(w * 0.45, top); g.lineTo(w * 0.55, top); g.stroke();
    }, () => { const ch = getCh(); return ch ? JSON.stringify([ch.id, ch.afv]) : 'none'; });
  }
  function imageGraph(getCh) {
    return UI.canvas('thumb-cv', (g, w, hh) => {
      const ch = getCh();
      const ok = ch && ch.fmt !== 'mono';
      g.fillStyle = '#141414'; g.fillRect(0, 0, w, hh);
      g.strokeStyle = ok && ch.image.on ? '#2a8cff' : 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5;
      const wd = ok ? ch.image.width / 100 : 1;
      g.beginPath(); g.moveTo(w / 2, hh * 0.85); g.lineTo(w / 2 - w * 0.3 * wd, hh * 0.25); g.moveTo(w / 2, hh * 0.85); g.lineTo(w / 2 + w * 0.3 * wd, hh * 0.25); g.stroke();
      g.beginPath(); g.moveTo(w / 2, hh * 0.85); g.lineTo(w / 2, hh * 0.25); g.stroke();
    }, () => { const ch = getCh(); return ch ? JSON.stringify([ch.id, ch.image, ch.fmt]) : 'none'; });
  }

  return { fader, posToDb, dbToPos, meter, chMeter, tickMeters, hbar, grbar, eqGraph, thumbEq, dynCurve, panGraph, afvGraph, imageGraph, meters, mpos };
})();
