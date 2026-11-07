'use strict';
/* =====================================================================
   UI-Grundbausteine: Bindungen, Buttons, Wertefelder, Dropdowns,
   Menüs, Kontextmenüs, schwebende Fenster, Dialoge, Tooltips.
   ===================================================================== */
const UI = (() => {
  const { h, icon } = U;
  const scopes = new Map([['global', new Set()], ['page', new Set()]]);
  let cur = 'page';
  let scheduled = false;

  function safe(fn) { try { fn(); } catch (e) { console.error(e); } }
  function bind(fn) { if (!scopes.has(cur)) scopes.set(cur, new Set()); scopes.get(cur).add(fn); safe(fn); return fn; }
  function inScope(name, build) { const prev = cur; cur = name; try { return build(); } finally { cur = prev; } }
  function clearScope(name) { scopes.set(name, new Set()); }
  function dropScope(name) { scopes.delete(name); }
  function refresh() {
    scheduled = false;
    for (const set of scopes.values()) for (const f of set) safe(f);
    if (typeof Help !== 'undefined') safe(() => Help.check());
  }
  /** Zustand geändert → Anzeige aktualisieren + speichern */
  function changed(noSave) {
    if (!scheduled) { scheduled = true; requestAnimationFrame(refresh); }
    if (!noSave && typeof App !== 'undefined') App.dirty();
  }

  /* ---------------- Koordinaten (skaliertes App-Fenster) ---------------- */
  function rectApp(el) {
    const r = el.getBoundingClientRect(), a = App.root.getBoundingClientRect();
    return { x: (r.left - a.left) / App.scale, y: (r.top - a.top) / App.scale, w: r.width / App.scale, h: r.height / App.scale };
  }
  function ptApp(cx, cy) { const a = App.root.getBoundingClientRect(); return { x: (cx - a.left) / App.scale, y: (cy - a.top) / App.scale }; }

  /* ---------------- Buttons ---------------- */
  function setContent(el, label, ico) {
    el.textContent = '';
    if (ico) el.append(icon(ico));
    if (label instanceof Node) el.append(label);
    else if (label != null && label !== '') el.append(h('span', { class: 'bl' }, label));
  }
  /**
   * btn(label, {click, on:()=>bool, onCls:'on-blue', st:()=>cls, dis:()=>bool, text:()=>str, ico, cls, tip, repeat, ctx})
   */
  function btn(label, o = {}) {
    const el = h('div', { class: 'btn ' + (o.cls || '') });
    setContent(el, label, o.ico);
    if (o.tip) el.dataset.tip = o.tip;
    let lastSt = '';
    if (o.on || o.dis || o.text || o.st) {
      bind(() => {
        if (o.text) { const t = o.text(); if (el._t !== t) { el._t = t; setContent(el, t, o.ico); } }
        if (o.on) el.classList.toggle(o.onCls || 'on-white', !!o.on());
        if (o.st) { const s = o.st() || ''; if (s !== lastSt) { if (lastSt) el.classList.remove(...lastSt.split(' ')); if (s) el.classList.add(...s.split(' ')); lastSt = s; } }
        if (o.dis) el.classList.toggle('dis', !!o.dis());
      });
    }
    const fire = (e) => {
      if (el.classList.contains('dis')) return;
      o.click && o.click(e);
      changed();
    };
    if (o.repeat) {
      let t1 = null, t2 = null;
      const stop = () => { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; };
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        fire(e);
        t1 = setTimeout(() => { t2 = setInterval(() => fire(e), 55); }, 380);
      });
      el.addEventListener('pointerup', stop);
      el.addEventListener('pointerleave', stop);
    } else if (o.click) {
      el.addEventListener('click', fire);
    }
    if (o.ctx) el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!el.classList.contains('dis')) o.ctx(e); });
    return el;
  }

  /* ---------------- Schrittweiten ---------------- */
  const STEPS = {
    db: (v, d, f) => Math.round((v + d * (f ? 0.05 : 0.25)) * 100) / 100,
    fader: (v, d, f) => {
      if (v <= -127.9) return d > 0 ? -90 : -128;
      if (v <= -90 && d < 0) return -128;
      const s = v < -60 ? 2 : f ? 0.05 : 0.25;
      return Math.round((v + d * s) * 100) / 100;
    },
    hz: (v, d, f) => { const n = v * Math.pow(2, d / (f ? 96 : 24)); return n < 100 ? Math.round(n * 10) / 10 : Math.round(n); },
    q: (v, d) => { const n = v * Math.pow(1.08, d); return n < 10 ? Math.round(n * 10) / 10 : Math.round(n); },
    ms: (v, d, f) => {
      if (v < 1) return Math.round((v + d * (f ? 0.01 : 0.05)) * 100) / 100;
      const n = v * Math.pow(f ? 1.02 : 1.1, d);
      return n < 10 ? Math.round(n * 100) / 100 : n < 100 ? Math.round(n * 10) / 10 : Math.round(n);
    },
    lin: (v, d) => Math.round((v + d * 0.1) * 100) / 100,
    pct: (v, d) => Math.round(v + d),
    int: (v, d) => Math.round(v + d),
    pan: (v, d, f) => Math.round(v + d * (f ? 1 : 2)),
    ratio: (v, d) => {
      if (v < 1 || (v === 1 && d < 0)) return Math.round((v + d * 0.05) * 100) / 100;
      const s = v < 2 || (v === 2 && d < 0) ? 0.1 : v < 4 || (v === 4 && d < 0) ? 0.25 : 0.5;
      return Math.round((v + d * s) * 100) / 100;
    },
    delay: (v, d, f) => Math.round((v + d * (f ? 0.01 : v < 10 ? 0.1 : 1)) * 100) / 100,
  };
  const FMTS = { db: U.fmtDb, fader: U.fmtDb, hz: U.fmtHz, q: U.fmtQ, ms: U.fmtMs, pct: U.fmtPct, ratio: U.fmtRatio, pan: U.fmtPan, int: (v) => String(v), lin: (v) => v.toFixed(2), delay: (v) => v.toFixed(2) };
  function parseVal(str, kind) {
    let s = String(str).trim().toLowerCase().replace(',', '.');
    let mul = 1;
    if (/k(hz)?$/.test(s)) { mul = 1000; s = s.replace(/k(hz)?$/, ''); }
    else if (/s$/.test(s) && !/ms$/.test(s) && kind === 'ms') { mul = 1000; s = s.replace(/s$/, ''); }
    if (kind === 'pan') { const mm = /^([lr])\s*(\d+)/.exec(s); if (mm) return (mm[1] === 'l' ? -1 : 1) * parseFloat(mm[2]); if (s === 'c') return 0; }
    const v = parseFloat(s.replace(/[^0-9.+-]/g, ''));
    return isNaN(v) ? null : v * mul;
  }

  /**
   * Wertefeld mit – / + :
   * param({label, get, set, kind:'db'|..., min, max, dis, fmt, nobtn, cls})
   */
  function param(o) {
    const kind = o.kind || 'db';
    const fmt = o.fmt || FMTS[kind] || ((v) => String(v));
    const step = o.step || STEPS[kind] || STEPS.db;
    const vf = h('div', { class: 'vf', tabindex: '0' });
    const dis = () => (o.dis ? !!o.dis() : false);
    const adj = (d, fine) => {
      if (dis()) return;
      let v = step(o.get(), d, fine);
      v = U.clamp(v, o.min != null ? o.min : -1e9, o.max != null ? o.max : 1e9);
      o.set(v);
      changed();
    };
    let editing = null;
    const startEdit = (initial) => {
      if (dis() || editing) return;
      editing = h('input', { class: 'vf-in', value: initial != null ? initial : fmt(o.get()) });
      vf.textContent = '';
      vf.append(editing);
      editing.focus();
      if (initial == null) editing.select();
      else editing.setSelectionRange(editing.value.length, editing.value.length);
      const done = (ok) => {
        if (!editing) return;
        const val = editing.value;
        editing = null;
        if (ok) { const v = parseVal(val, kind); if (v != null) { o.set(U.clamp(v, o.min != null ? o.min : -1e9, o.max != null ? o.max : 1e9)); } }
        vf.textContent = fmt(o.get());
        changed();
        vf.focus();
      };
      editing.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
      editing.addEventListener('blur', () => done(true));
    };
    vf.addEventListener('wheel', (e) => { e.preventDefault(); adj(e.deltaY < 0 ? 1 : -1, e.shiftKey); }, { passive: false });
    vf.addEventListener('dblclick', () => startEdit());
    vf.addEventListener('keydown', (e) => {
      if (editing) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); adj(1, e.shiftKey); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); adj(-1, e.shiftKey); }
      else if (e.key === 'PageUp') { e.preventDefault(); for (let i = 0; i < 8; i++) adj(1); }
      else if (e.key === 'PageDown') { e.preventDefault(); for (let i = 0; i < 8; i++) adj(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); startEdit(); }
      else if (/^[0-9.\-+,]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); startEdit(e.key); }
    });
    bind(() => {
      if (!editing) { const t = fmt(o.get()); if (vf._t !== t) { vf._t = t; vf.textContent = t; } }
      const d = dis();
      vf.classList.toggle('dis', d);
      vf.tabIndex = d ? -1 : 0;
      if (o.cls) vf.classList.toggle(o.cls, !!(o.clsOn && o.clsOn()));
    });
    const minus = btn('', { ico: 'minus', cls: 'sq', repeat: true, click: (e) => adj(-1, e.shiftKey), dis });
    const plus = btn('', { ico: 'plus', cls: 'sq', repeat: true, click: (e) => adj(1, e.shiftKey), dis });
    const row = h('div', { class: 'prow' + (o.label ? '' : ' nolbl') + (o.nobtn ? ' nobtn' : '') + (o.rowCls ? ' ' + o.rowCls : '') });
    if (o.label) {
      const lb = h('div', { class: 'plbl' }, o.label);
      bind(() => lb.classList.toggle('dis', dis()));
      row.append(lb);
    }
    row.append(vf);
    if (!o.nobtn) row.append(minus, plus);
    row.vf = vf;
    return row;
  }

  /* ---------------- Dropdown ---------------- */
  function dropdown(o) {
    const val = h('span', { class: 'dd-v' });
    const el = h('div', { class: 'dd ' + (o.cls || '') }, val, icon('down', 'chev'));
    if (o.tip) el.dataset.tip = o.tip;
    const opts = () => (typeof o.options === 'function' ? o.options() : o.options).map((x) => (typeof x === 'object' ? x : { v: x, label: String(x) }));
    bind(() => {
      const v = o.get();
      const opt = opts().find((x) => x.v === v);
      const t = o.text ? o.text(v) : opt ? opt.label : (v == null ? '' : String(v));
      if (val._t !== t) { val._t = t; val.textContent = t; }
      el.classList.toggle('dis', !!(o.dis && o.dis()));
      if (o.st) { const s = o.st(); el.dataset.st = s || ''; }
    });
    el.addEventListener('click', () => {
      if (el.classList.contains('dis')) return;
      const r = rectApp(el);
      menu({ x: r.x, y: r.y + r.h + 4, minW: r.w }, opts().map((x) => ({ label: x.label, check: x.v === o.get(), dis: x.dis, action: () => { o.set(x.v); changed(); } })));
    });
    return el;
  }

  /* ---------------- Menüs ---------------- */
  const menuStack = [];
  let catcher = null;
  function closeMenus(level = 0) {
    while (menuStack.length > level) { const m = menuStack.pop(); m.remove(); }
    if (menuStack.length === 0 && catcher) { catcher.remove(); catcher = null; document.querySelectorAll('.mb-item.open').forEach((x) => x.classList.remove('open')); }
  }
  /** pos: {x,y,minW, alignRight} in App-Koordinaten; items: [{label, sc, sub, action, dis, check, sep, hint}] */
  function menu(pos, items, level = 0, cls) {
    closeMenus(level);
    if (!catcher) {
      catcher = h('div', { class: 'menu-catcher' });
      catcher.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); closeMenus(0); });
      catcher.addEventListener('contextmenu', (e) => { e.preventDefault(); closeMenus(0); });
      App.layer.append(catcher);
    }
    const el = h('div', { class: 'menu ' + (cls || '') });
    if (pos.minW) el.style.minWidth = pos.minW + 'px';
    for (const it of items) {
      if (it.sep) { el.append(h('div', { class: 'sep' })); continue; }
      if (it.head) { el.append(h('div', { class: 'mhead' }, it.head)); continue; }
      const row = h('div', { class: 'mi' + (it.dis ? ' dis' : '') });
      if (it.check !== undefined) row.append(h('span', { class: 'mchk' + (it.check ? ' on' : '') }, it.check ? icon('check') : null));
      row.append(h('span', { class: 'ml' }, it.label));
      if (it.sc) row.append(h('span', { class: 'sc' }, it.sc));
      if (it.sub) row.append(icon('right', 'marrow'));
      row.addEventListener('mouseenter', () => {
        el.querySelectorAll('.mi.hl').forEach((x) => x.classList.remove('hl'));
        row.classList.add('hl');
        if (it.sub && !it.dis) { const r = rectApp(row); menu({ x: r.x + r.w + 6, y: r.y - 6 }, it.sub, level + 1); }
        else closeMenus(level + 1);
      });
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        if (it.dis) return;
        if (it.sub) { const r = rectApp(row); menu({ x: r.x + r.w + 6, y: r.y - 6 }, it.sub, level + 1); return; }
        closeMenus(0);
        if (it.action) it.action();
        changed();
      });
      el.append(row);
    }
    App.layer.append(el);
    menuStack.push(el);
    // Position einpassen
    const W = 1920, H = 1080;
    const w = el.offsetWidth, hh = el.offsetHeight;
    let x = pos.alignRight ? pos.x - w : pos.x, y = pos.y;
    if (x + w > W - 4) x = level > 0 ? pos.x - w - (pos.w || 0) - 12 : W - w - 4;
    if (y + hh > H - 4) y = Math.max(4, H - hh - 4);
    el.style.left = Math.max(4, x) + 'px';
    el.style.top = y + 'px';
    return el;
  }
  function ctx(e, items) { const p = ptApp(e.clientX, e.clientY); menu({ x: p.x, y: p.y }, items); }

  /* ---------------- Schwebende Fenster ---------------- */
  const wins = new Map();
  let zTop = 600;
  function fwin(o) {
    if (o.id && wins.has(o.id)) { const w = wins.get(o.id); w.el.style.zIndex = ++zTop; return w; }
    const id = o.id || 'w' + Math.random().toString(36).slice(2);
    const scope = 'win:' + id;
    let bg = null;
    if (o.modal) { bg = h('div', { class: 'modal-bg' }); App.layer.append(bg); }
    const close = () => {
      if (!wins.has(id)) return;
      wins.delete(id);
      el.remove(); if (bg) bg.remove();
      dropScope(scope);
      if (o.onClose) o.onClose();
      changed(true);
    };
    const title = h('div', { class: 'fwin-title' }, h('span', {}, o.title || ''));
    if (!o.noClose) title.append(h('div', { class: 'fwin-x', onclick: close }, icon('close')));
    const body = h('div', { class: 'fwin-body' });
    const el = h('div', { class: 'fwin ' + (o.cls || '') }, title, body);
    el.style.zIndex = o.modal ? 950 : ++zTop;
    if (o.w) el.style.width = o.w + 'px';
    if (o.h) el.style.height = o.h + 'px';
    App.layer.append(el);
    const api = { id, el, body, close, scope };
    wins.set(id, api);
    inScope(scope, () => { const c = o.build ? o.build(api) : o.body; if (c) U.append(body, [c]); });
    const w = el.offsetWidth, hh = el.offsetHeight;
    el.style.left = (o.x != null ? o.x : (1920 - w) / 2) + 'px';
    el.style.top = (o.y != null ? o.y : Math.max(40, (1080 - hh) / 2)) + 'px';
    // Ziehen am Titel
    title.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.fwin-x') || e.button !== 0) return;
      e.preventDefault();
      el.style.zIndex = o.modal ? 950 : ++zTop;
      const sx = e.clientX, sy = e.clientY, ox = parseFloat(el.style.left), oy = parseFloat(el.style.top);
      const mv = (ev) => {
        el.style.left = U.clamp(ox + (ev.clientX - sx) / App.scale, -w + 80, 1920 - 80) + 'px';
        el.style.top = U.clamp(oy + (ev.clientY - sy) / App.scale, 0, 1040) + 'px';
      };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });
    el.addEventListener('pointerdown', () => { if (!o.modal) el.style.zIndex = ++zTop; });
    changed(true);
    return api;
  }
  const isOpen = (id) => wins.has(id);
  function closeWin(id) { const w = wins.get(id); if (w) w.close(); }
  function topModal() { let best = null; for (const w of wins.values()) if (w.el.querySelector('.dlg')) best = w; return best; }

  /* ---------------- Dialoge ---------------- */
  function dialog(title, content, buttons, opt = {}) {
    return fwin({
      title, modal: true, w: opt.w || 560, cls: 'dlgwin',
      build: (win) => {
        const foot = h('div', { class: 'dlg-foot' });
        for (const b of buttons) {
          foot.append(btn(b.label, { cls: 'dlg-btn ' + (b.cls || ''), click: () => { if (b.action && b.action(win) === false) return; win.close(); } }));
        }
        return h('div', { class: 'dlg' }, content, foot);
      },
    });
  }
  function confirm(msg, onOk, opt = {}) {
    return dialog(opt.title || 'Confirm', h('div', { class: 'dlg-msg' }, msg), [{ label: opt.ok || 'OK', cls: 'primary', action: onOk }, { label: 'Cancel' }], opt);
  }
  function alert(msg, opt = {}) { return dialog(opt.title || 'Information', h('div', { class: 'dlg-msg' }, msg), [{ label: 'OK', cls: 'primary' }], opt); }
  function prompt(title, value, onOk, opt = {}) {
    const inp = h('input', { class: 'txt', value: value || '', maxlength: opt.max || 64 });
    const extra = opt.label ? h('div', { class: 'dlg-msg' }, opt.label) : null;
    const win = dialog(title, h('div', {}, extra, inp), [{ label: 'OK', cls: 'primary', action: () => onOk(inp.value.trim()) }, { label: 'Cancel' }], opt);
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { onOk(inp.value.trim()); win.close(); } if (e.key === 'Escape') win.close(); });
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
    return win;
  }
  /** Liste zum Auswählen (z. B. Preset laden) */
  function pick(title, items, onPick, opt = {}) {
    let sel = items.length ? 0 : -1;
    const list = h('div', { class: 'picklist' });
    const render = () => {
      list.textContent = '';
      if (!items.length) list.append(h('div', { class: 'empty' }, opt.empty || '(leer)'));
      items.forEach((it, i) => {
        const row = h('div', { class: 'pick' + (i === sel ? ' sel' : '') }, h('span', {}, it.label), it.sub ? h('span', { class: 'sub' }, it.sub) : null);
        row.addEventListener('click', () => { sel = i; render(); });
        row.addEventListener('dblclick', () => { onPick(items[i]); win.close(); });
        list.append(row);
      });
    };
    render();
    const win = dialog(title, list, [{ label: opt.ok || 'Load', cls: 'primary', action: () => { if (sel < 0) return false; onPick(items[sel]); } }, { label: 'Cancel' }], { w: opt.w || 620 });
    return win;
  }

  /* ---------------- Statusmeldungen & Fortschritt ---------------- */
  let msgTimer = null;
  const status = { text: '', prog: 0, busy: false };
  function msg(text, ms = 3500) {
    status.text = text;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { status.text = ''; changed(true); }, ms);
    changed(true);
  }
  function progress(text, seconds, done) {
    status.busy = true; status.text = text; status.prog = 0;
    const t0 = performance.now();
    const stepFn = () => {
      const p = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      status.prog = p;
      changed(true);
      if (p < 1) requestAnimationFrame(stepFn);
      else { status.busy = false; status.prog = 0; if (done) done(); msg(text.replace(/\.\.\.$/, '') + ' – done'); }
    };
    requestAnimationFrame(stepFn);
  }

  /* ---------------- Tooltips ---------------- */
  let tipEl = null, tipTimer = null;
  function initTips() {
    tipEl = h('div', { class: 'tip' });
    App.layer.append(tipEl);
    App.root.addEventListener('mouseover', (e) => {
      const t = e.target.closest('[data-tip]');
      clearTimeout(tipTimer);
      if (!t) { tipEl.style.display = 'none'; return; }
      tipTimer = setTimeout(() => {
        if (App.sys && App.sys.mixer.sys.tooltips === false && !t.closest('.fwin')) return;
        const txt = typeof t._tip === 'function' ? t._tip() : t.dataset.tip;
        if (!txt) return;
        tipEl.textContent = txt;
        tipEl.style.display = 'block';
        const r = rectApp(t);
        const w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
        let x = r.x + r.w / 2 - w / 2, y = r.y - hh - 8;
        if (y < 4) y = r.y + r.h + 8;
        tipEl.style.left = U.clamp(x, 4, 1916 - w) + 'px';
        tipEl.style.top = y + 'px';
      }, 450);
    });
    App.root.addEventListener('pointerdown', () => { clearTimeout(tipTimer); tipEl.style.display = 'none'; });
  }

  /* ---------------- Sonstiges ---------------- */
  /** Abschnittsüberschrift mit Linien links/rechts */
  const sect = (title) => h('div', { class: 'sect' }, h('span', {}, title));
  /** Textfeld, das bei Klick editierbar wird */
  function editText(o) {
    const el = h('div', { class: 'etxt ' + (o.cls || '') });
    let ed = null;
    bind(() => { if (!ed) { const t = o.get() || o.placeholder || ''; if (el._t !== t) { el._t = t; el.textContent = t; } el.classList.toggle('ph', !o.get()); } });
    el.addEventListener(o.dbl ? 'dblclick' : 'click', (e) => {
      if (ed || (o.dis && o.dis())) return;
      e.stopPropagation();
      ed = h('input', { class: 'etxt-in', value: o.get() || '', maxlength: o.max || 32 });
      el.textContent = ''; el.append(ed); ed.focus(); ed.select();
      const done = (ok) => { if (!ed) return; const v = ed.value; ed = null; if (ok) o.set(v.trim()); el._t = null; changed(); };
      ed.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); });
      ed.addEventListener('blur', () => done(true));
      ed.addEventListener('click', (ev) => ev.stopPropagation());
    });
    return el;
  }
  /** Canvas mit automatischer Größe/Schärfe; draw(ctx,w,h) */
  function canvas(cls, draw, key) {
    const c = h('canvas', { class: cls || '' });
    let last = '';
    bind(() => {
      const w = c.clientWidth, hh = c.clientHeight;
      if (!w || !hh) { requestAnimationFrame(() => changed(true)); return; }
      const k = (key ? key() : '') + '|' + w + 'x' + hh + '|' + App.scale;
      if (k === last && !c._force) return;
      last = k; c._force = false;
      const dpr = (window.devicePixelRatio || 1) * App.scale;
      c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr);
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, hh);
      draw(g, w, hh);
    });
    return c;
  }

  return { bind, inScope, clearScope, dropScope, refresh, changed, rectApp, ptApp, btn, param, dropdown, menu, ctx, closeMenus, fwin, isOpen, closeWin, topModal, dialog, confirm, alert, prompt, pick, msg, progress, status, initTips, sect, editText, canvas, STEPS, FMTS, parseVal, get menuOpen() { return menuStack.length > 0; } };
})();
