'use strict';
/* =====================================================================
   DSP-Mathematik: Frequenzgänge (EQ/Filter) und Dynamik-Kennlinien.
   Analoge Prototypen, ausreichend genau für Grafik und Pegelsimulation.
   ===================================================================== */
const Dsp = (() => {
  const log10 = Math.log10;
  const FREQS = (() => { const a = []; for (let i = 0; i <= 240; i++) a.push(20 * Math.pow(1000, i / 240)); return a; })();
  const ROLES = { eq: ['low', 'mid', 'mid', 'high'], filters: ['low', 'high'], scf: ['low', 'high'] };
  const TYPE_OPTS = {
    low: ['Filter', 'Shelf', 'Bell', 'Off'],
    mid: ['Bell', 'Const Q', 'Notch', 'Off'],
    high: ['Filter', 'Shelf', 'Bell', 'Off'],
  };

  function hp(x, slope) { const x2 = x * x; return slope === 6 ? 10 * log10(x2 / (1 + x2)) : 10 * log10((x2 * x2) / ((1 - x2) * (1 - x2) + 2 * x2)); }
  function lp(x, slope) { const x2 = x * x; return slope === 6 ? 10 * log10(1 / (1 + x2)) : 10 * log10(1 / ((1 - x2) * (1 - x2) + 2 * x2)); }
  function lowShelf(x, g, slope) {
    if (slope === 6) { const G = Math.pow(10, g / 20); return 10 * log10((x * x + G * G) / (x * x + 1)); }
    const A = Math.pow(10, g / 40), x2 = x * x;
    const num = (A - x2) * (A - x2) + 2 * A * x2, den = (1 - A * x2) * (1 - A * x2) + 2 * A * x2;
    return 10 * log10((A * A * num) / den);
  }
  function highShelf(x, g, slope) {
    if (slope === 6) { const G = Math.pow(10, g / 20); return 10 * log10((G * G * x * x + 1) / (x * x + 1)); }
    const A = Math.pow(10, g / 40), x2 = x * x;
    const num = (1 - A * x2) * (1 - A * x2) + 2 * A * x2, den = (A - x2) * (A - x2) + 2 * A * x2;
    return 10 * log10((A * A * num) / den);
  }
  /** Frequenzgang eines Bandes in dB */
  function bandDb(b, role, f) {
    if (!b || b.type === 'Off') return 0;
    const x = f / b.freq;
    switch (b.type) {
      case 'Bell':
      case 'Const Q': {
        if (Math.abs(b.gain) < 0.01) return 0;
        const A = Math.pow(10, b.gain / 40);
        const Q = b.type === 'Bell' ? b.q * Math.min(1.6, Math.max(0.55, 0.55 + Math.abs(b.gain) / 20)) : b.q;
        const t = (1 - x * x) * (1 - x * x);
        return 10 * log10((t + (x * A / Q) * (x * A / Q)) / (t + (x / (A * Q)) * (x / (A * Q))));
      }
      case 'Notch': {
        const t = (1 - x * x) * (1 - x * x);
        return Math.max(-40, 10 * log10(t / (t + (x / b.q) * (x / b.q)) + 1e-6));
      }
      case 'Filter': return Math.max(-80, role === 'high' ? lp(x, b.slope) : hp(x, b.slope));
      case 'Shelf': return role === 'high' ? highShelf(x, b.gain, b.slope) : lowShelf(x, b.gain, b.slope);
      default: return 0;
    }
  }
  /** Gesamtfrequenzgang eines Moduls (eq / filters / scf) */
  function modDb(mod, kind, f, ignoreOn) {
    if (!mod || (!mod.on && !ignoreOn)) return 0;
    const roles = ROLES[kind];
    let s = 0;
    for (let i = 0; i < mod.b.length; i++) s += bandDb(mod.b[i], roles[i], f);
    return s;
  }
  function curve(mod, kind) { return FREQS.map((f) => modDb(mod, kind, f, true)); }

  /* ---------- Dynamik ---------- */
  function compStatic(x, p) {
    const W = p.knee === 'Soft' ? 10 : 0, d = x - p.thr;
    let y;
    if (W > 0 && 2 * Math.abs(d) <= W) y = x + (1 / p.ratio - 1) * Math.pow(d + W / 2, 2) / (2 * W);
    else if (d <= 0) y = x;
    else y = p.thr + d / p.ratio;
    return y;
  }
  /** statische Kennlinie: Ausgang (dB) für Eingang x (dB) */
  function dynOut(kind, p, x) {
    switch (kind) {
      case 'gate': return x < p.thr ? Math.max(x + p.floor, -140) : x;
      case 'exp': {
        if (x >= p.thr) return x;
        const y = p.thr + (x - p.thr) / p.ratio;
        return Math.max(y, x + p.floor);
      }
      case 'comp': return compStatic(x, p) + p.makeup;
      case 'lim': {
        if (p.knee === 'Soft') return compStatic(x, { thr: p.thr - 1, ratio: 30, knee: 'Soft' });
        return Math.min(x, p.thr);
      }
      case 'deess': return x > p.thr ? Math.max(x + p.range, p.thr + (x - p.thr) * 0.4) : x;
      default: return x;
    }
  }
  /** Ziel-Gain-Reduction (positiv, dB) für Pegel x */
  function targetGr(kind, p, x) {
    switch (kind) {
      case 'comp': return Math.max(0, x - compStatic(x, p));
      case 'lim': return Math.max(0, x - dynOut('lim', p, x));
      case 'exp': return Math.max(0, x - dynOut('exp', p, x));
      default: return 0;
    }
  }

  return { FREQS, ROLES, TYPE_OPTS, bandDb, modDb, curve, dynOut, targetGr, compStatic };
})();
