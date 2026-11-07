'use strict';
/* =====================================================================
   System: System Settings, DSP Configuration, Custom Functions,
   Command Triggers
   ===================================================================== */
const SysPages = (() => {
  const { h } = U;
  const M = () => App.sys.mixer;
  const SS = () => App.sys.mixer.sys;
  const FUNCS = ['', 'Bank 1', 'Bank 2', 'Bank 3', 'Bank 4', 'Bank 5', 'Bank 6', 'Flip All', 'Mute Group 1', 'Mute Group 2', 'PFL/AFL Clear', 'Tone All Off',
    'Talkback Mon', 'Talkback Codec', 'Talkback All', 'Next Cue', 'Previous Cue', 'Central Metering', 'Oscillator', 'Dim CRM 1', 'Cut CRM 1', 'Mono CRM 1', 'Access/Assign', 'Save Snapshot'];

  /* ---------------- System Settings ---------------- */
  const ui = { tab: 'Global' };
  const toggle = (get, set, on = 'On', off = 'Off') => UI.btn('', { text: () => (get() ? on : off), on: get, onCls: 'on-blue', click: () => set(!get()) });
  const row = (label, ...ctl) => h('div', { class: 'ss-row' }, h('div', { class: 'ss-l' }, label), h('div', { class: 'ss-c' }, ...ctl));
  const TABS = {
    Global: () => [
      row('System Name', h('div', { class: 'ss-v' }, App.sys.kind === 'local' ? 'Local Control System (Emulation)' : App.sys.name)),
      row('System Software Version', h('div', { class: 'ss-v' }, App.sys.sw)),
      row('Primary IP Address', h('div', { class: 'ss-v' }, App.sys.kind === 'local' ? '192.168.56.101 (localhost)' : App.sys.ip1)),
      row('Secondary IP Address', h('div', { class: 'ss-v' }, App.sys.ip2 || '–')),
      row('Date / Time', (() => { const v = h('div', { class: 'ss-v' }); UI.bind(() => { v.textContent = new Date().toLocaleString('de-DE'); }); return v; })(), UI.btn('Set Internal Clock', { click: () => UI.msg('Die Systemzeit wird im Trainer vom Browser übernommen.') })),
      row('Backup Snapshot Limit', UI.param({ kind: 'int', get: () => SS().backupLimit, set: (v) => { SS().backupLimit = v; }, min: 0, max: 50 })),
      row('Backup Snapshot Interval', UI.param({ kind: 'int', fmt: (v) => v + ' s', get: () => SS().backupInt, set: (v) => { SS().backupInt = v; }, min: 10, max: 3600 })),
      row('Isolate (prohibit SNAP ISO)', toggle(() => SS().isoProhibit, (v) => { SS().isoProhibit = v; })),
    ],
    GUI: () => [
      row('Display Central Metering', toggle(() => SS().centralMetering, (v) => { SS().centralMetering = v; })),
      row('Headline', UI.dropdown({ options: [{ v: 'time', label: 'Local Time' }, { v: 'tc', label: 'Timecode' }, { v: 'tcoff', label: 'Offset Timecode' }, { v: 'loudness', label: 'Loudness' }], get: () => SS().headline, set: (v) => { SS().headline = v; } })),
      row('Show Tooltips', toggle(() => SS().tooltips, (v) => { SS().tooltips = v; })),
      row('Fader Strip Labels', UI.dropdown({ options: [{ v: 'name', label: 'NAME' }, { v: 'label', label: 'LABEL' }, { v: 'inherit', label: 'INHERIT' }], get: () => M().desk.labelMode, set: (v) => { M().desk.labelMode = v; } })),
    ],
    Metering: () => [
      row('Peak Hold Time', UI.param({ kind: 'lin', fmt: (v) => v.toFixed(1) + ' s', step: (v, d) => Math.max(0, Math.round((v + d * 0.5) * 10) / 10), get: () => SS().peakHold, set: (v) => { SS().peakHold = v; }, min: 0, max: 10 })),
      row('Meter Return (Fall-back)', UI.param({ kind: 'int', fmt: (v) => v + ' dB/s', get: () => SS().meterFall, set: (v) => { SS().meterFall = v; }, min: 5, max: 60 })),
      row('Loudness Standard', UI.dropdown({ options: ['EBU R128', 'ATSC A/85', 'ARIB TR-B32'], get: () => SS().loudStd, set: (v) => { SS().loudStd = v; } })),
      row('Loudness Channel', UI.dropdown({ options: () => [{ v: '', label: '(none)' }, ...Model.chList(M()).filter((c) => c.type === 'SUM' || c.type === 'GRP').map((c) => ({ v: c.id, label: `${Model.chName(c)} ${c.label}` }))], get: () => SS().loudCh, set: (v) => { SS().loudCh = v; Engine.resetLoudness(); } })),
    ],
    Timecode: () => [
      row('Timecode Source', UI.dropdown({ options: ['Internal', 'LTC', 'MTC'], get: () => SS().tcSource, set: (v) => { SS().tcSource = v; if (v !== 'Internal') UI.msg('Externe Timecode-Quellen werden im Trainer durch den internen Generator simuliert.'); } })),
      row('Frame Rate', UI.dropdown({ options: [{ v: 24, label: '24 fps' }, { v: 25, label: '25 fps' }, { v: 30, label: '30 fps' }], get: () => SS().tcRate, set: (v) => { SS().tcRate = v; } })),
    ],
    Oscillator: () => [
      row('Sine 1 Frequency', UI.param({ kind: 'hz', get: () => SS().oscF1, set: (v) => { SS().oscF1 = v; }, min: 20, max: 20000 })),
      row('Sine 1 Level', UI.param({ kind: 'db', get: () => SS().oscL1, set: (v) => { SS().oscL1 = v; }, min: -60, max: 0 })),
      row('Sine 2 Frequency', UI.param({ kind: 'hz', get: () => SS().oscF2, set: (v) => { SS().oscF2 = v; }, min: 20, max: 20000 })),
      row('Sine 2 Level', UI.param({ kind: 'db', get: () => SS().oscL2, set: (v) => { SS().oscL2 = v; }, min: -60, max: 0 })),
      row('Pink Noise Level', UI.param({ kind: 'db', get: () => SS().pinkL, set: (v) => { SS().pinkL = v; }, min: -60, max: 0 })),
    ],
    Monitoring: () => [
      row('Dim Level', UI.param({ kind: 'db', get: () => M().mon.dimLevel, set: (v) => { M().mon.dimLevel = v; }, min: -40, max: 0 })),
      row('AFL/PFL Mode', UI.dropdown({ options: ['PFL', 'AFL', 'Exclusive'], get: () => M().mon.pafl, set: (v) => { M().mon.pafl = v; } })),
      row('Talkback Level', UI.param({ kind: 'db', get: () => M().mon.tbLevel, set: (v) => { M().mon.tbLevel = v; }, min: -40, max: 10 })),
    ],
  };
  Pages['system-settings'] = {
    title: 'System Settings',
    render(root) {
      const body = h('div', { class: 'ss-body scroll' });
      let shown = null;
      UI.bind(() => { if (shown === ui.tab) return; shown = ui.tab; body.textContent = ''; body.append(...TABS[ui.tab]()); });
      root.append(h('div', { class: 'ss' },
        h('div', { class: 'panel ss-tabs' }, ...Object.keys(TABS).map((t) => UI.btn(t, { on: () => ui.tab === t, onCls: 'on-blue', click: () => { ui.tab = t; } })),
          h('div', { class: 'hint' }, 'Die System Settings werden in der Production gespeichert.')),
        h('div', { class: 'panel ss-main' }, UI.sect(ui.tab), body)));
    },
  };

  /* ---------------- DSP Configuration ---------------- */
  let pending = null;
  Pages['dsp-config'] = {
    title: 'DSP Configuration',
    render(root) {
      pending = U.clone(App.sys.cfg);
      const names = { INP: 'Input Channels', GRP: 'Groups', AUX: 'Auxes', SUM: 'Sums', VCA: 'VCA Groups' };
      const rows = Model.TYPES.map((t) => row(names[t],
        UI.param({ kind: 'int', get: () => pending[t], set: (v) => { pending[t] = v; }, min: t === 'INP' ? 8 : t === 'SUM' ? 1 : 0, max: Model.CFG_MAX[t] }),
        (() => { const d = h('div', { class: 'ss-v dimv' }); UI.bind(() => { d.textContent = pending[t] !== App.sys.cfg[t] ? `aktuell: ${App.sys.cfg[t]}` : ''; }); return d; })()));
      const res = h('div', { class: 'dsp-res' }, h('div', { class: 'dsp-bar' }, h('div')), h('div', { class: 'hint' }));
      UI.bind(() => {
        const used = pending.INP * 1 + pending.GRP * 2 + pending.AUX * 1.5 + pending.SUM * 3 + pending.VCA * 0.1;
        const pct = Math.min(100, (used / 400) * 100);
        res.firstChild.firstChild.style.width = pct + '%';
        res.firstChild.firstChild.style.background = pct > 90 ? 'var(--red)' : 'var(--blue)';
        res.lastChild.textContent = `DSP-Ressourcen (Simulation): ${pct.toFixed(0)} % belegt`;
      });
      root.append(h('div', { class: 'panel dspc' }, UI.sect('DSP Configuration'), ...rows, res,
        h('div', { class: 'row' },
          UI.btn('Apply', { cls: 'w200', dis: () => JSON.stringify(pending) === JSON.stringify(App.sys.cfg), click: () => UI.confirm('Apply the new DSP configuration?\n\nKanäle, die wegfallen, verlieren ihre Einstellungen und Zuweisungen.', () => { Model.applyCfg(App.sys, pending); pending = U.clone(App.sys.cfg); App.ensureAccess(); UI.msg('DSP configuration applied.'); Shell.reload(); }) }),
          UI.btn('Revert', { cls: 'w200', click: () => { pending = U.clone(App.sys.cfg); } })),
        h('div', { class: 'hint' }, 'Hier wird festgelegt, wie viele Input-Kanäle, Gruppen, Auxe, Summen und VCAs die Konsole bereitstellt. Die Konfiguration ist Teil der Production.')));
    },
  };

  /* ---------------- Custom Functions ---------------- */
  Pages['custom-functions'] = {
    title: 'Custom Functions',
    render(root) {
      const mk = (list, title) => {
        const body = h('div', { class: 'cf-list' });
        list.forEach((b) => body.append(h('div', { class: 'cf-row' },
          h('div', { class: 'cf-n' }, String(b.id)),
          UI.editText({ cls: 'cf-lbl', get: () => b.label, set: (v) => { b.label = v; App.sys.configStamp = U.stamp(); }, placeholder: '(kein Label)', max: 12 }),
          UI.dropdown({ cls: 'cf-fn', options: FUNCS.map((f) => ({ v: f, label: f || '(nicht belegt)' })), get: () => b.fn, set: (v) => { b.fn = v; if (!b.label || FUNCS.includes(b.label)) b.label = v; App.sys.configStamp = U.stamp(); } }))));
        return h('div', { class: 'panel cf-col' }, UI.sect(title), h('div', { class: 'scroll grow' }, body));
      };
      root.append(h('div', { class: 'cf' }, mk(App.sys.xtra, 'Extra Buttons (Touch-Screen)'), mk(App.sys.userBtns, 'Central User Buttons'),
        h('div', { class: 'panel cf-info' }, UI.sect('Info'), h('div', { class: 'hint' }, 'Custom Functions belegen frei programmierbare Tasten mit Funktionen. Sie werden in der Konfiguration (nicht in der Production) gespeichert und gelten für alle Benutzer. Über File Transfer lässt sich die Konfiguration als „Complete Configuration Set“ sichern und übertragen.\n\nLabel per Klick ändern, Funktion über das Auswahlmenü. Die Extra Buttons erreichst du über Page → Extra Buttons oder „X-Tra Buttons“ im Main Display.'))));
    },
  };

  /* ---------------- Command Triggers ---------------- */
  Pages['command-triggers'] = {
    title: 'Command Triggers',
    render(root) {
      const body = h('tbody');
      let key = '';
      UI.bind(() => {
        const k = JSON.stringify(M().cmdTriggers) + Model.chList(M()).map((c) => c.label).join(',');
        if (k === key) return; key = k;
        body.textContent = '';
        M().cmdTriggers.forEach((t, i) => {
          const lamp = h('div', { class: 'lamp' });
          const api = { el: lamp, update() { lamp.classList.toggle('on', !!Engine.tally[t.id] && App.online()); } };
          W.meters.add(api);
          body.append(h('tr', {},
            h('td', {}, UI.editText({ get: () => t.name, set: (v) => { t.name = v; } })),
            h('td', {}, UI.dropdown({ options: () => Model.chList(M()).filter((c) => c.type !== 'VCA').map((c) => ({ v: c.id, label: `${Model.chName(c)} ${c.label}` })), get: () => t.ch, set: (v) => { t.ch = v; } })),
            h('td', {}, UI.dropdown({ options: ['Fader open', 'Channel on', 'PFL'], get: () => t.cond, set: (v) => { t.cond = v; } })),
            h('td', {}, UI.dropdown({ options: ['Red Light', 'Tally 1', 'Tally 2', 'GPO 1', 'GPO 2', 'GPO 3', 'GPO 4'], get: () => t.act, set: (v) => { t.act = v; } })),
            h('td', {}, lamp),
            h('td', {}, UI.btn('Delete', { cls: 'small', click: () => { M().cmdTriggers.splice(i, 1); } }))));
        });
        if (!M().cmdTriggers.length) body.append(h('tr', {}, h('td', { colspan: 6, class: 'empty' }, 'Noch keine Command Trigger. Beispiel: „Rotlicht“ einschalten, sobald der Fader des Moderationsmikros offen ist.')));
      });
      root.append(h('div', { class: 'panel ct' }, UI.sect('Command Triggers'),
        h('div', { class: 'scroll grow' }, h('table', { class: 'tbl ct-tbl' }, h('colgroup', {}, h('col', { style: { width: '22%' } }), h('col', { style: { width: '24%' } }), h('col', { style: { width: '16%' } }), h('col', { style: { width: '16%' } }), h('col', { style: { width: '90px' } }), h('col', {})),
          h('thead', {}, h('tr', {}, ...['Name', 'Channel', 'Condition', 'Action', 'State', ''].map((t) => h('th', {}, t)))), body)),
        h('div', { class: 'row' }, UI.btn('New Trigger', { cls: 'w200', click: () => { const c = App.ach(); M().cmdTriggers.push({ id: 't' + Date.now(), name: 'Trigger ' + (M().cmdTriggers.length + 1), ch: c ? c.id : 'INP1', cond: 'Fader open', act: 'Red Light' }); } }),
          h('div', { class: 'hint' }, 'Command Trigger lösen bei bestimmten Zuständen Aktionen aus (Rotlicht, Tally, GPO). Die Lampe zeigt den simulierten Ausgang (nur online).'))));
    },
  };
  return { FUNCS };
})();
