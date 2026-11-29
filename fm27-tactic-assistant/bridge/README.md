# FM27 Bridge — Spielstand → Tactic Assistant

Die Brücke liest deinen FM27-Spielstand **read-only** und erzeugt eine JSON-Datei,
die der Tactic Assistant importiert: Kader, Spielplan, Gegner, Ergebnisse.

Grundlage ist [fmsave](https://github.com/rhiever/fmsave) (MIT, Open Source):
keine Netzwerkverbindung, kein Speicherzugriff, keine Änderung am Spielstand.

## Einmalige Einrichtung (Windows 11)

1. Python 3.12 oder neuer installieren (python.org, „Add Python to PATH").
2. Im Projektordner:

```bat
py -3.12 -m pip install fmsave
```

## Spielstand exportieren

Spielstand-Pfad (meist):

```
C:\Users\<Du>\Documents\Sports Interactive\Football Manager 2027\games\<karriere>.fm
```

Läuft FM27 gerade, kopiere die Datei zuerst und lies die Kopie:

```bat
py -3.12 fm27_bridge.py --save "C:\Pfad\karriere.fm" --out fm27-snapshot.json
```

Ligennamen fehlen im Spielstand. Optional eine CSV mit `database_id,name` mitgeben:

```bat
py -3.12 fm27_bridge.py --save "...\karriere.fm" --competition-names liga-namen.csv
```

Ohne Spielstand testen:

```bat
py -3.12 fm27_bridge.py --demo --out fm27-snapshot.json
```

## Feldbericht lesen

Jeder Lauf endet mit einem Bericht: pro Feld steht, ob es **gelesen**, **teilweise**
gelesen, **geschätzt**, **abgeleitet** oder **fehlt** – inklusive Fehlern beim Lesen.
Zusätlich schreibt `--report-out bericht.txt` den Bericht als Datei (praktisch zum Teilen).

```text
Spieler (23)
  gelesen     Name                   23/23
  gelesen     Attribute              23/23      Ø 31.4 von 32 Werten pro Spieler
  geschätzt   Marktwert              23/23      transfer_value; >= 100.000 roh / 1.000.000 -> Mio
  geschätzt   Gehalt                 22/23      contract.wage × 52 / 1.000.000 -> Mio/Jahr
  geschätzt   Frische                23/23      raw_condition; > 100 auf /100 normiert
  fehlt       Moral                             wird im Spielstand nicht gespeichert
```

Die Schätzformeln stehen zusätzlich maschinenlesbar unter `estimates` im Snapshot,
der komplette Bericht unter `report`. Die App zeigt beim Import eine Kurzfassung.

## Desktop-App (empfohlen)

Statt Snapshot-Datei hin und her zu schieben, kannst du die App lokal starten:

**Schnellstart ohne Bauen** – `start_windows.bat` doppelklicken. Sie baut die
Oberfläche, installiert fmsave und startet den lokalen Server; der Browser
öffnet `http://127.0.0.1:8765`. Im Tab **Kader** erscheint „FM27-Verbindung“:
Spielstand auswählen → „Verbinden & analysieren“.

**Echte EXE** – `build_exe.bat` doppelklicken. Voraussetzung: Python 3.12 und Node.
Das Skript baut die Oberfläche und packt sie mit Server und Brücke in
`release\FM27TacticAssistant.exe`. Diese Datei startet die App per Doppelklick,
kein Python nötig (fmsave ist eingepackt).

Beim Verbinden passiert automatisch:
1. Spielstand lesen (read-only) und Feldbericht anzeigen.
2. Kader, Spielplan, Gegner und Ergebnisse übernehmen.
3. Für **jedes kommende Spiel** Taktik, Rollen und Anpassungen berechnen.

## In die App laden

1. Tactic Assistant öffnen → **Kader** → „FM27-Snapshot laden".
2. `fm27-snapshot.json` auswählen.
3. Verein, Spieler, Spielplan und Gegnerprofile werden übernommen.

Danach: **Gegner** → Spiele analysieren, **Taktik** → Varianten, **Live** → Spieltag.

## Was automatisch kommt

| Daten | Quelle im Spielstand |
| --- | --- |
| Kader, Attribute, CA/PA, Verträge, Werte | `players()` |
| Spielplan und Ergebnisse | `fixtures()` |
| Gegnerstärke (Top-11-Schnitt CA) | `players()` je Gegnerclub |
| Gegnerstil (Heuristik aus Attributen) | Pass-/Technik- vs. Lauf-/Kraftprofil |
| Schlüsselspieler | höchster CA im Gegnerkader |
| Verletzungen/Sperren | `suspensions()` |

## Grenzen (ehrlich)

- **Kein Schreiben ins Spiel.** Taktik, Aufstellung und Wechsel trägst du weiterhin im FM27-UI ein; die App liefert das fertige Blatt.
- **Nur lesend, nur Einzelspieler.** Online-Karrieren sind nicht vorgesehen.
- **Build-abhängig:** fmsave deckt FM27 `27.0.0+2486695` vollständig ab; andere Builds laufen als „unverified".
- **Heuristiken:** Marktwert, Gehalt und Frische werden aus Rohwerten umgerechnet und im Feldbericht als *geschätzt* markiert. Gegnerstil ist eine Ableitung aus Attributen, keine Ingame-Taktik.
- **xG** steht nur zur Verfügung, wenn der Spielstand es hergibt; sonst im Live-Modul manuell eintragen.
