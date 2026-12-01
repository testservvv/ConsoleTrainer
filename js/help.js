'use strict';
/* =====================================================================
   Lernhilfe: Übungen mit automatischer Erfolgskontrolle, Seiten-
   übersicht, Tastenkürzel und Begriffe (eigene Texte des Trainers).
   ===================================================================== */
const Help = (() => {
  const { h, icon } = U;
  const ui = { tab: 'ex' };
  const D = () => App.data.help;
  const sys = () => App.sys;
  const ch = (id) => (App.sys ? App.sys.mixer.channels[id] : null);
  const isStudio1 = () => App.online() && App.sys.id === 'studio1';

  const EX = [
    { t: 'Online gehen', d: 'Öffne Settings → Connection. Rechtsklick auf „Studio 1 mc2 56“ → Connect → OK. Unten rechts in der Statusleiste zeigt das Wolken-Symbol (Tooltip) die verbundene IP-Adresse.', ok: () => App.online() },
    { t: 'Seiten wechseln', d: 'Öffne über das Seitenmenü (☰ neben dem Logo oder Page in der Menüleiste) das Main Display und anschließend Bus Assign. Mit den Pfeilen ‹ › neben dem Seitenmenü springst du zwischen den zuletzt besuchten Seiten.', ok: () => D().visited && D().visited['main-display'] && D().visited['bus-assign'] },
    { t: 'Kanal in Access holen', d: 'Öffne Page → Strip Assign → Strip Faders und drücke bei „Vox Lead“ (Strip 13) die Sel-Taste. Der Kanal erscheint oben im Access-Feld (INP 13 / Vox Lead).', ok: () => isStudio1() && sys().access === 'INP13' },
    { t: 'Kanal per Access/Assign-Tastatur wählen', d: 'Öffne Window → Access/Assign (Strg+Q). Drücke INP und dann 2. Die Snare (INP 2) ist jetzt in Access.', ok: () => isStudio1() && sys().access === 'INP2' && D().flags && D().flags.keypad },
    { t: 'EQ einstellen', d: 'Mit der Snare (INP 2) in Access: Main Display öffnen, EQ ist eingeschaltet. Hebe Band 3 auf mindestens +3.00dB an (Feld anklicken und Pfeiltasten, Mausrad oder +).', ok: () => isStudio1() && ch('INP2') && ch('INP2').eq.on && ch('INP2').eq.b[2].gain >= 3 },
    { t: 'Kompressor aktivieren', d: 'Hole „E-Git“ (INP 8) in Access, schalte im Main Display den Compressor ein (Taste in der unteren Reihe) und stelle die Ratio auf mindestens 4:1 (Compressor-Grafik anklicken öffnet die Parameter).', ok: () => isStudio1() && ch('INP8') && ch('INP8').comp.on && ch('INP8').comp.ratio >= 4 },
    { t: 'Aux-Send setzen', d: 'Mit „A-Git“ (INP 9) in Access: Page → Buses → Bus Assign. Schalte AUX 1 („Mon 1“) ein (grün) und stelle den Pegel auf mindestens -10dB.', ok: () => isStudio1() && ch('INP9') && ch('INP9').aux[1] && ch('INP9').aux[1].on && ch('INP9').aux[1].level >= -10 },
    { t: 'Signal verbinden', d: 'Signal List: links Miscellaneous → Oscillator → „Sine 1“ wählen; rechts DSP Inputs → Inputs → „Input 30 Mono“ wählen; dann Connect. Die Linie in der Mitte zeigt die Verbindung.', ok: () => isStudio1() && sys().mixer.conn['dsp:INP30:in:M#A'] === 'misc:sine1' },
    { t: 'VCA benutzen', d: 'Senke den VCA 1 „Drums“ um mindestens 6 dB ab (z. B. Strip Faders → Main 1, oder VCA 1 in Access holen und im Main Display den Fader ziehen). Alle Drum-Kanäle werden leiser – ihre eigenen Fader bewegen sich nicht.', ok: () => isStudio1() && ch('VCA1') && ch('VCA1').fader.level <= -6 },
    { t: 'Snapshot speichern', d: 'Page → Snapshots → Snapshot List: Ordner wählen und „Save“ drücken. Ein neuer Snapshot „snapshot0000…“ entsteht und erscheint oben rechts als Last Snapshot.', ok: () => D().flags && D().flags.snapSaved },
    { t: 'Snapshot laden', d: 'Wähle im Ordner „Show“ den Snapshot „Moderation“ und drücke Load. Beobachte die Fader der Moderationsmikros und Gruppen.', ok: () => isStudio1() && sys().lastSnap === 'Moderation' },
    { t: 'Cuelist mit Überblendung', d: 'Page → Snapshots → Cuelist: drücke mehrmals GO / NEXT. Bei Cues mit Fade-Zeit fahren die Fader sichtbar (z. B. in Strip Faders).', ok: () => isStudio1() && sys().mixer.cuePos >= 2 },
    { t: 'Faderstreifen zuweisen (FIRST LAST)', d: 'Hole INP 33 in Access. Access/Assign: FIRST LAST drücken, dann in Strip Faders Sel auf Strip 1 und Sel auf Strip 4. Die Streifen 1–4 zeigen jetzt INP 33–36.', ok: () => D().flags && D().flags.firstlast },
    { t: 'Neue Strip-Assign-Seite', d: 'Page → Strip Assign: Unten in der Channel List (Inputs) INP 1 anklicken und mit Umschalt INP 8 dazunehmen. Dann in der Zeile von Bank 3 auf Strip 1 klicken (oder die Kanäle dorthin ziehen). Die acht Streifen sind danach ausgewählt – färbe sie oben mit Color ein.', ok: () => { const b = sys() && sys().mixer.desk.banks[2]; return !!b && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => b[i] && b[i][0] === 'INP' + (i + 1)) && !!ch('INP1') && !!ch('INP1').color; } },
    { t: 'Production sichern', d: 'Page → Production → Production List: Mit Update die aktive Production überschreiben oder mit Save eine neue anlegen. Erst dadurch werden auch neue Snapshots dauerhaft gespeichert!', ok: () => D().flags && D().flags.prodSaved },
    { t: 'Production übertragen (online)', d: 'Page → Production → File Transfer: links „Local Control System → Productions“ anklicken (Ziel), rechts unter Studio 1 → Productions eine Production wählen, Rechtsklick → Transfer.', ok: () => D().flags && D().flags['transfer:Production:toLocal'] },
    { t: 'Offline vorbereiten', d: 'Trenne die Verbindung (Settings → Connection → Rechtsklick → Disconnect). Lade offline in der Production List die übertragene Production. Jetzt kannst du ohne Konsole Einstellungen vorbereiten.', ok: () => D().flags && D().flags['prodLoaded:local'] && !App.online() },
  ];

  const PAGES = [
    ['Signal List', 'Strg+1', 'Routing-Matrix: Quellen (links) mit Zielen (rechts) verbinden, User Labels, Signalparameter, Stereo/Surround-Kanäle anlegen.'],
    ['Bus Assign / Buses Reverse / Automix / VCA Map', 'Strg+2', 'Zuweisung des Access-Kanals auf Gruppen, Auxe und Summen; umgekehrte Sicht je Bus; Automix-Gruppen; VCA-Mitgliedschaften.'],
    ['Main Display / Channel Config', 'Strg+3', 'Alle Mix-Parameter des Kanals in Access (Input, EQ, Dynamik, Pan …) bzw. Signalfluss/Format des Kanals.'],
    ['Metering 1–4 / Main Faders', 'Strg+4', 'Zusätzliche Meter-Seiten und Kanal-Übersicht der Hauptfader.'],
    ['System Settings / DSP Configuration / Custom Functions / Command Triggers', 'Strg+5', 'Systemeinstellungen, Kanalanzahl, frei belegbare Tasten, Schaltaktionen.'],
    ['Snapshot List / Cuelist / Trim / Iso / Fade Sets', 'Strg+6', 'Szenen speichern und laden, abspielen mit Überblendungen, Isolates und Offsets.'],
    ['Production List / File Transfer', 'Strg+8', 'Produktionen laden/speichern; Dateien zwischen Local Control System, Konsole und Shared Folder übertragen.'],
    ['Extra Buttons', '–', 'Frei programmierbare Touch-Tasten.'],
    ['Monitoring Panel', '–', 'Regieraum-Abhöre (CRM 1/2), DIM, CUT, AFL/PFL, Talkback, Kopfhörer, Cuelist-Tasten.'],
    ['Strip Assign / Strip Faders', 'Strg+9', 'Strip Assign (ab Software 10.12): Bänke und Bays der Oberfläche im Überblick, Kanäle zuweisen, verschieben, duplizieren, tauschen, Labels und Farben. Strip Faders: virtuelle Faderstreifen mit Meter, Flip, Sel, Mute, Pegel, Fader, Label.'],
  ];
  const KEYS = [
    ['Strg+1 … Strg+9', 'Seitengruppe aufrufen; erneut drücken wechselt zur nächsten Seite der Gruppe. Falls der Browser Strg+Ziffer selbst nutzt: Alt+Umschalt+Ziffer.'],
    ['Strg+Q', 'Access/Assign-Fenster öffnen/schließen'],
    ['Alt+← / Alt+→', 'Vorherige / nächste Seite (Verlauf der letzten 16 Seiten)'],
    ['Alt+P', 'Seitenmenü öffnen'],
    ['Klick auf Wertefeld', 'Parameter auswählen (blauer Rahmen)'],
    ['↑ / ↓ (Feld ausgewählt)', 'Wert in Schritten ändern, Umschalt = fein, Bild↑/↓ = grob'],
    ['Zahl tippen + Enter', 'Wert direkt eingeben (z. B. „-6“, „2.5k“ für 2500 Hz)'],
    ['Mausrad über Feld/Fader', 'Wert ändern'],
    ['Rechtsklick', 'Kontextmenü (Listen, Meter, Module „…“)'],
    ['Doppelklick auf Name', 'Snapshot/Production umbenennen'],
    ['F1', 'Diese Lernhilfe'],
    ['Esc', 'Menü oder Dialog schließen'],
  ];
  const TERMS = [
    ['Channel in Access', 'Der aktuell ausgewählte Kanal. Main Display, Bus Assign usw. zeigen immer diesen Kanal. Auswahl per Sel-Taste, Access-Tastatur oder Doppelklick in der Signal List.'],
    ['Online / Offline', 'Online steuert die Software eine Konsole über das Netzwerk in Echtzeit. Offline läuft eine Emulation auf dem eigenen Rechner („localhost“) – zum Vorbereiten ohne Audio.'],
    ['Local Control System', 'Datenablage der Offline-Emulation (Produktionen, Presets, Konfiguration).'],
    ['Production', 'Kompletter Zustand der Konsole inklusive aller Snapshots, Cuelists, DSP-Konfiguration und System Settings.'],
    ['Snapshot', 'Momentaufnahme der Mix-Einstellungen innerhalb einer Production. Wird erst mit Update/Save der Production dauerhaft gesichert.'],
    ['Snapshot ISO', 'Isolate schützen Kanäle (SNAP ISO), Module (Iso Sets), Signale oder globale Bereiche (Global Snapshot ISO) vor dem Überschreiben beim Laden.'],
    ['Bank / Layer / Flip', 'Die Faderstreifen haben 6 Bänke mit je 2 Ebenen (Layer). Flip schaltet einen Streifen auf die zweite Ebene.'],
    ['Source / InMix', 'Source-Gain = Vorverstärker im I/O-Gerät (Stagebox). InMix-Gain = digitale Verstärkung im Kanal-DSP (lila).'],
    ['A / B / C', 'Bis zu drei Quellen pro Input-Kanal, z. B. Haupt- und Ersatzmikrofon. Zuweisung in der Signal List über „Inputs A/B/C“.'],
    ['SoD / DoS', 'Source of Destination / Destination of Source: zeigt, was mit der Auswahl verbunden ist.'],
    ['Group / Aux / Sum', 'Gruppen fassen Kanäle zusammen (z. B. Drums), Auxe sind Mischungen für Monitore/Effekte (pre/post Fader), Summen sind Ausspielwege (z. B. PGM).'],
    ['VCA', 'Steuergruppe ohne Audio: verschiebt die Pegel ihrer Mitglieder, ohne deren Fader zu bewegen.'],
    ['AFL / PFL', 'After-/Pre-Fader-Listen: Vorhören eines Kanals auf der Abhöre.'],
    ['Couple / Link', 'Couple koppelt Fader/Mute mehrerer Kanäle; Module Link koppelt ausgewählte DSP-Module.'],
    ['Direct Out / Insert', 'Direktausgang eines Kanals (Pick-up wählbar) bzw. Einschleifweg für externe Geräte.'],
    ['Digamp', 'Zusätzliche digitale Verstärkerstufe im Signalfluss.'],
    ['AfV', 'Audio follows Video: Pegel folgt dem Bildmischer (Kamera on air).'],
    ['Shared Folder', 'Austauschordner zwischen Emulation und Host-Rechner (z. B. für USB-Sticks oder Backups).'],
    ['Warm Start', 'Beim Start werden die zuletzt aktiven Einstellungen geladen.'],
  ];

  function visited(id) { if (!App.data) return; D().visited = D().visited || {}; if (!D().visited[id]) { D().visited[id] = true; App.save(); } }
  function flag(f) { if (!App.data) return; D().flags = D().flags || {}; if (!D().flags[f]) { D().flags[f] = true; App.save(); } }
  let lastDone = -1;
  function check() {
    if (!App.data || !App.sys) return;
    D().done = D().done || {};
    let changed = false;
    EX.forEach((e, i) => {
      if (D().done[i]) return;
      let ok = false;
      try { ok = !!e.ok(); } catch (err) { ok = false; }
      if (ok) { D().done[i] = true; changed = true; UI.msg(`✓ Übung erledigt: ${e.t}`, 5000); }
    });
    if (changed) App.save();
    const n = Object.keys(D().done).length;
    if (n !== lastDone) lastDone = n;
  }

  function open(tab) {
    if (tab) ui.tab = tab;
    if (UI.isOpen('help')) { UI.closeWin('help'); }
    UI.fwin({
      id: 'help', title: 'Lernhilfe – Konsolen-Trainer', w: 760, x: 1130, y: 90, cls: 'helpwin',
      build: () => {
        const body = h('div', { class: 'help-body scroll' });
        let shown = null;
        const render = () => {
          shown = ui.tab + JSON.stringify(D().done || {});
          body.textContent = '';
          if (ui.tab === 'ex') {
            const done = D().done || {};
            const n = EX.filter((e, i) => done[i]).length;
            body.append(h('div', { class: 'help-prog' }, h('div', { class: 'help-bar' }, h('div', { style: { width: (n / EX.length) * 100 + '%' } })), h('span', {}, `${n} von ${EX.length} erledigt`)));
            body.append(h('div', { class: 'hint' }, 'Die Übungen bauen aufeinander auf und beziehen sich auf die Produktion „Konzert Live“ in Studio 1. Erledigte Schritte werden automatisch erkannt.'));
            EX.forEach((e, i) => body.append(h('div', { class: 'ex' + (done[i] ? ' done' : '') },
              h('div', { class: 'ex-n' }, done[i] ? icon('check') : String(i + 1)),
              h('div', { class: 'ex-t' }, h('b', {}, e.t), h('div', {}, e.d)))));
            body.append(h('div', { class: 'row' }, UI.btn('Fortschritt zurücksetzen', { click: () => { D().done = {}; D().flags = {}; D().visited = {}; App.save(); render(); } })));
          } else if (ui.tab === 'pages') {
            body.append(h('div', { class: 'hint' }, 'Die Software zeigt dieselben Seiten wie das zentrale GUI der Konsole. Ergänzt werden Strip Assign/Strip Faders und File Transfer.'));
            for (const [n, k, d] of PAGES) body.append(h('div', { class: 'kv' }, h('b', {}, n), h('span', { class: 'kv-k' }, k), h('div', {}, d)));
          } else if (ui.tab === 'keys') {
            for (const [k, d] of KEYS) body.append(h('div', { class: 'kv' }, h('span', { class: 'kbd' }, k), h('div', {}, d)));
          } else {
            for (const [k, d] of TERMS) body.append(h('div', { class: 'kv' }, h('b', {}, k), h('div', {}, d)));
          }
        };
        UI.bind(() => { const k = ui.tab + JSON.stringify(D().done || {}); if (k !== shown) render(); });
        const tabs = h('div', { class: 'help-tabs' }, ...[['ex', 'Übungen'], ['pages', 'Seiten'], ['keys', 'Tastenkürzel'], ['terms', 'Begriffe']].map(([k, l]) => UI.btn(l, { on: () => ui.tab === k, onCls: 'on-blue', click: () => { ui.tab = k; } })));
        return h('div', { class: 'help' }, tabs, body);
      },
    });
  }
  function close() { UI.closeWin('help'); }
  return { open, close, check, visited, flag, EX };
})();
