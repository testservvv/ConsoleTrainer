'use strict';
/* =====================================================================
   Buses: Bus Assign, Buses Reverse, Automix, VCA Map
   ===================================================================== */
(() => {
  const { h } = U;
  const M = () => App.sys.mixer;
  const C = () => App.ach();
  const busLabel = (b) => (b.label ? b.label : `${b.type} ${b.num}`);

  /* ---------------- Bus Assign ---------------- */
  Pages['bus-assign'] = {
    title: 'Bus Assign',
    render(root) {
      const grp = h('div', { class: 'ba-grid c4' });
      const aux = h('div', { class: 'ba-grid c4 aux' });
      const sum = h('div', { class: 'ba-grid c4' });
      let key = '';
      UI.bind(() => {
        const k = App.sys.id + JSON.stringify(App.sys.cfg) + Model.chList(M()).filter((c) => c.type !== 'INP').map((c) => c.label).join(',');
        if (k === key) return;
        key = k;
        grp.textContent = ''; aux.textContent = ''; sum.textContent = '';
        for (const b of Model.chList(M(), 'GRP')) grp.append(UI.btn('', { cls: 'ba-btn', text: () => busLabel(b), on: () => Ops.isAssigned(C(), b), onCls: 'on-yellow', dis: () => !Ops.canAssign(C(), 'GRP'), click: () => Ops.toggleAssign(C(), b) }));
        for (const b of Model.chList(M(), 'AUX')) {
          const S = () => C().aux[b.num] || { on: false, level: -128, pre: false };
          const cell = h('div', { class: 'ba-aux' },
            UI.btn('', { cls: 'ba-btn', text: () => busLabel(b), on: () => Ops.isAssigned(C(), b), onCls: 'on-green', dis: () => !Ops.canAssign(C(), 'AUX'), click: () => Ops.toggleAssign(C(), b), ctx: (e) => UI.ctx(e, [{ label: 'Pre Fader', check: S().pre, action: () => { const s = S(); s.pre = !s.pre; C().aux[b.num] = s; } }]) }),
            UI.param({ kind: 'fader', get: () => S().level, set: (v) => { const s = S(); s.level = v; C().aux[b.num] = s; }, min: -128, max: 15, dis: () => !Ops.canAssign(C(), 'AUX') }));
          const pre = h('div', { class: 'ba-pre' }, 'PRE');
          UI.bind(() => { pre.style.display = C() && C().aux[b.num] && C().aux[b.num].pre ? '' : 'none'; });
          cell.firstChild.append(pre);
          aux.append(cell);
        }
        for (const b of Model.chList(M(), 'SUM')) sum.append(UI.btn('', { cls: 'ba-btn', text: () => busLabel(b), on: () => Ops.isAssigned(C(), b), onCls: 'on-red', dis: () => !Ops.canAssign(C(), 'SUM'), click: () => Ops.toggleAssign(C(), b) }));
      });
      const foot = h('div', { class: 'ba-foot' });
      UI.bind(() => {
        const c = C();
        foot.textContent = '';
        foot.append('Assignments: ');
        if (!c) return;
        const vcas = c.vca.map((n) => M().channels['VCA' + n]).filter(Boolean);
        if (!vcas.length) foot.append(h('span', { class: 'hint' }, '– (keine VCA-Zuordnung)'));
        for (const v of vcas) foot.append(h('span', { class: 'ba-tag' }, v.label || Model.chName(v)));
        if (c.type === 'VCA' || c.type === 'SUM' || c.type === 'AUX') foot.append(h('span', { class: 'hint' }, `  · ${Model.chName(c)} ist ein Bus – Zuweisungen an Busse sind hier nicht möglich. Tipp: Buses Reverse zeigt, was auf diesen Bus geroutet ist.`));
      });
      root.append(h('div', { class: 'ba' },
        h('div', { class: 'panel ba-col' }, UI.sect('Group'), h('div', { class: 'scroll' }, grp)),
        h('div', { class: 'panel ba-col' }, UI.sect('Aux'), h('div', { class: 'scroll' }, aux)),
        h('div', { class: 'panel ba-col' }, UI.sect('Sum'), h('div', { class: 'scroll' }, sum)),
        h('div', { class: 'panel ba-footp' }, foot)));
    },
  };

  /* ---------------- Buses Reverse ---------------- */
  const rv = { showAll: false, type: null };
  const BUS_TYPES = ['GRP', 'AUX', 'SUM', 'VCA'];
  Pages['buses-reverse'] = {
    title: 'Buses Reverse',
    render(root) {
      const inputs = h('div', { class: 'br-grid' });
      const groups = h('div', { class: 'br-grid' });
      const info = h('div', { class: 'br-info' });
      let key = '';
      UI.bind(() => {
        const bus = C();
        const isBus = bus && BUS_TYPES.includes(bus.type);
        const k = [bus && bus.id, rv.showAll, isBus && Model.chList(M()).map((c) => c.label + (Ops.isAssigned(c, bus) ? 1 : 0)).join(',')].join('|');
        if (k === key) return;
        key = k;
        inputs.textContent = ''; groups.textContent = '';
        if (!isBus) { info.textContent = 'Der Kanal in Access ist kein Bus. Wähle mit ‹ › einen Bus (Group, Aux, Sum oder VCA).'; return; }
        info.textContent = `Was ist auf ${Model.chName(bus)} ${bus.label ? '(' + bus.label + ')' : ''} geroutet?`;
        const add = (c, target) => {
          const on = Ops.isAssigned(c, bus);
          if (!on && !rv.showAll) return;
          if (!Ops.canAssign(c, bus.type)) return;
          target.append(UI.btn('', { cls: 'br-btn', text: () => c.label || Model.chName(c), on: () => Ops.isAssigned(c, bus), onCls: 'on-white', tip: Model.chName(c), click: () => { if (rv.showAll) Ops.toggleAssign(c, bus); else App.setAccess(c.id); } }));
        };
        for (const c of Model.chList(M(), 'INP')) add(c, inputs);
        for (const c of Model.chList(M(), 'GRP')) if (c.id !== bus.id) add(c, groups);
      });
      const stepBus = (d) => {
        const all = Model.chList(M()).filter((c) => BUS_TYPES.includes(c.type) && (!rv.type || c.type === rv.type));
        const i = all.findIndex((c) => c.id === (C() && C().id));
        const n = all[(i + d + all.length) % all.length];
        if (n) App.setAccess(n.id);
      };
      const bar = h('div', { class: 'panel br-bar' },
        UI.btn('', { ico: 'sleft', cls: 'sq', click: () => stepBus(-1) }),
        UI.btn('', { ico: 'sright', cls: 'sq', click: () => stepBus(1) }),
        UI.dropdown({ options: [{ v: null, label: 'Access type' }, ...BUS_TYPES.map((t) => ({ v: t, label: t }))], get: () => rv.type, set: (v) => { rv.type = v; if (v && C().type !== v) { const f = Model.chList(M(), v)[0]; if (f) App.setAccess(f.id); } } }),
        UI.btn('', { ico: 'eye', cls: 'sq', on: () => !rv.showAll, onCls: 'on-blue', tip: 'Nur zugewiesene Kanäle anzeigen', click: () => { rv.showAll = false; } }),
        info, h('div', { class: 'grow' }),
        UI.btn('Show all', { on: () => rv.showAll, onCls: 'on-white', tip: 'Alle Kanäle zeigen – Klick schaltet die Zuweisung', click: () => { rv.showAll = !rv.showAll; } }));
      root.append(h('div', { class: 'br' }, bar,
        h('div', { class: 'br-main' },
          h('div', { class: 'panel br-col' }, UI.sect('Inputs'), h('div', { class: 'scroll' }, inputs)),
          h('div', { class: 'panel br-col' }, UI.sect('Groups'), h('div', { class: 'scroll' }, groups)))));
    },
  };

  /* ---------------- Automix ---------------- */
  const am = { cur: 0 };
  Pages.automix = {
    title: 'Automix',
    render(root) {
      const list = h('div', { class: 'col' });
      const members = h('div', { class: 'am-grid' });
      UI.bind(() => {
        const k = M().automix.map((g) => g.name + g.on).join(',') + am.cur;
        if (list._k === k) return; list._k = k;
        list.textContent = '';
        M().automix.forEach((g, i) => list.append(h('div', { class: 'row' },
          UI.btn(g.name, { cls: 'grow', on: () => am.cur === i, onCls: 'on-blue', click: () => { am.cur = i; } }),
          UI.btn('On', { cls: 'sq', on: () => g.on, onCls: 'on-green', click: () => { g.on = !g.on; } }))));
      });
      let mk = '';
      UI.bind(() => {
        const g = M().automix[am.cur];
        const k = am.cur + '|' + JSON.stringify(g.members) + Model.chList(M(), 'INP').map((c) => c.label).join(',');
        if (k === mk) return; mk = k;
        members.textContent = '';
        for (const c of Model.chList(M(), 'INP')) {
          const inG = () => g.members[c.id] !== undefined;
          const cell = h('div', { class: 'am-cell' },
            UI.btn('', { cls: 'grow', text: () => c.label || Model.chName(c), on: inG, onCls: 'on-white', click: () => { if (inG()) delete g.members[c.id]; else g.members[c.id] = 0; } }),
            h('div', { class: 'am-gr' }, W.grbar(() => (Engine.raw(c.id, 'Post Fader') && g.on && inG() ? Math.max(0, Engine.lvl(c.id, 'Pre Fader') - Engine.lvl(c.id, 'Post Fader') - c.fader.level) : 0))));
          members.append(cell);
        }
      });
      root.append(h('div', { class: 'am' },
        h('div', { class: 'panel am-left' }, UI.sect('Automix Groups'), list, UI.btn('New Group', { click: () => { M().automix.push({ name: 'Automix ' + (M().automix.length + 1), on: false, members: {} }); } }),
          h('div', { class: 'hint' }, 'Automix verteilt den Gesamtpegel automatisch auf die gerade aktiven Sprechermikrofone (Gain-Sharing). Ideal für Talkrunden: Wer spricht, wird lauter, alle anderen werden abgesenkt. Mitglieder rechts per Klick auswählen, Gruppe mit „On“ aktivieren – die Balken zeigen die Absenkung.')),
        h('div', { class: 'panel am-right' }, UI.sect('Members'), h('div', { class: 'scroll' }, members))));
    },
  };

  /* ---------------- VCA Map ---------------- */
  const vm = { vca: 1 };
  Pages['vca-map'] = {
    title: 'VCA Map',
    render(root) {
      const vcas = h('div', { class: 'vm-list' });
      const chans = h('div', { class: 'vm-grid' });
      let k1 = '', k2 = '';
      UI.bind(() => {
        const list = Model.chList(M(), 'VCA');
        const k = list.map((v) => v.label).join(',') + vm.vca;
        if (k !== k1) {
          k1 = k; vcas.textContent = '';
          for (const v of list) vcas.append(UI.btn('', { text: () => `VCA ${v.num}  ${v.label}`, on: () => vm.vca === v.num, onCls: 'on-blue', click: () => { vm.vca = v.num; } }));
        }
        const vca = M().channels['VCA' + vm.vca];
        const kk = vm.vca + Model.chList(M()).map((c) => c.label + c.vca.join('.')).join(',');
        if (kk !== k2 && vca) {
          k2 = kk; chans.textContent = '';
          for (const c of Model.chList(M()).filter((x) => x.type !== 'VCA')) {
            chans.append(UI.btn('', { cls: 'vm-btn t-' + Model.TYPE_INFO[c.type].tint, text: () => c.label || Model.chName(c), tip: Model.chName(c), on: () => c.vca.includes(vm.vca), onCls: 'on-yellow', click: () => Ops.toggleAssign(c, vca) }));
          }
        }
      });
      root.append(h('div', { class: 'vm' },
        h('div', { class: 'panel vm-left' }, UI.sect('VCA Groups'), h('div', { class: 'scroll' }, vcas)),
        h('div', { class: 'panel vm-right' }, UI.sect('Members'), h('div', { class: 'scroll' }, chans),
          h('div', { class: 'hint' }, 'Ein VCA-Master steuert die Fader seiner Mitglieder fernbedient (dB-Offset), ohne selbst Audio zu führen. VCA-Mute schaltet alle Mitglieder stumm.'))));
    },
  };
})();
