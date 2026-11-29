import { useEffect, useMemo, useState } from 'react';
import type { Club, ImportIssue } from '../types';
import { parseSquadImport } from '../engine/parse';
import { parseSnapshot, type SnapshotImport } from '../engine/snapshot';
import {
  bridgeSaves,
  bridgeScan,
  bridgeStatus,
  type BridgeDirectory,
  type BridgeStatus,
} from '../engine/bridgeClient';
import { Badge, Card, EmptyState } from '../components/ui';

const SAMPLE_TABLE = `# club: SV Falkenried
# league: 2. Bundesliga
Name\tPosition\tAge\tPace\tPassing\tTackling\tFinishing
Lukas Brandt\tDC\t27\t13\t11\t16\t5
Mats Wagner\tDM\t24\t12\t14\t15\t6
Jonas Keller\tST\t22\t16\t10\t7\t17`;

export function Squads({
  clubs,
  onAdd,
  onRemove,
  onSnapshot,
}: {
  clubs: Club[];
  onAdd: (club: Club) => void;
  onRemove: (club: Club) => void;
  onSnapshot: (data: SnapshotImport) => void;
}) {
  const [text, setText] = useState('');
  const [clubName, setClubName] = useState('');
  const [league, setLeague] = useState('');
  const [country, setCountry] = useState('Deutschland');
  const [issues, setIssues] = useState<ImportIssue[]>([]);
  const [message, setMessage] = useState('');
  const [snapshotMessage, setSnapshotMessage] = useState('');
  const [snapshotWarnings, setSnapshotWarnings] = useState<string[]>([]);
  const [bridge, setBridge] = useState<BridgeStatus | null>(null);
  const [directories, setDirectories] = useState<BridgeDirectory[]>([]);
  const [selectedSave, setSelectedSave] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanReport, setScanReport] = useState('');

  const refreshSaves = async () => {
    const dirs = await bridgeSaves();
    setDirectories(dirs);
    const first = dirs.flatMap((entry) => entry.saves)[0];
    if (first) setSelectedSave((current) => current || first.path);
  };

  useEffect(() => {
    void (async () => {
      const status = await bridgeStatus();
      setBridge(status);
      if (status?.ok) await refreshSaves();
    })();
  }, []);

  const scan = async () => {
    if (!selectedSave) return;
    setScanning(true);
    setScanReport('');
    const result = await bridgeScan(selectedSave);
    setScanning(false);
    if (!result) {
      setScanReport('Keine Antwort vom lokalen Server. Läuft FM27TacticAssistant.exe?');
      return;
    }
    if (result.ok && result.snapshot) {
      const data = parseSnapshot(JSON.stringify(result.snapshot));
      onSnapshot(data);
      setScanReport(result.report ?? '');
    } else {
      setScanReport(`${result.error ?? 'Scan fehlgeschlagen.'}\n\n${result.report ?? ''}`.trim());
    }
  };

  const loadSnapshot = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = parseSnapshot(await file.text());
      onSnapshot(data);
      setSnapshotWarnings(data.warnings);
      setSnapshotMessage(
        `${data.club.name}: ${data.playerCount} Spieler, ${data.fixtures.length} Spiele, ${data.results.length} Ergebnisse übernommen.` +
          (data.reportSummary ? ` Feldbericht: ${data.reportSummary}.` : ''),
      );
    } catch (error) {
      setSnapshotWarnings([]);
      setSnapshotMessage(error instanceof Error ? error.message : 'Import fehlgeschlagen.');
    }
  };

  const totals = useMemo(() => {
    const players = clubs.reduce((sum, club) => sum + club.players.length, 0);
    return { players, leagues: new Set(clubs.map((club) => club.league)).size };
  }, [clubs]);

  const handleImport = () => {
    if (!text.trim()) {
      setMessage('Bitte zuerst eine Tabelle einfügen.');
      return;
    }
    const result = parseSquadImport(text, {
      name: clubName.trim() || 'Import',
      league: league.trim() || 'Unbekannt',
      country: country.trim() || '–',
    });
    setIssues(result.issues);
    if (result.clubs.length > 0) {
      onAdd(result.clubs[0]);
      setMessage(`${result.players} Spieler übernommen.`);
      setText('');
    } else {
      setMessage('Import fehlgeschlagen.');
    }
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Kader</h1>
          <p className="muted">
            {clubs.length} Vereine · {totals.players} Spieler · {totals.leagues} Ligen. Keine Beschränkung auf bestimmte Wettbewerbe.
          </p>
        </div>
      </header>

      {bridge?.ok && (
        <Card
          title="FM27-Verbindung"
          subtitle="Lokaler Server aktiv – Spielstand direkt einlesen und Spielpläne automatisch berechnen"
          actions={
            <>
              <Badge tone={bridge.fmsave ? 'accent' : 'warn'}>
                {bridge.fmsave ? 'fmsave bereit' : 'fmsave fehlt'}
              </Badge>
              <button className="btn ghost small" onClick={() => void refreshSaves()}>Ordner neu suchen</button>
            </>
          }
        >
          <div className="connection-row">
            <select
              className="select grow"
              value={selectedSave}
              onChange={(event) => setSelectedSave(event.target.value)}
            >
              <option value="">Spielstand wählen …</option>
              {directories.map((directory) =>
                directory.saves.length > 0 ? (
                  <optgroup key={directory.path} label={directory.path}>
                    {directory.saves.map((save) => (
                      <option key={save.path} value={save.path}>
                        {save.name} · {save.sizeMb} MB · {save.modified}
                      </option>
                    ))}
                  </optgroup>
                ) : null,
              )}
            </select>
            <button className="btn primary" disabled={!selectedSave || scanning} onClick={() => void scan()}>
              {scanning ? 'Liest Spielstand …' : 'Verbinden & analysieren'}
            </button>
          </div>
          {directories.every((entry) => entry.saves.length === 0) && (
            <p className="muted small">
              Kein Spielstand gefunden. Gesucht wurde in:{' '}
              {directories.map((entry) => entry.path).join(', ') || '–'}
            </p>
          )}
          {!bridge.fmsave && (
            <p className="muted small">Einmalig installieren: <code>py -3.12 -m pip install fmsave</code></p>
          )}
          {scanReport && <pre className="preview">{scanReport}</pre>}
        </Card>
      )}

      <div className="grid-2">
        <Card
          title="Squad importieren"
          subtitle="In FM27 die Squad-Ansicht öffnen, Spalten markieren, kopieren und hier einfügen."
          actions={<Badge tone="info">Tabs · CSV · Semikolon</Badge>}
        >
          <div className="form-row">
            <label>
              Verein
              <input value={clubName} onChange={(event) => setClubName(event.target.value)} placeholder="z. B. SV Falkenried" />
            </label>
            <label>
              Liga
              <input value={league} onChange={(event) => setLeague(event.target.value)} placeholder="z. B. 2. Bundesliga" />
            </label>
            <label>
              Land
              <input value={country} onChange={(event) => setCountry(event.target.value)} />
            </label>
          </div>
          <textarea
            className="paste"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={SAMPLE_TABLE}
            spellCheck={false}
          />
          <div className="row-between">
            <button className="btn ghost small" onClick={() => setText(SAMPLE_TABLE)}>Beispiel einfügen</button>
            <button className="btn primary" onClick={handleImport}>Importieren</button>
          </div>
          {message && <p className="muted small">{message}</p>}
          {issues.length > 0 && (
            <ul className="issue-list">
              {issues.slice(0, 5).map((issue, index) => (
                <li key={`${issue.line}-${index}`}>
                  <Badge tone="warn">Zeile {issue.line || '–'}</Badge> {issue.message}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Vereine" subtitle="Grundlage für Einzel- und Sammelanalyse">
          {clubs.length === 0 ? (
            <EmptyState title="Keine Vereine" body="Importiere einen Kader oder lade die Demo-Daten über die Einstellungen." />
          ) : (
            <ul className="club-list">
              {clubs.map((club) => (
                <li key={club.id}>
                  <div>
                    <strong>{club.name}</strong>
                    <span className="muted small block">{club.league} · {club.country} · {club.players.length} Spieler</span>
                  </div>
                  <div className="club-list-right">
                    <Badge tone={club.source === 'sample' ? 'info' : 'accent'}>
                      {club.source === 'sample' ? 'Demo' : 'Import'}
                    </Badge>
                    <button className="btn ghost small" onClick={() => onRemove(club)}>Entfernen</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="FM27-Snapshot laden"
        subtitle="Liest Kader, Spielplan, Gegner und Ergebnisse aus deinem Spielstand (über bridge/fm27_bridge.py)"
        actions={<Badge tone="accent">automatisch</Badge>}
      >
        <div className="snapshot-row">
          <input
            type="file"
            accept=".json,application/json"
            onChange={(event) => void loadSnapshot(event.target.files?.[0])}
          />
          <span className="muted small">
            Snapshot erzeugen: <code>py -3.12 bridge/fm27_bridge.py --save "…\karriere.fm"</code>
          </span>
        </div>
        {snapshotMessage && <p className="muted small">{snapshotMessage}</p>}
        {snapshotWarnings.length > 0 && (
          <ul className="issue-list">
            {snapshotWarnings.map((warning, index) => (
              <li key={index}><Badge tone="warn">Hinweis</Badge> {warning}</li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Spaltennamen" subtitle="Werden automatisch erkannt (deutsch und englisch)">
        <div className="alias-grid">
          <div><strong>Pflicht</strong><p className="muted small">Name, Position. Alter und Stärke sind optional.</p></div>
          <div><strong>Attribute</strong><p className="muted small">Pace/Tempo, Passing/Passen, Tackling/Zweikampf, Finishing/Abschluss, Crossing/Flanken, Heading/Kopfball, Vision/Übersicht, Work Rate/Arbeitseifer, Technique/Technik, Composure/Nervenstärke und weitere.</p></div>
          <div><strong>Vereinszeilen</strong><p className="muted small"># club: Name, # league: Liga, # country: Land – oder die Felder links nutzen.</p></div>
          <div><strong>Kurzformat</strong><p className="muted small">Ohne Kopfzeile: Name; Position; Alter; Stärke – fehlende Attribute werden neutral aufgefüllt.</p></div>
        </div>
      </Card>
    </div>
  );
}
