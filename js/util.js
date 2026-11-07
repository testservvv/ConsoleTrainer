'use strict';
/* =====================================================================
   Konsolen-Trainer – Hilfsfunktionen
   Inoffizieller Lern-Simulator. Eigener Code, keine Herstellerdateien.
   ===================================================================== */
const U = (() => {
  /** DOM-Element erzeugen: h('div', {class:'x', onclick:fn}, kinder...) */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    append(el, kids);
    return el;
  }
  function append(el, kids) {
    for (const kid of kids) {
      if (kid == null || kid === false) continue;
      if (Array.isArray(kid)) append(el, kid);
      else el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dbToLin = (db) => (db <= -127.9 ? 0 : Math.pow(10, db / 20));
  const linToDb = (l) => (l <= 1e-7 ? -140 : 20 * Math.log10(l));
  const dbToPow = (db) => (db <= -127.9 ? 0 : Math.pow(10, db / 10));
  const powToDb = (p) => (p <= 1e-14 ? -140 : 10 * Math.log10(p));
  const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));

  /* ---------- Zahlenformate (wie auf dem Konsolen-GUI) ---------- */
  function fmtDb(v) {
    if (v <= -127.9) return '-128.0dB';
    if (Math.abs(v) >= 100) return v.toFixed(1) + 'dB';
    return v.toFixed(2) + 'dB';
  }
  function fmtHz(v) {
    if (v < 100) return v.toFixed(1) + 'Hz';
    return Math.round(v) + 'Hz';
  }
  function fmtQ(v) { return v < 10 ? v.toFixed(1) : v.toFixed(0); }
  function fmtMs(v) {
    if (v >= 1000) return (v / 1000).toFixed(2) + 's';
    if (v >= 100) return Math.round(v) + 'ms';
    if (v >= 10) return v.toFixed(1) + 'ms';
    return v.toFixed(2) + 'ms';
  }
  const fmtPct = (v) => Math.round(v) + '%';
  const fmtRatio = (v) => (v < 1 ? v.toFixed(2) : v.toFixed(1)) + ':1';
  function fmtPan(v) {
    if (Math.abs(v) < 0.5) return 'C';
    return (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v));
  }
  function fmtFB(v) {
    if (Math.abs(v) < 0.5) return '0';
    return (v < 0 ? 'F' : 'R') + Math.round(Math.abs(v));
  }
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  /** Datumsformat JJ-MM-TT hh:mm:ss */
  function stamp(d = new Date()) {
    return `${pad(d.getFullYear() % 100)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }
  function fmtSize(bytes) {
    if (bytes > 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024).toFixed(1) + ' KB';
  }

  /* ---------- Minimal-Diff für kompakte Speicherung ---------- */
  function isObj(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
  function diff(obj, base) {
    if (obj === base) return undefined;
    if (!isObj(obj) || !isObj(base)) {
      if (Array.isArray(obj) && Array.isArray(base) && JSON.stringify(obj) === JSON.stringify(base)) return undefined;
      return clone(obj);
    }
    const out = {};
    let any = false;
    for (const k in obj) {
      const d = diff(obj[k], base[k]);
      if (d !== undefined) { out[k] = d; any = true; }
    }
    return any ? out : undefined;
  }
  function patch(base, d) {
    if (d === undefined) return clone(base);
    if (!isObj(d)) return clone(d);
    const out = isObj(base) ? clone(base) : {};
    for (const k in d) out[k] = isObj(base && base[k]) ? patch(base[k], d[k]) : clone(d[k]);
    return out;
  }

  /* ---------- Deterministisches Rauschen ---------- */
  function hash(n) {
    n = (n ^ 61) ^ (n >>> 16);
    n = n + (n << 3);
    n = n ^ (n >>> 4);
    n = Math.imul(n, 0x27d4eb2d);
    n = n ^ (n >>> 15);
    return (n >>> 0) / 4294967296;
  }
  /** geglättetes Werte-Rauschen 0..1 */
  function vnoise(t, seed) {
    const i = Math.floor(t), f = t - i;
    const a = hash((i * 7919 + seed * 104729) | 0), b = hash(((i + 1) * 7919 + seed * 104729) | 0);
    const s = f * f * (3 - 2 * f);
    return a + (b - a) * s;
  }

  /* ---------- Speicher ---------- */
  const store = {
    get(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } },
    del(key) { try { localStorage.removeItem(key); } catch (e) { /* egal */ } },
  };

  /** nächster freier Name nach Muster praefix0000 */
  function nextName(prefix, existing) {
    let n = 0;
    const set = new Set(existing);
    while (set.has(prefix + pad(n, 4))) n++;
    return prefix + pad(n, 4);
  }
  /** Kopie-Suffix (0001) wenn Name existiert */
  function uniqueCopyName(name, existing) {
    const set = new Set(existing);
    if (!set.has(name)) return name;
    let n = 1;
    while (set.has(`${name} (${pad(n, 4)})`)) n++;
    return `${name} (${pad(n, 4)})`;
  }

  /* ---------- Icons (eigene, schlichte Linien-Icons) ---------- */
  const I = {
    menu: '<svg width="20" height="16" viewBox="0 0 20 16"><path d="M1 2h18M1 8h18M1 14h18" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
    left: '<svg width="16" height="26" viewBox="0 0 16 26"><path d="M13 2 3 13l10 11" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg width="16" height="26" viewBox="0 0 16 26"><path d="M3 2l10 11L3 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sleft: '<svg width="10" height="16" viewBox="0 0 10 16"><path d="M8 1 2 8l6 7" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sright: '<svg width="10" height="16" viewBox="0 0 10 16"><path d="M2 1l6 7-6 7" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg width="16" height="10" viewBox="0 0 16 10"><path d="M1 2l7 6 7-6" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3 3 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    max: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M9 2h5v5M7 14H2V9M14 2 9 7M2 14l5-5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    minus: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 8h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    eq: '<svg width="20" height="16" viewBox="0 0 20 16"><path d="M1 12c3 0 3-9 6-9s3 11 6 11 3-6 6-6" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    filt: '<svg width="20" height="16" viewBox="0 0 20 16"><path d="M1 14C4 14 4 3 9 3h10" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    dyn: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M2 16 9 9l7-5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
    gate: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 16 7 9h0l9-7" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
    deess: '<svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M13 6.5c-1-1-5-1.5-5 1s5 1.5 5 4-4.5 2-5.5 1" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    pan: '<svg width="20" height="20" viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="10" cy="10" r="2.5" fill="currentColor"/></svg>',
    cam: '<svg width="22" height="16" viewBox="0 0 22 16"><rect x="1" y="3" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M15 7l5-3v8l-5-3" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
    star: '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M10 2l2.4 5.1 5.6.6-4.2 3.8 1.2 5.5L10 14.2 5 17l1.2-5.5L2 7.7l5.6-.6z" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    img: '<svg width="22" height="16" viewBox="0 0 22 16"><path d="M11 14 2 3M11 14l9-11" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
    amp: '<svg width="20" height="18" viewBox="0 0 20 18"><path d="M2 16V12M6 16V9M10 16V6M14 16V3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    clock: '<svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M10 5v5l3 2" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
    ins: '<svg width="22" height="18" viewBox="0 0 22 18"><path d="M2 5h6v8h6V5h6" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round"/><path d="M5 2v6M17 10v6" stroke="currentColor" stroke-width="1.5"/></svg>',
    dout: '<svg width="22" height="18" viewBox="0 0 22 18"><path d="M2 3v6h14M12 5l4 4-4 4" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 3v12" stroke="currentColor" stroke-width="1.5"/></svg>',
    phase: '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M3 14 13 2" stroke="currentColor" stroke-width="1.5"/></svg>',
    swap: '<svg width="20" height="16" viewBox="0 0 20 16"><path d="M2 4h14l-3-3M18 12H4l3 3" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ll: '<svg width="20" height="16" viewBox="0 0 20 16"><path d="M3 3l6 5-6 5M9 8h9" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    rr: '<svg width="20" height="16" viewBox="0 0 20 16"><path d="M17 3l-6 5 6 5M11 8H2" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    toggle: '<svg width="24" height="14" viewBox="0 0 24 14"><rect x="1" y="1" width="22" height="12" rx="6" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="16" cy="7" r="3.5" fill="currentColor"/></svg>',
    cloud: '<svg width="26" height="18" viewBox="0 0 26 18"><path d="M7 16h13a5 5 0 0 0 .5-10A7 7 0 0 0 7.2 6.5 4.8 4.8 0 0 0 7 16z" fill="currentColor"/></svg>',
    cloudOff: '<svg width="26" height="18" viewBox="0 0 26 18"><path d="M7 16h13a5 5 0 0 0 .5-10A7 7 0 0 0 7.2 6.5 4.8 4.8 0 0 0 7 16z" fill="currentColor" opacity=".55"/><path d="M4 2l18 15" stroke="#ff453a" stroke-width="2"/></svg>',
    core: '<svg width="24" height="18" viewBox="0 0 24 18"><path d="M2 17 10 2l3 6M9 17 15 6l7 11" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg>',
    plug: '<svg width="22" height="18" viewBox="0 0 22 18"><path d="M7 2v5M15 2v5M5 7h12v3a6 6 0 0 1-12 0zM11 16v2" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
    folder: '<svg width="16" height="14" viewBox="0 0 16 14"><path d="M1.5 2.5h4.5l1.5 1.5h7v8.5h-13z" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linejoin="round"/></svg>',
    file: '<svg width="14" height="16" viewBox="0 0 14 16"><path d="M2 1.5h7l3 3v10H2z M9 1.5v3h3" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linejoin="round"/></svg>',
    home: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 8 8 2.5 14 8M4 7v7h8V7" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linejoin="round"/></svg>',
    monitor: '<svg width="18" height="16" viewBox="0 0 18 16"><rect x="1.5" y="1.5" width="15" height="10" rx="1" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M6 15h6M9 11.5V15" stroke="currentColor" stroke-width="1.3"/></svg>',
    lock: '<svg width="12" height="14" viewBox="0 0 12 14"><rect x="1.5" y="6" width="9" height="7" rx="1" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M3.5 6V4a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    lockOn: '<svg width="12" height="14" viewBox="0 0 12 14"><rect x="1.5" y="6" width="9" height="7" rx="1" fill="currentColor"/><path d="M3.5 6V4a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5 6.5 12 13 4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    edit: '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 15l1-4 8-8 3 3-8 8zM11 4l3 3" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linejoin="round"/></svg>',
    discon: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M6 6l6 6M12 6l-6 6" stroke="currentColor" stroke-width="1.4"/></svg>',
    dots: '<svg width="18" height="6" viewBox="0 0 18 6"><circle cx="3" cy="3" r="1.8" fill="currentColor"/><circle cx="9" cy="3" r="1.8" fill="currentColor"/><circle cx="15" cy="3" r="1.8" fill="currentColor"/></svg>',
    err: '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.5" fill="#ff453a"/><path d="M8 4v5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11.8" r="1.1" fill="#fff"/></svg>',
    eye: '<svg width="20" height="14" viewBox="0 0 20 14"><path d="M1 7s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" stroke="currentColor" stroke-width="1.4" fill="none"/><circle cx="10" cy="7" r="2.6" fill="currentColor"/></svg>',
    help: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M6.6 7a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle cx="9" cy="13.6" r="1" fill="currentColor"/></svg>',
    /* eigenes Trainer-Logo (bewusst kein Herstellerlogo) */
    logo: '<svg width="44" height="44" viewBox="0 0 44 44"><rect x="6" y="9" width="4" height="26" rx="2" fill="#fff" opacity=".35"/><rect x="5" y="22" width="6" height="9" rx="1.5" fill="#fff"/><rect x="16" y="9" width="4" height="26" rx="2" fill="#fff" opacity=".35"/><rect x="15" y="13" width="6" height="9" rx="1.5" fill="#fff"/><rect x="26" y="9" width="4" height="26" rx="2" fill="#fff" opacity=".35"/><rect x="25" y="18" width="6" height="9" rx="1.5" fill="#fff"/><path d="M36 35V20M39.5 35V12" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  };
  function icon(name, cls) {
    const s = document.createElement('span');
    s.className = 'ico' + (cls ? ' ' + cls : '');
    s.innerHTML = I[name] || '';
    return s;
  }

  return { h, append, clamp, lerp, dbToLin, linToDb, dbToPow, powToDb, clone, fmtDb, fmtHz, fmtQ, fmtMs, fmtPct, fmtRatio, fmtPan, fmtFB, pad, stamp, fmtSize, diff, patch, isObj, hash, vnoise, store, nextName, uniqueCopyName, I, icon };
})();
