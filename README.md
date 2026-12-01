# Konsolen-Trainer

Ein inoffizieller Übungs-Simulator für die Remote-Bedienoberfläche der mc²-Mischpulte (mxGUI). Damit lässt sich das Bedienkonzept im Browser kennenlernen und ausprobieren, ohne Konsole und ohne Installation.

> Hinweis: Dies ist kein Produkt der Lawo AG und steht in keiner Verbindung zu ihr. Marken- und Produktnamen gehören ihren jeweiligen Inhabern. Der Code, die Grafiken und die Texte sind eigenständig erstellt.

## Starten

- **Einfachste Variante:** `dist/konsolen-trainer.html` herunterladen und per Doppelklick im Browser öffnen. Die Datei enthält alles und funktioniert auch offline. Nur die Schriftart Inter wird bei Internetverbindung nachgeladen.
- **Aus dem Quellcode:** `index.html` direkt öffnen oder einen lokalen Webserver starten:

```bash
python3 -m http.server 8000
```

Danach `http://localhost:8000` aufrufen. Die Oberfläche ist auf 1920 × 1080 ausgelegt und skaliert sich auf das Browserfenster. Am besten am Desktop oder auf einem Tablet im Querformat nutzen.

## Was der Trainer kann

- **Start wie im Original:** Product Selection (mc² 36 / 56 / 96), Bootvorgang, Start im Offline-Modus (localhost). Offline gibt es noch keine externen Signale und kein Audio.
- **Online/Offline:** Unter Settings → Connection lassen sich vier simulierte Konsolen verbinden: Studio 1 (Konzert), Studio 2 (Nachrichten), Ü-Wagen (Sport) und Studio 3 (Oper). Online laufen Pegel und Meter. Bei falscher Emulation schlägt die Verbindung fehl.
- **Alle Seiten des Page-Menüs:**
  - Signal List
  - Bus Assign, Buses Reverse, Automix, VCA Map
  - Main Display, Channel Config
  - Metering 1–4, Main Faders
  - System Settings, DSP Configuration, Custom Functions, Command Triggers
  - Snapshot List, Cuelist, Trim, Iso und Fade Sets
  - Production List, File Transfer
  - Extra Buttons, Monitoring Panel
  - Strip Assign (neues Layout ab Software 10.12) und Strip Faders (klassische Faderansicht)
- **Neue Strip-Assign-Seite:** oben „Strips“ mit einer Zeile pro Bank (Strips 1–16 | Main | Strips 17–32), Streifen mit Meter, senkrechter Beschriftung und Farbleiste; Werkzeuge Move, Duplicate, Swap, Remove, Label, Color, Access, Flip Layer und View. Unten die einblendbare Channel List nach Kanaltyp, aus der Kanäle per Klick oder Ziehen auf Streifen gelegt werden.
- **Access/Assign-Fenster** (Strg+Q): Kanalwahl per Tastenfeld, Streifenzuweisung (z. B. FIRST LAST), Bänke und Layer, Labels, Copy/Reset, Couple/Link, Module ISO.
- **Pegelsimulation:** Gain, EQ und Filter, Gate, Expander, Kompressor, Limiter, De-Esser, Fader, VCA, Mute-Gruppen, Automix, Busse, Monitoring und Loudness wirken sich auf die Meter aus.
- **Speichern:** Produktionen, Snapshots, Presets und Konfiguration werden echt gespeichert und wieder geladen, inklusive Snapshot-Isolates und Überblendungen aus der Cuelist.
- **Lernhilfe** (F1 oder ? → Lernhilfe): 17 Übungen mit automatischer Erfolgskontrolle, dazu eine Seitenübersicht, die Tastenkürzel und ein Glossar.

## Bedienung in Kürze

| Aktion | So geht's |
| --- | --- |
| Seite wechseln | Seitenmenü (☰) oder Strg+1 … Strg+9; falls der Browser das abfängt: Alt+Umschalt+Ziffer |
| Vorherige/nächste Seite | Pfeile neben dem Seitenmenü oder Alt+← / Alt+→ |
| Wert ändern | Feld anklicken, dann ↑/↓, Mausrad oder Zahl tippen + Enter |
| Kontextmenü | Rechtsklick (Listen, Meter, Modul-„…“) |
| Access/Assign | Window → Access/Assign oder Strg+Q |

## Projektstruktur

```
index.html          Einstiegsseite (lädt CSS und JS einzeln)
css/                Stylesheets (Grundgerüst und Seiten)
js/util.js          Hilfsfunktionen und Icons
js/model.js         Datenmodell, Konsolen, Signale, Demo-Produktionen
js/dsp.js           Frequenzgänge (EQ/Filter) und Dynamik-Kennlinien
js/engine.js        Pegelsimulation, Busse, Monitoring, Loudness, Timecode
js/ui.js            UI-Bausteine (Buttons, Wertefelder, Menüs, Fenster, Dialoge)
js/widgets.js       Fader, Meter, Grafiken
js/app.js           Systeme, Online/Offline, Speicherung
js/shell.js         Fenster, Kopfzeile, Statusleiste, Navigation, Tastatur
js/ops.js           Kanal-Operationen (Link, Couple, Presets, Copy/Reset)
js/access-assign.js Access/Assign-Fenster und Desk-Operationen
js/pages/*.js       die einzelnen Displays (strip-assign-new.js = neue Strip-Assign-Seite)
js/help.js          Lernhilfe und Übungen
js/startup.js       Product Selection, Boot, Connection, Info, Updater
build.py            erzeugt dist/konsolen-trainer.html als Einzeldatei
```

Nach Änderungen am Quellcode die Einzeldatei neu bauen:

```bash
python3 build.py
```

## Daten

Alle Einstellungen, Produktionen und Snapshots werden nur im `localStorage` des jeweiligen Browsers gespeichert. Unter ? → Info lässt sich der Trainer vollständig zurücksetzen.

## Grenzen der Simulation

- Kein hörbares Audio, die Pegel werden simuliert.
- Automation (Mixes, Pass Tree, Locators), Plug-ins und AMBIT-Upmix sind nicht nachgebildet.
- Die Kanaltypen MON, GPC, SUR und RPx sind nicht konfiguriert.
- Einzelne Tasten im Access/Assign-Fenster sind vereinfacht umgesetzt.

## Grundlage

Aufbau und Abläufe orientieren sich an der öffentlichen Dokumentation:

- [mxGUI – User Manual](https://docs.lawo.com/audio-production-mc-mixing-consoles/mxgui-user-manual)
- [mc²56 – Operation](https://docs.lawo.com/audio-production-mc-mixing-consoles/mc56/mc56-operation)
