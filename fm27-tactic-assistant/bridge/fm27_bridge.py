#!/usr/bin/env python3
"""FM27 Bridge - liest einen Football-Manager-27-Spielstand (read-only) und
schreibt einen Snapshot, den der FM27 Tactic Assistant importiert.

Jeder Lauf gibt einen Feldbericht aus: was gelesen wurde, was fehlt, was nur
geschätzt oder abgeleitet ist - und welche Lesefehler aufgetreten sind.

Aufruf (Windows):
    py -3.12 fm27_bridge.py --save "C:\\Users\\Du\\Documents\\Sports Interactive\\Football Manager 2027\\games\\karriere.fm"

Ohne Spielstand testen:
    py -3.12 fm27_bridge.py --demo --out fm27-snapshot.json

fmsave ist read-only: keine Netzwerkverbindung, kein Speicherzugriff, keine
Änderung am Spielstand. Quelle: https://github.com/rhiever/fmsave (MIT).
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import traceback
from datetime import date, datetime, timezone
from pathlib import Path

SCHEMA = "fm27-tactic-assistant/snapshot@1"

ATTR_MAP = {
    "pace": "pac", "acceleration": "acc", "stamina": "sta", "strength": "str",
    "agility": "agi", "jumping_reach": "jum", "work_rate": "wor", "technique": "tec",
    "passing": "pas", "dribbling": "dri", "finishing": "fin", "long_shots": "lon",
    "crossing": "cro", "heading": "hea", "marking": "mar", "tackling": "tac",
    "positioning": "pos", "anticipation": "ant", "off_the_ball": "otb", "vision": "vis",
    "decisions": "dec", "composure": "cmp", "concentration": "cnt", "teamwork": "tea",
    "flair": "fla", "aggression": "agg", "reflexes": "ref", "handling": "han",
    "kicking": "kic", "command_of_area": "cmd", "aerial_reach": "aer",
    "communication": "com",
}

POSITIONS = ("GK", "DC", "DL", "DR", "WBL", "WBR", "DM", "MC", "ML", "MR", "AMC", "AML", "AMR", "ST")

STATUS_ORDER = {"gelesen": 0, "teilweise": 1, "geschätzt": 2, "abgeleitet": 3, "fehlt": 4, "FEHLER": 5}


class FieldReport:
    """Sammelt pro Feld, ob es gelesen, geschätzt, abgeleitet oder nicht verfügbar ist."""

    def __init__(self) -> None:
        self.entries: list[dict] = []
        self.errors: list[dict] = []

    def add(self, area: str, field: str, status: str, count: int | None = None,
            total: int | None = None, note: str = "") -> None:
        entry = {"area": area, "field": field, "status": status, "count": count, "total": total, "note": note}
        self.entries.append(entry)
        if status == "FEHLER":
            self.errors.append({"area": area, "field": field, "note": note})

    def read(self, area: str, field: str, count: int | None = None, total: int | None = None, note: str = "") -> None:
        if count is not None and total is not None and count < total:
            self.add(area, field, "teilweise" if count > 0 else "fehlt", count, total, note)
        else:
            self.add(area, field, "gelesen", count, total, note)

    def missing(self, area: str, field: str, note: str = "") -> None:
        self.add(area, field, "fehlt", None, None, note)

    def estimated(self, area: str, field: str, count: int, total: int, note: str) -> None:
        self.add(area, field, "geschätzt" if count > 0 else "fehlt", count, total, note)

    def derived(self, area: str, field: str, note: str = "") -> None:
        self.add(area, field, "abgeleitet", None, None, note)

    def failed(self, area: str, field: str, error: BaseException | str) -> None:
        self.add(area, field, "FEHLER", None, None, f"{type(error).__name__}: {error}" if isinstance(error, BaseException) else str(error))

    def summary(self) -> dict[str, int]:
        counts = {"gelesen": 0, "teilweise": 0, "geschätzt": 0, "abgeleitet": 0, "fehlt": 0, "FEHLER": 0}
        for entry in self.entries:
            counts[entry["status"]] = counts.get(entry["status"], 0) + 1
        return counts

    def render(self) -> str:
        lines: list[str] = []
        current_area = None
        for entry in self.entries:
            if entry["area"] != current_area:
                current_area = entry["area"]
                lines.append("")
                lines.append(current_area)
            count = ""
            if entry["count"] is not None and entry["total"] is not None:
                count = f"{entry['count']}/{entry['total']}"
            elif entry["count"] is not None:
                count = str(entry["count"])
            lines.append(
                f"  {entry['status']:<11} {entry['field']:<22} {count:<9} {entry['note']}".rstrip()
            )
        counts = self.summary()
        lines.append("")
        lines.append(
            "Zusammenfassung: "
            + ", ".join(f"{value} {key}" for key, value in counts.items() if value)
        )
        if self.errors:
            lines.append(f"Fehler: {len(self.errors)} - siehe Abschnitt FEHLER oben.")
        return "\n".join(lines)

    def to_dict(self) -> dict:
        return {"entries": self.entries, "errors": self.errors, "summary": self.summary()}


def norm_position(raw: str) -> str | None:
    """'D (C)' -> 'DC', 'AM (R)' -> 'AMR', 'GK' -> 'GK'."""
    text = str(raw).upper().replace(" ", "")
    side = "C"
    match = re.search(r"\(([LRC])\)", text)
    if match:
        side = match.group(1)
        text = text[: match.start()]
    if text.startswith("GK"):
        return "GK"
    if text.startswith("WB"):
        return {"R": "WBR", "L": "WBL"}.get(side)
    if text.startswith("DM"):
        return "DM"
    if text.startswith("AM"):
        return {"C": "AMC", "R": "AMR", "L": "AML"}[side]
    if text.startswith("D"):
        return {"C": "DC", "R": "DR", "L": "DL"}[side]
    if text.startswith("M"):
        return {"C": "MC", "R": "MR", "L": "ML"}[side]
    if text.startswith("ST") or text.startswith("S(") or text == "S":
        return "ST"
    return None


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def ability_20(ca: float | None) -> int:
    """CA/PA liegen auf einer 0-200-Skala, die App rechnet auf 1-20."""
    if not ca:
        return 10
    return int(clamp(round(ca / 10), 1, 20))


def as_int(value, default: int = 0) -> int:
    try:
        if value is None:
            return default
        return int(value)
    except (TypeError, ValueError):
        return default


def year_of(value) -> int | None:
    if value is None:
        return None
    if isinstance(value, (datetime, date)):
        return value.year
    match = re.search(r"(19|20)\d{2}", str(value))
    return int(match.group(0)) if match else None


def iso_date(value) -> str:
    if isinstance(value, (datetime, date)):
        return value.date().isoformat() if isinstance(value, datetime) else value.isoformat()
    text = str(value or "")
    match = re.search(r"\d{4}-\d{2}-\d{2}", text)
    return match.group(0) if match else text[:10]


def money_mio(value) -> float:
    """Rechnet einen Rohbetrag in Mio. Euro um - die Umrechnung wird ausgewiesen."""
    amount = float(value or 0)
    if amount >= 100_000:
        return round(amount / 1_000_000, 1)
    return round(amount, 1)


def condition_100(raw) -> int:
    """Rohe Frische auf 0-100 normieren - wird als Schätzung ausgewiesen."""
    value = as_int(raw, 100)
    if value > 100:
        value = round(value / 100)
    return int(clamp(value, 0, 100))


def get_field(container, name: str):
    if container is None:
        return None
    if isinstance(container, dict):
        return container.get(name)
    return getattr(container, name, None)


def squad_players(save, club_uid: int, report: FieldReport, area: str = "Spieler") -> tuple[list[dict], dict[str, int]]:
    """Liest einen Kader und protokolliert die Feldabdeckung."""
    stats = {
        "players": 0, "name": 0, "age": 0, "position": 0, "position_unmapped": 0,
        "ca": 0, "pa": 0, "attrs": 0, "attrs_total": 0, "contract": 0,
        "contract_end": 0, "wage": 0, "value": 0, "condition": 0, "suspensions": 0,
        "attr_keys": {target: 0 for target in ATTR_MAP.values()},
    }
    players: list[dict] = []
    try:
        table = save.players().where(club_uid=club_uid)
        rows = table.to_dicts()
    except Exception as error:  # noqa: BLE001 - Lesefehler werden berichtet, nicht geschluckt
        report.failed(area, "Kadertabelle", error)
        return players, stats

    for row in rows:
        stats["players"] += 1
        name = row.get("name") or row.get("full_name")
        if name:
            stats["name"] += 1
        age = row.get("age")
        if age is not None:
            stats["age"] += 1

        natural = row.get("natural_positions") or ()
        mapped = [pos for pos in (norm_position(item) for item in natural) if pos]
        if mapped:
            stats["position"] += 1
        elif natural:
            stats["position_unmapped"] += 1

        ability = row.get("ability")
        ca = get_field(ability, "current")
        pa = get_field(ability, "potential")
        if ca is not None:
            stats["ca"] += 1
        if pa is not None:
            stats["pa"] += 1

        attributes = row.get("attributes")
        attrs = {}
        for source, target in ATTR_MAP.items():
            value = get_field(attributes, source)
            if value is not None:
                attrs[target] = int(clamp(int(value), 1, 20))
        if attrs:
            stats["attrs"] += 1
            stats["attrs_total"] += len(attrs)
        for key in attrs:
            stats["attr_keys"][key] = stats["attr_keys"].get(key, 0) + 1

        contract = row.get("contract")
        if contract is not None:
            stats["contract"] += 1
        if year_of(get_field(contract, "end")) is not None:
            stats["contract_end"] += 1
        if get_field(contract, "wage") is not None:
            stats["wage"] += 1
        if row.get("transfer_value") is not None:
            stats["value"] += 1
        if row.get("raw_condition") is not None:
            stats["condition"] += 1
        if row.get("suspensions"):
            stats["suspensions"] += 1

        players.append({
            "name": name or "Unbekannt",
            "pos": mapped[0] if mapped else "MC",
            "alt": mapped[1:4],
            "age": as_int(age, 25),
            "ability": ability_20(ca),
            "potential": ability_20(pa),
            "attrs": attrs,
            "condition": condition_100(row.get("raw_condition")),
            "contractUntil": year_of(get_field(contract, "end")),
            "value": money_mio(row.get("transfer_value")),
            "wage": round(float(get_field(contract, "wage") or 0) * 52 / 1_000_000, 2),
            "status": "suspended" if row.get("suspensions") else "fit",
        })

    if stats["players"] == 0:
        report.missing(area, "Kader", f"keine Spieler für club_uid {club_uid}")
        return players, stats

    total = stats["players"]
    report.read(area, "Name", stats["name"], total)
    report.read(area, "Alter", stats["age"], total)
    if stats["position"] == 0:
        report.missing(area, "Position", f"{stats['position_unmapped']} Spieler mit unbekanntem Kürzel")
    else:
        report.read(area, "Position", stats["position"], total,
                    f"{stats['position_unmapped']} unbekannte Kürzel" if stats["position_unmapped"] else "")
    report.read(area, "Fähigkeit (CA)", stats["ca"], total, "0-200, in der App /10 auf 1-20")
    report.read(area, "Potential (PA)", stats["pa"], total, "0-200, in der App /10 auf 1-20")
    if stats["attrs"] == 0:
        report.missing(area, "Attribute")
    else:
        average = stats["attrs_total"] / stats["attrs"]
        absent = sorted(key for key, count in stats["attr_keys"].items() if count == 0)
        note = f"Ø {average:.1f} von {len(ATTR_MAP)} Werten pro Spieler"
        if absent:
            note += f"; nie gelesen: {', '.join(absent)}"
        report.read(area, "Attribute", stats["attrs"], total, note)
    report.read(area, "Vertrag", stats["contract"], total)
    report.read(area, "Vertragsende", stats["contract_end"], total)
    report.estimated(area, "Marktwert", stats["value"], total,
                     "transfer_value; >= 100.000 roh / 1.000.000 -> Mio")
    report.estimated(area, "Gehalt", stats["wage"], total,
                     "contract.wage × 52 / 1.000.000 -> Mio/Jahr")
    report.estimated(area, "Frische", stats["condition"], total,
                     "raw_condition; > 100 auf /100 normiert")
    report.missing(area, "Moral", "wird im Spielstand nicht gespeichert")
    report.missing(area, "Form", "wird im Spielstand nicht gespeichert")
    if stats["suspensions"]:
        report.read(area, "Sperren", stats["suspensions"], total)
    else:
        report.read(area, "Sperren", 0, None, "keine aktiven Sperren")
    return players, stats


def infer_style(players: list[dict]) -> str:
    def avg(keys: set[str]) -> float:
        values = [player["attrs"].get(key, 10) for player in players for key in keys if key in player["attrs"]]
        return sum(values) / len(values) if values else 10

    passing = avg({"pas", "tec", "vis"})
    physical = avg({"str", "hea", "jum"})
    running = avg({"wor", "sta"})
    pace = avg({"pac", "acc"})
    if passing >= max(physical, running, pace) + 0.4:
        return "possession"
    if running >= max(passing, physical, pace) + 0.4:
        return "high-press"
    if physical >= max(passing, running, pace) + 0.4:
        return "direct"
    if pace >= max(passing, running, physical) + 0.4:
        return "counter"
    return "balanced"


def opponent_profiles(save, club_uid: int, fixtures: list[dict], report: FieldReport) -> dict[int, dict]:
    profiles: dict[int, dict] = {}
    uids = sorted({fixture["opponentUid"] for fixture in fixtures if fixture.get("opponentUid") is not None})
    found = 0
    for uid in uids:
        sub = FieldReport()
        try:
            players, _stats = squad_players(save, uid, sub, area="Gegnerkader")
        except Exception as error:  # noqa: BLE001 - ein Club darf fehlen, der Rest läuft weiter
            report.failed("Gegner", f"Kader club_uid {uid}", error)
            continue
        for error in sub.errors:
            report.failed("Gegner", f"Kader club_uid {uid}", error["note"])
        if not players:
            report.add("Gegner", f"Kader club_uid {uid}", "fehlt", 0, None, "kein Kader lesbar")
            continue
        found += 1
        top = sorted(players, key=lambda player: player["ability"], reverse=True)[:11]
        strength = int(clamp(round(sum(player["ability"] for player in top) / len(top)), 1, 20))
        profiles[uid] = {
            "clubUid": uid,
            "strength": strength,
            "style": infer_style(top),
            "keyPlayer": max(players, key=lambda player: player["ability"])["name"],
        }
    report.derived("Gegner", "Stärke", f"{found}/{len(uids)} Gegner aus Top-11-CA abgeleitet")
    report.derived("Gegner", "Stil", "Heuristik aus Pass-/Kraft-/Laufprofil")
    report.derived("Gegner", "Schlüsselspieler", "höchster CA im Gegnerkader")
    return profiles


def build_snapshot(save, args, report: FieldReport) -> dict:
    warnings: list[str] = []
    try:
        info = save.info()
        report.read("Spielstand", "Info", None, None, str(info)[:80])
    except Exception as error:  # noqa: BLE001
        report.failed("Spielstand", "Info", error)

    managed = save.managed_clubs()
    if not managed:
        raise SystemExit("Kein verwalteter Verein im Spielstand gefunden (bist du zwischen Jobs?).")
    club = managed[0]
    club_uid = as_int(getattr(club, "club_uid", 0))
    club_name = getattr(club, "club_name", None) or "Mein Verein"

    report.read("Verein", "Name", None, None, club_name)
    report.read("Verein", "club_uid", None, None, str(club_uid))
    balance = getattr(club, "balance", None)
    if balance is None:
        report.missing("Verein", "Budget", "balance nicht im Spielstand")
    else:
        report.estimated("Verein", "Budget", 1, 1, "balance >= 100.000 roh / 1.000.000 -> Mio")
    report.missing("Verein", "Liga", "Wettbewerbsnamen brauchen --competition-names")

    players, _stats = squad_players(save, club_uid, report, area="Spieler")
    if not players:
        warnings.append("Keine Spieler für den verwalteten Verein gelesen.")
        report.missing("Spieler", "Kader", "0 Spieler")

    try:
        fixture_rows = save.fixtures().to_dicts()
        report.read("Spielplan", "Tabelle", None, None, f"{len(fixture_rows)} Zeilen gesamt")
    except Exception as error:  # noqa: BLE001
        report.failed("Spielplan", "Tabelle", error)
        fixture_rows = []

    fixtures: list[dict] = []
    results: list[dict] = []
    with_competition = 0
    with_goals = 0
    for row in fixture_rows:
        home = as_int(row.get("home_club_uid"), -1)
        away = as_int(row.get("away_club_uid"), -1)
        if club_uid not in (home, away):
            continue
        is_home = home == club_uid
        opponent_uid = away if is_home else home
        opponent = (row.get("away_club_name") if is_home else row.get("home_club_name")) or "Gegner"
        goals_for = row.get("home_goals") if is_home else row.get("away_goals")
        goals_against = row.get("away_goals") if is_home else row.get("home_goals")
        if row.get("competition_name"):
            with_competition += 1
        if goals_for is not None and goals_against is not None:
            with_goals += 1
        entry = {
            "date": iso_date(row.get("date")),
            "opponentUid": opponent_uid,
            "opponent": opponent,
            "venue": "home" if is_home else "away",
            "competition": row.get("competition_name"),
            "played": bool(row.get("played")),
            "goalsFor": as_int(goals_for) if goals_for is not None else None,
            "goalsAgainst": as_int(goals_against) if goals_against is not None else None,
        }
        fixtures.append(entry)
        if entry["played"] and entry["goalsFor"] is not None and entry["goalsAgainst"] is not None:
            results.append({
                "date": entry["date"],
                "opponent": entry["opponent"],
                "venue": entry["venue"],
                "goalsFor": entry["goalsFor"],
                "goalsAgainst": entry["goalsAgainst"],
            })

    fixtures.sort(key=lambda fixture: fixture["date"])
    total_fixtures = len(fixtures)
    if total_fixtures == 0:
        report.missing("Spielplan", "Spiele des Vereins", "keine Spiele mit dieser club_uid gefunden")
    else:
        report.read("Spielplan", "Spiele des Vereins", total_fixtures, None, f"{len(results)} gespielt")
    report.read("Spielplan", "Datum", total_fixtures, total_fixtures)
    report.read("Spielplan", "Gegner", total_fixtures, total_fixtures)
    report.read("Spielplan", "Wettbewerb", with_competition, total_fixtures,
                "ohne --competition-names oft leer")
    if with_goals:
        report.read("Spielplan", "Ergebnisse", with_goals, total_fixtures)
    else:
        report.read("Spielplan", "Ergebnisse", 0, None, "keine gespielten Spiele mit Ergebnis")
    report.missing("Spielplan", "xG", "nicht in fixtures(); im Live-Modul manuell erfassen")

    upcoming = [fixture for fixture in fixtures if not fixture["played"]][:12]
    profiles = opponent_profiles(save, club_uid, upcoming, report)
    for fixture in fixtures:
        profile = profiles.get(fixture.get("opponentUid", -1))
        if profile:
            fixture["style"] = profile["style"]
            fixture["strength"] = profile["strength"]
            fixture["keyPlayer"] = profile["keyPlayer"]
        else:
            fixture["style"] = "balanced"
            fixture["strength"] = 14

    competitions = {fixture.get("competition") for fixture in fixtures if fixture.get("competition")}
    league = next(iter(competitions), None) or "Unbekannte Liga"

    return {
        "schema": SCHEMA,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": {
            "tool": "fm27_bridge.py + fmsave",
            "save": Path(args.save).name if args.save else "demo",
            "fmsaveVersion": getattr(__import__("fmsave"), "__version__", "unbekannt") if args.save else "demo",
        },
        "warnings": warnings + [
            "Marktwert, Gehalt und Frische sind Schätzungen aus Rohwerten (siehe report.entries).",
            "Liganamen fehlen im Spielstand; ohne --competition-names wird der Wettbewerbsname des Spiels genutzt.",
        ],
        "estimates": {
            "value": "transfer_value / 1.000.000 (Mio), nur ab Rohwert 100.000",
            "wage": "contract.wage × 52 / 1.000.000 (Mio/Jahr)",
            "condition": "raw_condition; Werte > 100 werden durch 100 geteilt",
        },
        "report": report.to_dict(),
        "club": {
            "id": f"fm-{club_uid}",
            "name": club_name,
            "league": league,
            "country": "–",
            "budget": money_mio(balance),
            "wageBudget": 0,
            "objective": "Saisonziel offen",
        },
        "players": players,
        "fixtures": fixtures,
        "results": results,
        "opponents": list(profiles.values()),
    }


def demo_snapshot(report: FieldReport) -> dict:
    """Synthetischer Snapshot, damit Import und App ohne Spielstand testbar sind."""
    positions = ["GK", "GK", "DC", "DC", "DC", "DC", "DL", "DL", "DR", "DR", "DM", "DM",
                 "MC", "MC", "MC", "AMC", "AML", "AML", "AMR", "ST", "ST"]
    players = []
    for index, pos in enumerate(positions):
        ability = max(9, 17 - index // 4)
        players.append({
            "name": f"Demo Spieler {index + 1}",
            "pos": pos,
            "alt": [],
            "age": 20 + (index * 3) % 12,
            "ability": ability,
            "potential": min(19, ability + 2),
            "attrs": {"pac": 12, "acc": 12, "sta": 13, "str": 12, "wor": 13, "tec": 13,
                      "pas": 13, "dri": 12, "fin": 12, "tac": 12, "pos": 12, "vis": 12, "dec": 12},
            "condition": 90,
            "contractUntil": 2028,
            "value": 8.5,
            "wage": 1.1,
            "status": "fit",
        })
    report.read("Demo", "Spieler", len(players), len(players), "erfundene Daten")
    report.read("Demo", "Spielplan", 2, 2, "erfundene Gegner")
    report.estimated("Demo", "Alle Werte", len(players), len(players), "Demo-Modus, kein Spielstand gelesen")
    return {
        "schema": SCHEMA,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": {"tool": "fm27_bridge.py --demo", "save": "demo", "fmsaveVersion": "demo"},
        "estimates": {"note": "Demo-Daten, keine Schätzungen aus einem Spielstand"},
        "warnings": ["Demo-Snapshot mit erfundenen Daten."],
        "report": report.to_dict(),
        "club": {"id": "fm-demo", "name": "Demo Verein (Snapshot)", "league": "Demo-Liga",
                 "country": "Deutschland", "budget": 12, "wageBudget": 20, "objective": "Aufstieg"},
        "players": players,
        "fixtures": [
            {"date": "2026-12-05", "opponentUid": 11, "opponent": "FC Nordstadt", "venue": "home",
             "competition": "Demo-Liga", "played": False, "style": "high-press", "strength": 15,
             "keyPlayer": "Stürmer X"},
            {"date": "2026-12-12", "opponentUid": 12, "opponent": "SV Südhafen", "venue": "away",
             "competition": "Demo-Liga", "played": False, "style": "low-block", "strength": 13,
             "keyPlayer": "Keeper Y"},
        ],
        "results": [],
        "opponents": [
            {"clubUid": 11, "strength": 15, "style": "high-press", "keyPlayer": "Stürmer X"},
            {"clubUid": 12, "strength": 13, "style": "low-block", "keyPlayer": "Keeper Y"},
        ],
    }


def print_report(report: FieldReport, path: str, save_name: str, version: str) -> None:
    counts = report.summary()
    print("")
    print("=== FELDBERICHT " + "=" * 46)
    print(f"Spielstand : {save_name}")
    print(f"Quelle     : fm27_bridge.py + fmsave {version}")
    print(f"Snapshot   : {path}")
    print(report.render())
    print("")
    print("Legende: gelesen = direkt aus dem Spielstand, geschätzt = umgerechnet,")
    print("         abgeleitet = von der Brücke berechnet, fehlt = nicht verfügbar,")
    print("         FEHLER = beim Lesen aufgetreten.")
    def plural(number: int, singular: str, plural_form: str) -> str:
        return f"{number} {singular if number == 1 else plural_form}"

    print(
        "Befunde: "
        + plural(counts.get("FEHLER", 0), "Fehler", "Fehler") + ", "
        + plural(counts.get("geschätzt", 0), "geschätztes Feld", "geschätzte Felder") + ", "
        + plural(counts.get("fehlt", 0), "fehlendes Feld", "fehlende Felder") + "."
    )
    print("=" * 62)
    sys.stdout.flush()


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:  # noqa: BLE001 - ältere Konsolen
        pass

    parser = argparse.ArgumentParser(description="FM27-Spielstand als Snapshot für den Tactic Assistant exportieren.")
    parser.add_argument("--save", help="Pfad zur .fm-Datei (Kopie, nicht die Datei bei laufendem Spiel)")
    parser.add_argument("--out", default="fm27-snapshot.json", help="Zielpfad für den Snapshot")
    parser.add_argument("--competition-names", help="optionale CSV mit database_id,name für Ligennamen")
    parser.add_argument("--report-out", help="Feldbericht zusätzlich als Textdatei schreiben")
    parser.add_argument("--demo", action="store_true", help="synthetischen Snapshot ohne Spielstand schreiben")
    args = parser.parse_args()

    if not args.save and not args.demo:
        parser.error("--save angeben oder --demo verwenden")
    if not Path(args.out).parent.exists():
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)

    report = FieldReport()
    version = "demo"
    if args.demo:
        snapshot = demo_snapshot(report)
    else:
        try:
            import fmsave  # noqa: PLC0415 - optional, nur bei echtem Spielstand nötig
        except ImportError:
            print("fmsave fehlt. Installieren mit: py -3.12 -m pip install fmsave", file=sys.stderr)
            return 2
        version = getattr(fmsave, "__version__", "unbekannt")
        if not Path(args.save).exists():
            print(f"Spielstand nicht gefunden: {args.save}", file=sys.stderr)
            return 2
        try:
            with fmsave.open(args.save, competition_names=args.competition_names) as save:
                snapshot = build_snapshot(save, args, report)
        except SystemExit:
            raise
        except Exception as error:  # noqa: BLE001 - Abbruch mit Klartext statt Traceback
            report.failed("Spielstand", "Öffnen/Lesen", error)
            print_report(report, args.out, Path(args.save).name, version)
            print("", file=sys.stderr)
            print("Abbruch: der Spielstand konnte nicht vollständig gelesen werden.", file=sys.stderr)
            print("Details oben; bei Bedarf mit vollständigem Traceback:", file=sys.stderr)
            traceback.print_exc()
            return 1

    Path(args.out).write_text(json.dumps(snapshot, indent=2, ensure_ascii=False), encoding="utf-8")
    print_report(report, args.out, Path(args.save).name if args.save else "demo", version)

    if args.report_out:
        text = report.render()
        Path(args.report_out).write_text(text, encoding="utf-8")
        print(f"Feldbericht geschrieben: {args.report_out}")

    print(f"  Verein:   {snapshot['club']['name']}")
    print(f"  Spieler:  {len(snapshot['players'])}")
    print(f"  Spiele:   {len(snapshot['fixtures'])} ({len(snapshot['results'])} gespielt)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
