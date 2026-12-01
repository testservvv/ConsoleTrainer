'use strict';
/* =====================================================================
   Strip Assign: virtuelle Faderstreifen der Konsole
   ===================================================================== */
(() => {
  const { h } = U;
  const M = () => App.sys.mixer;
  function strip(i) {
    const P = Model.PRODUCTS[App.product];
    const id = () => AccessAssign.chOnStrip(i);
    const ch = () => { const x = id(); return x ? M().channels[x] : null; };
    const head = h('div', { class: 'st-head' }, i < P.strips ? `Strip ${i + 1}` : `Main ${i - P.strips + 1}`);
    const meter = h('div', { class: 'st-meter' }, W.chMeter(() => id(), { scale: 'compact' }));
    const flip = UI.btn('Flip', { cls: 'small', on: () => (M().desk.layer[i] || 0) === 1, click: () => { M().desk.layer[i] = M().desk.layer[i] ? 0 : 1; } });
    const sel = UI.btn('Sel', { cls: 'small', st: () => AccessAssign.selState(i), click: () => AccessAssign.selPress(i) });
    const mute = UI.btn('Mute', { cls: 'small mute', on: () => !!(ch() && ch().fader.mute), onCls: 'on-red', dis: () => !ch(), click: () => Ops.setMute(ch(), !ch().fader.mute) });
    const db = UI.param({ kind: 'fader', get: () => (ch() ? ch().fader.level : -128), set: (v) => ch() && Ops.setLevel(ch(), v), min: -128, max: 15, nobtn: true, dis: () => !ch() });
    db.classList.add('st-db');
    const fd = W.fader({ get: () => (ch() ? ch().fader.level : -128), set: (v) => ch() && Ops.setLevel(ch(), v), dis: () => !ch(), capH: 40, cls: 'st-fader' });
    const label = h('div', { class: 'st-label' });
    const el = h('div', { class: 'strip' }, head, meter, flip, sel, mute, db, fd, label);
    UI.bind(() => {
      const c = ch();
      const t = c ? Model.TYPE_INFO[c.type].tint : 'none';
      if (el._t !== t) { el.classList.remove('t-' + el._t); el.classList.add('t-' + t); el._t = t; }
      const l = AccessAssign.stripLabel(id());
      if (label.textContent !== l) label.textContent = l;
      db.vf.style.visibility = c ? '' : 'hidden';
      label.classList.toggle('acc', !!(c && App.ach() && App.ach().id === c.id));
      label.style.boxShadow = c && c.color ? `inset 0 3px 0 ${c.color}` : '';
    });
    label.addEventListener('click', () => { const x = id(); if (x) App.setAccess(x); });
    return el;
  }
  Pages['strip-faders'] = {
    title: 'Strip Faders',
    render(root) {
      const wrap = h('div', { class: 'sa scroll' });
      for (let i = 0; i < AccessAssign.total(); i++) wrap.append(strip(i));
      const bar = h('div', { class: 'sa-bar' },
        h('span', { class: 'hint' }, 'Bank:'), (() => { const s = h('b', {}); UI.bind(() => { s.textContent = 'B' + (M().desk.bank + 1); }); return s; })(),
        h('span', { class: 'hint' }, ' · Sel = Kanal in Access holen · Window → Access/Assign (Strg+Q) für Bank/Layer/Zuweisung · Rechtsklick auf Meter = Pick-up'));
      root.append(h('div', { class: 'sa-wrap' }, wrap, bar));
    },
  };
})();
