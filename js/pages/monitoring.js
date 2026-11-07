'use strict';
/* =====================================================================
   Monitoring Panel und Extra Buttons (inkl. Funktions-Ausführung)
   ===================================================================== */
const Extra = (() => {
  const { h } = U;
  const M = () => App.sys.mixer;
  /** Funktion einer frei belegbaren Taste ausführen */
  function exec(fn) {
    const m = M();
    const bank = /^Bank (\d)$/.exec(fn);
    if (bank) { m.desk.bank = +bank[1] - 1; UI.msg(`Bank B${bank[1]} selected.`); return; }
    switch (fn) {
      case 'Flip All': m.desk.layer = m.desk.layer.map((x) => (x ? 0 : 1)); break;
      case 'Mute Group 1': m.muteGroups[0].on = !m.muteGroups[0].on; break;
      case 'Mute Group 2': m.muteGroups[1].on = !m.muteGroups[1].on; break;
      case 'PFL/AFL Clear': for (const c of Object.values(m.channels)) { c.fader.pfl = false; c.fader.afl = false; } break;
      case 'Tone All Off': for (const c of Object.values(m.channels)) c.input.tone = false; break;
      case 'Talkback Mon': m.mon.tb.mon = !m.mon.tb.mon; break;
      case 'Talkback Codec': m.mon.tb.codec = !m.mon.tb.codec; break;
      case 'Talkback All': m.mon.tb.all = !m.mon.tb.all; break;
      case 'Next Cue': Snapshots.nextCue(1); break;
      case 'Previous Cue': Snapshots.nextCue(-1); break;
      case 'Central Metering': m.sys.centralMetering = !m.sys.centralMetering; break;
      case 'Oscillator': { const any = Object.values(m.channels).some((c) => c.input.tone); UI.msg(any ? 'Tone ist auf mindestens einem Kanal aktiv.' : 'Oszillator: Tone über den TONE-Button im Main Display auf einen Kanal schalten.'); break; }
      case 'Dim CRM 1': m.mon.crm1.dim = !m.mon.crm1.dim; break;
      case 'Cut CRM 1': m.mon.crm1.cut = !m.mon.crm1.cut; break;
      case 'Mono CRM 1': m.mon.crm1.mono = !m.mon.crm1.mono; break;
      case 'Access/Assign': AccessAssign.toggle(); break;
      case 'Save Snapshot': Snapshots.save(); break;
      default: if (fn) UI.msg(fn);
    }
    UI.changed();
  }
  function lit(fn) {
    const m = M();
    const bank = /^Bank (\d)$/.exec(fn);
    if (bank) return m.desk.bank === +bank[1] - 1;
    switch (fn) {
      case 'Mute Group 1': return m.muteGroups[0].on;
      case 'Mute Group 2': return m.muteGroups[1].on;
      case 'Talkback Mon': return m.mon.tb.mon;
      case 'Talkback Codec': return m.mon.tb.codec;
      case 'Talkback All': return m.mon.tb.all;
      case 'Central Metering': return m.sys.centralMetering;
      case 'Dim CRM 1': return m.mon.crm1.dim;
      case 'Cut CRM 1': return m.mon.crm1.cut;
      case 'Mono CRM 1': return m.mon.crm1.mono;
      case 'PFL/AFL Clear': return Object.values(m.channels).some((c) => c.fader.pfl || c.fader.afl);
      default: return false;
    }
  }

  Pages['extra-buttons'] = {
    title: 'Extra Buttons',
    render(root) {
      const grid = h('div', { class: 'xb-grid' });
      for (const b of App.sys.xtra) {
        grid.append(UI.btn('', { cls: 'xb wrap', text: () => b.label || '', on: () => lit(b.fn), onCls: b.fn.startsWith('Mute') || b.fn.startsWith('Cut') ? 'on-red' : b.fn.startsWith('Talkback') ? 'on-orange' : 'on-white', dis: () => !b.fn, tip: b.fn ? 'Funktion: ' + b.fn : 'Nicht belegt – unter System → Custom Functions programmieren', click: () => exec(b.fn) }));
      }
      root.append(h('div', { class: 'xb-page' }, h('div', { class: 'panel xb-panel' }, UI.sect('Extra Buttons'), grid,
        h('div', { class: 'row' }, UI.btn('Custom Functions …', { cls: 'w300', click: () => Shell.go('custom-functions') }),
          h('div', { class: 'hint' }, 'Frei programmierbare Touch-Tasten. Die Belegung wird unter System → Custom Functions festgelegt.')))));
    },
  };

  /* ---------------- Monitoring Panel ---------------- */
  const ui = { tab: 'CRM 1/2' };
  function sources() {
    const out = [];
    for (const c of Model.chList(M())) if (c.type === 'SUM' || c.type === 'AUX' || (c.type === 'GRP' && c.label)) out.push(c);
    return out;
  }
  function crmBlock(key, title) {
    const crm = () => M().mon[key];
    const src = h('div', { class: 'mon-src' });
    let k0 = '';
    UI.bind(() => {
      const list = sources();
      const k = list.map((c) => c.id + c.label).join(',');
      if (k === k0) return; k0 = k;
      src.textContent = '';
      for (const c of list) src.append(UI.btn('', { cls: 'wrap mon-s', text: () => c.label || Model.chName(c), tip: Model.chName(c), on: () => crm().src === c.id, onCls: 'on-yellow', click: () => { crm().src = c.id; } }));
    });
    const vol = W.fader({ get: () => crm().vol, set: (v) => { crm().vol = U.clamp(v, -128, 10); }, capH: 40 });
    const solo = () => Object.values(M().channels).some((c) => c.fader.pfl || c.fader.afl);
    return h('div', { class: 'panel mon-crm' }, UI.sect(title),
      h('div', { class: 'mon-body' }, src,
        h('div', { class: 'mon-ctl' },
          h('div', { class: 'mon-mv' }, W.meter({ ch: () => key.toUpperCase(), legs: () => ['L', 'R'], point: () => 'Post Fader', scale: 'full', ctx: false }), vol),
          UI.param({ label: 'Vol', kind: 'fader', get: () => crm().vol, set: (v) => { crm().vol = U.clamp(v, -128, 10); }, min: -128, max: 10, nobtn: true }),
          h('div', { class: 'g3' },
            UI.btn('DIM', { on: () => crm().dim, onCls: 'on-orange', click: () => { crm().dim = !crm().dim; } }),
            UI.btn('CUT', { on: () => crm().cut, onCls: 'on-red', click: () => { crm().cut = !crm().cut; } }),
            UI.btn('MONO', { on: () => crm().mono, onCls: 'on-white', click: () => { crm().mono = !crm().mono; } })),
          h('div', { class: 'g2' }, ...['Main', 'Near'].map((s) => UI.btn(s, { on: () => crm().spk === s, onCls: 'on-white', click: () => { crm().spk = s; } }))),
          (() => { const d = h('div', { class: 'mon-solo' }); UI.bind(() => { d.textContent = solo() ? 'AFL/PFL aktiv – Abhöre zeigt Solo-Bus' : ''; }); return d; })())));
  }
  function soloBlock() {
    const list = h('div', { class: 'mon-solos' });
    UI.bind(() => {
      const s = Object.values(M().channels).filter((c) => c.fader.pfl || c.fader.afl);
      const k = s.map((c) => c.id + c.fader.pfl + c.fader.afl).join(',');
      if (list._k === k) return; list._k = k;
      list.textContent = '';
      if (!s.length) list.append(h('div', { class: 'hint' }, 'Keine AFL/PFL aktiv.'));
      for (const c of s) list.append(h('div', { class: 'mon-solo-i' }, `${c.fader.pfl ? 'PFL' : 'AFL'}  ${Model.chName(c)}  ${c.label}`));
    });
    const tb = M().mon.tb;
    return h('div', { class: 'panel mon-side' }, UI.sect('AFL / PFL'), list,
      h('div', { class: 'g2' }, UI.btn('PAFL OFF', { click: () => exec('PFL/AFL Clear'), on: () => lit('PFL/AFL Clear'), onCls: 'on-yellow' }),
        UI.dropdown({ options: ['PFL', 'AFL', 'Exclusive'], get: () => M().mon.pafl, set: (v) => { M().mon.pafl = v; } })),
      UI.sect('Talkback'),
      h('div', { class: 'g3' },
        UI.btn('TB Mon', { on: () => M().mon.tb.mon, onCls: 'on-orange', click: () => { M().mon.tb.mon = !M().mon.tb.mon; } }),
        UI.btn('TB Codec', { on: () => M().mon.tb.codec, onCls: 'on-orange', click: () => { M().mon.tb.codec = !M().mon.tb.codec; } }),
        UI.btn('TB All', { on: () => M().mon.tb.all, onCls: 'on-orange', click: () => { M().mon.tb.all = !M().mon.tb.all; } })),
      UI.param({ label: 'TB Level', kind: 'db', get: () => M().mon.tbLevel, set: (v) => { M().mon.tbLevel = v; }, min: -40, max: 10 }),
      UI.sect('Headphones'),
      h('div', { class: 'g3' }, ...['CRM 1', 'CRM 2', 'PAFL'].map((s) => UI.btn(s, { on: () => M().mon.hp.follow === s, onCls: 'on-white', click: () => { M().mon.hp.follow = s; } }))),
      UI.param({ label: 'HP Vol', kind: 'db', get: () => M().mon.hp.vol, set: (v) => { M().mon.hp.vol = v; }, min: -60, max: 10 }),
      h('div', { class: 'hint' }, 'Wähle die Abhörquelle für Regieraum 1 und 2. AFL/PFL eines Kanals (Fader-Bereich im Main Display) schaltet die Abhöre automatisch auf den Solo-Bus. DIM senkt um den Dim-Pegel ab, CUT schaltet stumm.'));
    void tb;
  }
  function cuelistBlock() {
    const disp = h('div', { class: 'mon-cue' });
    UI.bind(() => {
      const m = M(), cl = m.cuelists[m.curCuelist];
      disp.textContent = '';
      if (!cl) return;
      cl.cues.forEach((c, i) => disp.append(h('div', { class: 'mon-cue-i' + (i === m.cuePos ? ' cur' : '') }, `${i + 1}  ${c.snap}`)));
    });
    return h('div', { class: 'panel mon-cuelist' }, UI.sect('Cuelist'), disp, h('div', { class: 'g2' }, UI.btn('PREVIOUS', { cls: 'navkey tall', click: () => Snapshots.nextCue(-1) }), UI.btn('NEXT', { cls: 'navkey tall', click: () => Snapshots.nextCue(1) })));
  }
  Pages['monitoring-panel'] = {
    title: 'Monitoring Panel',
    render(root) {
      const body = h('div', { class: 'mon-main' });
      let shown = null;
      UI.bind(() => {
        if (shown === ui.tab) return; shown = ui.tab;
        body.textContent = '';
        if (ui.tab === 'CRM 1/2') body.append(crmBlock('crm1', 'CRM 1'), crmBlock('crm2', 'CRM 2'), soloBlock());
        else if (ui.tab === 'CRM 1') body.append(crmBlock('crm1', 'CRM 1'), soloBlock());
        else if (ui.tab === 'CRM 2') body.append(crmBlock('crm2', 'CRM 2'), soloBlock());
        else body.append(cuelistBlock());
      });
      root.append(h('div', { class: 'mon' }, h('div', { class: 'panel mon-tabs row' }, ...['CRM 1/2', 'CRM 1', 'CRM 2', 'Cuelist'].map((t) => UI.btn(t, { cls: 'w200', on: () => ui.tab === t, onCls: 'on-blue', click: () => { ui.tab = t; } }))), body));
    },
  };
  return { exec, lit };
})();
