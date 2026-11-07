'use strict';
/* =====================================================================
   Metering 1–4 und Main Faders
   ===================================================================== */
(() => {
  const { h } = U;
  const M = () => App.sys.mixer;
  const SETS = {
    'metering-1': { title: 'Metering 1', ids: () => Model.chList(M(), 'AUX').slice(0, 24).map((c) => c.id) },
    'metering-2': { title: 'Metering 2', ids: () => [...Model.chList(M(), 'GRP').slice(0, 16), ...Model.chList(M(), 'SUM').slice(0, 8)].map((c) => c.id) },
    'metering-3': { title: 'Metering 3', ids: () => Model.chList(M(), 'INP').slice(0, 24).map((c) => c.id) },
    'metering-4': { title: 'Metering 4', ids: () => Model.chList(M(), 'INP').slice(24, 48).map((c) => c.id) },
  };
  for (const id in SETS) {
    Pages[id] = {
      title: SETS[id].title,
      render(root) {
        const grid = h('div', { class: 'mt-grid' });
        let key = '';
        UI.bind(() => {
          const ids = SETS[id].ids();
          const k = ids.join(',') + ids.map((x) => M().channels[x].label + M().channels[x].fmt).join(',');
          if (k === key) return; key = k;
          grid.textContent = '';
          for (let i = 0; i < 24; i++) {
            const cid = ids[i];
            const c = cid ? M().channels[cid] : null;
            const cell = h('div', { class: 'mt-cell t-' + (c ? Model.TYPE_INFO[c.type].tint : 'none') });
            if (c) {
              cell.append(h('div', { class: 'mt-m' }, W.chMeter(() => cid, { scale: 'full' })), h('div', { class: 'mt-l' }, c.label || Model.chName(c)));
              cell.addEventListener('click', () => App.setAccess(cid));
              cell.dataset.tip = Model.chName(c) + ' – Rechtsklick: Meter Pick-up';
            } else cell.append(h('div', { class: 'mt-m' }), h('div', { class: 'mt-l' }, ''));
            grid.append(cell);
          }
        });
        root.append(grid);
      },
    };
  }

  /* ---------------- Main Faders (Channel Display) ---------------- */
  Pages['main-faders'] = {
    title: 'Main Faders',
    render(root) {
      const wrap = h('div', { class: 'mf' });
      const P = Model.PRODUCTS[App.product];
      for (let i = 0; i < P.main; i++) {
        const si = P.strips + i;
        const id = () => AccessAssign.chOnStrip(si);
        const ch = () => (id() ? M().channels[id()] : null);
        const dyn = h('div', { class: 'mf-dyn' }, ...['gate', 'exp', 'comp', 'lim'].map((k) => {
          const b = h('div', { class: 'mf-d' }, { gate: 'G', exp: 'E', comp: 'C', lim: 'L' }[k]);
          UI.bind(() => { const c = ch(); b.classList.toggle('on', !!(c && c[k].on)); });
          const api = { el: b, update() { const c = ch(); b.classList.toggle('gr', !!(c && c[k].on && Engine.gr(c.id)[k] > 1)); } };
          W.meters.add(api);
          return b;
        }));
        const lvl = h('div', { class: 'mf-lvl' });
        const lbl = h('div', { class: 'mf-lbl' });
        const col = h('div', { class: 'mf-col' },
          h('div', { class: 'mf-h' }, 'Main ' + (i + 1)), lbl,
          h('div', { class: 'mf-eq' }, W.thumbEq(ch, 'eq')), dyn,
          h('div', { class: 'mf-pan' }, W.panGraph(ch)),
          h('div', { class: 'mf-meter' }, W.chMeter(() => id(), { scale: 'compact' })), lvl);
        UI.bind(() => {
          const c = ch();
          const t = c ? Model.TYPE_INFO[c.type].tint : 'none';
          col.className = 'mf-col t-' + t + (c && App.ach() && App.ach().id === c.id ? ' acc' : '');
          lbl.textContent = c ? c.label || Model.chName(c) : '';
          lvl.textContent = c ? (c.fader.mute ? 'MUTE  ' : '') + U.fmtDb(c.fader.level) : '';
          lvl.classList.toggle('mute', !!(c && c.fader.mute));
        });
        col.addEventListener('click', () => { if (id()) App.setAccess(id()); });
        wrap.append(col);
      }
      root.append(wrap);
    },
  };
})();
