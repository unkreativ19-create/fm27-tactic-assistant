#!/usr/bin/env python3
"""FM27 Tactic Assistant - lokale Desktop-App.

Startet einen Server auf 127.0.0.1, liefert die gebaute Oberfläche aus und
bietet eine kleine API:
    GET  /api/health   Status (fmsave vorhanden?)
    GET  /api/saves    gefundene Spielstände in den FM27-Ordnern
    POST /api/scan     {"savePath": "..."} -> Snapshot + Feldbericht

Die App verbindet sich also lokal mit dem Spielstand: kein Cloud-Zugriff,
kein Schreibzugriff auf das Spiel, nur Lesen.
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import os
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace

VERSION = "1.0.0"
DEFAULT_PORT = 8765


def app_root() -> Path:
    bundled = getattr(sys, "_MEIPASS", None)
    if bundled:
        return Path(bundled)
    return Path(__file__).resolve().parent


ROOT = app_root()
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / "bridge"))

try:
    import fm27_bridge  # noqa: E402
    BRIDGE_ERROR = ""
except Exception as exc:  # noqa: BLE001 - Fehler wird an die Oberfläche gemeldet
    fm27_bridge = None
    BRIDGE_ERROR = f"{type(exc).__name__}: {exc}"


def fmsave_available() -> bool:
    try:
        import fmsave  # noqa: F401,PLC0415
        return True
    except Exception:  # noqa: BLE001
        return False


def save_directories() -> list[Path]:
    """Typische FM27-Ordner unter Windows, macOS und Linux."""
    home = Path.home()
    documents = [home / "Documents", home / "OneDrive" / "Documents", home / "Dokumente"]
    names = ["Football Manager 2027", "Football Manager 27"]
    candidates: list[Path] = []
    for folder in documents:
        for name in names:
            candidates.append(folder / "Sports Interactive" / name / "games")
    local = os.environ.get("LOCALAPPDATA")
    if local:
        for name in names:
            candidates.append(Path(local) / "Sports Interactive" / name / "games")
    for name in names:
        candidates.append(
            home / "Library" / "Application Support" / "Sports Interactive" / name / "games"
        )
    seen: set[str] = set()
    unique: list[Path] = []
    for candidate in candidates:
        key = str(candidate).lower()
        if key not in seen:
            seen.add(key)
            unique.append(candidate)
    return unique


def list_saves() -> list[dict]:
    result: list[dict] = []
    for directory in save_directories():
        exists = directory.is_dir()
        saves = []
        if exists:
            try:
                for path in sorted(directory.glob("*.fm")):
                    stat = path.stat()
                    saves.append({
                        "name": path.stem,
                        "path": str(path),
                        "sizeMb": round(stat.st_size / 1_048_576, 1),
                        "modified": __import__("datetime").datetime.fromtimestamp(stat.st_mtime).isoformat(timespec="minutes"),
                    })
            except OSError as error:
                result.append({"path": str(directory), "exists": True, "saves": [], "error": str(error)})
                continue
        result.append({"path": str(directory), "exists": exists, "saves": saves})
    return result


def scan_save(save_path: str) -> dict:
    if fm27_bridge is None:
        return {"ok": False, "error": f"Brücke nicht ladbar: {BRIDGE_ERROR}"}
    try:
        import fmsave  # noqa: PLC0415
    except ImportError:
        return {
            "ok": False,
            "needsFmsave": True,
            "error": "fmsave fehlt. Einmalig installieren: py -3.12 -m pip install fmsave",
        }

    path = Path(save_path)
    if not path.exists():
        return {"ok": False, "error": f"Spielstand nicht gefunden: {path}"}

    report = fm27_bridge.FieldReport()
    args = SimpleNamespace(save=str(path), competition_names=None)
    try:
        with fmsave.open(str(path)) as save:
            snapshot = fm27_bridge.build_snapshot(save, args, report)
    except Exception as error:  # noqa: BLE001 - Fehler samt Bericht zurückgeben
        report.failed("Spielstand", "Öffnen/Lesen", error)
        return {
            "ok": False,
            "error": f"{type(error).__name__}: {error}",
            "report": report.render(),
            "summary": report.summary(),
        }

    return {
        "ok": True,
        "snapshot": snapshot,
        "report": report.render(),
        "summary": report.summary(),
        "warnings": snapshot.get("warnings", []),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = f"FM27TacticAssistant/{VERSION}"

    def log_message(self, fmt: str, *args) -> None:  # ruhiger Log
        sys.stderr.write(f"[{self.log_date_time_string()}] {fmt % args}\n")

    def _send_json(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _serve_static(self, path: str) -> None:
        relative = path.lstrip("/") or "index.html"
        target = (DIST / relative).resolve()
        try:
            target.relative_to(DIST.resolve())
        except ValueError:
            self._send_json({"error": "ungültiger Pfad"}, 400)
            return
        if not target.is_file():
            target = DIST / "index.html"
        if not target.is_file():
            self._send_json({"error": "Oberfläche fehlt. Bitte 'npm run build' ausführen."}, 503)
            return
        mime, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802
        if self.path.startswith("/api/health"):
            self._send_json({
                "ok": True,
                "version": VERSION,
                "bridge": fm27_bridge is not None,
                "bridgeError": BRIDGE_ERROR,
                "fmsave": fmsave_available(),
                "appRoot": str(ROOT),
            })
            return
        if self.path.startswith("/api/saves"):
            self._send_json({"ok": True, "directories": list_saves()})
            return
        self._serve_static(self.path.split("?", 1)[0])

    def do_POST(self) -> None:  # noqa: N802
        if not self.path.startswith("/api/scan"):
            self._send_json({"error": "unbekannt"}, 404)
            return
        length = int(self.headers.get("Content-Length") or 0)
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            self._send_json({"ok": False, "error": "ungültiges JSON"}, 400)
            return
        save_path = str(payload.get("savePath") or "").strip()
        if not save_path:
            self._send_json({"ok": False, "error": "savePath fehlt"}, 400)
            return
        self._send_json(scan_save(save_path))


def main() -> int:
    parser = argparse.ArgumentParser(description="FM27 Tactic Assistant lokal starten.")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--print-paths", action="store_true", help="nur die Spielstand-Ordner anzeigen")
    args = parser.parse_args()

    if args.print_paths:
        for directory in save_directories():
            print(("gefunden " if directory.is_dir() else "fehlt    ") + str(directory))
        return 0

    url = f"http://127.0.0.1:{args.port}/"
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"FM27 Tactic Assistant {VERSION}")
    print(f"  Oberfläche: {url}")
    print(f"  fmsave:     {'installiert' if fmsave_available() else 'FEHLT (py -3.12 -m pip install fmsave)'}")
    print(f"  Brücke:     {'bereit' if fm27_bridge else 'Fehler: ' + BRIDGE_ERROR}")
    print("  Beenden mit Strg+C")
    if not args.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBeendet.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
