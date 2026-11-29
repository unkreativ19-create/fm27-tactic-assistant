# FM27 Tactic Assistant — Ultimate Edition

Lokale Analyse- und Automatisierungs-App für Football Manager 27. Liest deinen
Spielstand (read-only), berechnet für jedes kommende Spiel Taktik, Rollen,
Instruktionen und Gegneranpassungen.

## Was es gibt — und was nicht

| Datei | Zweck |
| --- | --- |
| `start_windows.bat` | Startet die App sofort (braucht Python 3.12 + Node.js) |
| `build_exe.bat` | Baut `release\FM27TacticAssistant.exe` (auf Windows ausführen) |
| `app_server.py` | Lokaler Server: Oberfläche + Spielstand-API auf 127.0.0.1:8765 |
| `bridge/fm27_bridge.py` | CLI: Spielstand → Snapshot-JSON + Feldbericht |
| `src/` | Oberfläche (React/TypeScript), Build nach `dist/` |

**Es liegt keine fertige EXE im Projekt.** Eine Windows-EXE muss auf Windows
gebaut werden (PyInstaller kann nicht von Linux cross-kompilieren).

## Schnellstart (Windows)

1. Projektordner auf den PC holen (ZIP entpacken oder Repo klonen).
2. `start_windows.bat` doppelklicken.
3. Im Browser (öffnet automatisch) → **Kader** → „FM27-Verbindung":
   Spielstand wählen → „Verbinden & analysieren".
4. Automatisch: Kader, Spielplan, Gegner, Ergebnisse + Spielpläne für alle
   kommenden Partien.

## EXE bauen

`build_exe.bat` doppelklicken. Ergebnis: `release\FM27TacticAssistant.exe`
(kein Python nötig, fmsave ist eingepackt). Voraussetzungen: Python 3.12, Node.js.

Ohne lokale Tools: GitHub Actions baut die EXE automatisch
(`.github/workflows/build-windows.yml` → Artifact „FM27TacticAssistant-windows").

## Grenzen

- **Nur lesen.** Taktik und Aufstellung trägst du im FM27-Interface ein; die App
  liefert das fertige Blatt. Kein Schreibzugriff, keine Speichermanipulation.
- **Kein Live-Sync.** Der Spielstand wird beim Klick gelesen, nicht fortlaufend.
- **Build-abhängig.** fmsave deckt FM27 `27.0.0+2486695` vollständig ab; andere
  Builds laufen als „unverified". Der Feldbericht zeigt, was dein Build liefert.
- **Schätzungen** (Marktwert, Gehalt, Frische) sind im Bericht markiert.
- Nur Einzelspieler-Karrieren.
