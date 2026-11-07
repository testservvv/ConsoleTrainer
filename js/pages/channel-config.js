'use strict';
/* =====================================================================
   Channel Config: Signalfluss & Format des Kanals in Access
   ===================================================================== */
(() => {
  const { h } = U;
  const C = () => App.ach();
  let selIdx = -1;
  const COLORS = { filters: 'blue', eq: 'blue', insert: 'white', gate: 'pink', exp: 'pink', comp: 'pink', lim: 'pink', deess: 'pink', delay: 'white', digamp: 'white' };

  Pages['channel-config'] = {
    title: 'Channel Config',
    render(root) {
      const flow = h('div', { class: 'cc-flow' });
      let key = '';
      UI.bind(() => {
        const c = C();
        if (!c) return;
        const k = c.id + '|' + c.order.join(',') + '|' + selIdx + '|' + c.order.map((m) => c[m].on).join(',') + c.meterPick + c.dout.pick + c.fmt;
        if (k === key) return;
        key = k;
        flow.textContent = '';
        const block = (label, cls, on, extra) => h('div', { class: 'cc-blk ' + (cls || '') + (on ? ' on' : '') }, h('div', { class: 'cc-name' }, label), extra || null);
        const arrow = () => h('div', { class: 'cc-arr' }, U.icon('sright'));
        const inName = c.type === 'INP' ? 'Input' : 'Bus In';
        flow.append(block(inName, 'fixed white', true, h('div', { class: 'cc-sub' }, c.type === 'INP' ? (c.input.mode === 'source' ? 'Source / InMix' : 'InMix') : 'Summe')));
        if (c.meterPick === 'Input') flow.append(h('div', { class: 'cc-mk' }, 'Meter'));
        if (c.dout.pick === 'Input' && c.type === 'INP') flow.append(h('div', { class: 'cc-mk dout' }, 'D.Out'));
        c.order.forEach((m, i) => {
          flow.append(arrow());
          const b = block(Model.MODULE_NAMES[m], 'mod c-' + COLORS[m] + (i === selIdx ? ' sel' : ''), c[m].on, h('div', { class: 'cc-sub' }, c[m].on ? 'on' : 'off'));
          b.addEventListener('click', () => { selIdx = i === selIdx ? -1 : i; UI.changed(true); });
          b.addEventListener('dblclick', () => { MainDisplay.ui.mod = ['filters', 'eq', 'gate', 'exp', 'comp', 'lim', 'deess'].includes(m) ? m : MainDisplay.ui.mod; Shell.go('main-display'); });
          flow.append(b);
        });
        if (c.meterPick === 'Pre Fader') flow.append(h('div', { class: 'cc-mk' }, 'Meter'));
        if (c.dout.pick === 'Pre Fader' && c.type === 'INP') flow.append(h('div', { class: 'cc-mk dout' }, 'D.Out'));
        flow.append(arrow(), block('Fader', 'fixed white', true, h('div', { class: 'cc-sub' }, U.fmtDb(c.fader.level))));
        if (c.meterPick === 'Post Fader') flow.append(h('div', { class: 'cc-mk' }, 'Meter'));
        if (c.dout.pick === 'Post Fader' && c.type === 'INP') flow.append(h('div', { class: 'cc-mk dout' }, 'D.Out'));
        flow.append(arrow(), block('Pan', 'fixed yellow', c.pan.on), arrow(), block('Buses', 'fixed', true, h('div', { class: 'cc-sub' }, [c.grp.length ? 'GRP ' + c.grp.join(',') : '', c.sum.length ? 'SUM ' + c.sum.join(',') : ''].filter(Boolean).join(' · ') || '–')));
      });
      const move = (d) => {
        const c = C();
        if (selIdx < 0) { UI.msg('Bitte zuerst ein Modul im Signalfluss anklicken.'); return; }
        const j = selIdx + d;
        if (j < 0 || j >= c.order.length) return;
        [c.order[selIdx], c.order[j]] = [c.order[j], c.order[selIdx]];
        selIdx = j;
        Ops.touch(c, 'order');
      };
      const fmtBtns = ['mono', 'stereo', '5.1'].map((f) => UI.btn(f === 'mono' ? 'Mono' : f === 'stereo' ? 'Stereo' : '5.1 Surround', {
        on: () => C().fmt === f, onCls: 'on-blue', dis: () => C().type === 'VCA',
        click: () => {
          const c = C();
          if (c.fmt === f) return;
          UI.confirm(`Change the format of ${Model.chName(c)} to ${f}?\n\nDie Eingangs-Verbindungen des Kanals werden dabei getrennt.`, () => {
            const m = App.sys.mixer;
            for (const k of Object.keys(m.conn)) if (k.startsWith(`dsp:${c.id}:in:`) || m.conn[k].startsWith(`dsp:${c.id}:`)) delete m.conn[k];
            c.fmt = f;
            UI.changed();
          });
        },
      }));
      root.append(h('div', { class: 'cc' },
        h('div', { class: 'panel cc-top' },
          h('div', { class: 'cc-title' }, UI.bindText ? null : null, (() => { const t = h('div', { class: 'cc-ch' }); UI.bind(() => { const c = C(); t.textContent = c ? `${Model.chName(c)}   ${c.label}` : ''; }); return t; })()),
          h('div', { class: 'cc-row' }, h('div', { class: 'plbl' }, 'Channel Format'), ...fmtBtns),
          h('div', { class: 'cc-row' }, h('div', { class: 'plbl' }, 'Meter Pick-up'), UI.dropdown({ options: ['Input', 'Pre Fader', 'Post Fader'], get: () => C().meterPick, set: (v) => { C().meterPick = v; } })),
          h('div', { class: 'cc-row' }, h('div', { class: 'plbl' }, 'Direct Out Pick-up'), UI.dropdown({ options: ['Input', 'Pre Fader', 'Post Fader'], get: () => C().dout.pick, set: (v) => { C().dout.pick = v; }, dis: () => C().type !== 'INP' }))),
        h('div', { class: 'panel cc-main' }, UI.sect('Channel Signal Flow'), h('div', { class: 'scroll cc-scroll' }, flow),
          h('div', { class: 'cc-row' },
            UI.btn('Move Left', { ico: 'sleft', click: () => move(-1), dis: () => selIdx <= 0 }),
            UI.btn('Move Right', { ico: 'sright', click: () => move(1), dis: () => selIdx < 0 || selIdx >= C().order.length - 1 }),
            UI.btn('Default Order', { click: () => { C().order = U.clone(Model.ORDER_DEFAULT); selIdx = -1; } })),
          h('div', { class: 'hint' }, 'Die Reihenfolge der DSP-Module bestimmt den Signalweg im Kanal (z. B. Kompressor vor oder nach dem EQ). Modul anklicken und mit „Move Left/Right“ verschieben – die Pegelsimulation rechnet in genau dieser Reihenfolge. Doppelklick öffnet das Modul im Main Display.'))));
    },
  };
})();
