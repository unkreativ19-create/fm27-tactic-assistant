import { useMemo, useState } from 'react';
import type { Tactic } from '../types';
import { tacticToMarkdown } from '../engine/export';
import { Badge, Card, EmptyState } from '../components/ui';

export function ExportView({
  tactics,
  onDownload,
  onExportBundle,
}: {
  tactics: Tactic[];
  onDownload: (tactic: Tactic, kind: 'md' | 'json') => void;
  onExportBundle: () => void;
}) {
  const sorted = useMemo(() => [...tactics].sort((a, b) => a.clubName.localeCompare(b.clubName)), [tactics]);
  const [selectedId, setSelectedId] = useState(sorted[0]?.id ?? '');
  const selected = sorted.find((tactic) => tactic.id === selectedId) ?? sorted[0];
  const [copied, setCopied] = useState(false);

  const markdown = selected ? tacticToMarkdown(selected) : '';

  const copy = async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Export</h1>
          <p className="muted">Taktikblatt für die manuelle Übernahme, Blueprint als JSON für eigene Werkzeuge.</p>
        </div>
        <div className="view-actions">
          <button className="btn primary" onClick={onExportBundle} disabled={tactics.length === 0}>
            Alle Taktiken exportieren ({tactics.length})
          </button>
        </div>
      </header>

      {tactics.length === 0 ? (
        <Card>
          <EmptyState title="Keine Taktiken vorhanden" body="Erzeuge zuerst Taktiken im Generator oder über die Automatisierung." />
        </Card>
      ) : (
        <div className="grid-2 export-grid">
          <Card
            title="Taktikblatt"
            subtitle={selected ? `${selected.clubName} · ${selected.formationName}` : ''}
            actions={<Badge tone="info">Markdown</Badge>}
          >
            <div className="row-between">
              <select className="select" value={selected?.id ?? ''} onChange={(event) => setSelectedId(event.target.value)}>
                {sorted.map((tactic) => (
                  <option key={tactic.id} value={tactic.id}>{tactic.clubName} — {tactic.formationName}</option>
                ))}
              </select>
            </div>
            <pre className="preview">{markdown}</pre>
            <div className="row-between">
              <button className="btn ghost small" onClick={copy}>{copied ? 'Kopiert ✓' : 'In Zwischenablage'}</button>
              <div className="row-wrap">
                <button className="btn ghost small" onClick={() => selected && onDownload(selected, 'md')}>.md herunterladen</button>
                <button className="btn ghost small" onClick={() => selected && onDownload(selected, 'json')}>.json Blueprint</button>
              </div>
            </div>
          </Card>

          <div className="stack">
            <Card title="Übernahme in FM27" subtitle="Der ehrliche Weg">
              <ol className="numbered">
                <li>Tactics öffnen, neue Taktik anlegen und die Formation aus dem Blatt wählen.</li>
                <li>Rollen und Aufgaben je Position eintragen – die Reihenfolge im Blatt entspricht der Aufstellung.</li>
                <li>Team Instructions, Player Instructions und Standards übernehmen.</li>
                <li>Im Spiel speichern; FM27 legt die Taktik als <code>.fmf</code> im <code>tactics</code>-Ordner ab.</li>
              </ol>
              <div className="note">
                <strong>Warum kein direkter Schreibzugriff?</strong>
                <p className="muted small">
                  FM27 bietet keine öffentliche Schnittstelle für Taktiken, und das <code>.fmf</code>-Format ist
                  nicht dokumentiert. Ein Werkzeug, das „automatisch in den Spielstand schreibt", müsste dieses
                  Format nachbauen und bei jedem Patch riskieren, den Spielstand zu beschädigen. Dieser Assistant
                  bleibt deshalb bei einem vollständigen, prüfbaren Taktikblatt plus maschinenlesbarem Blueprint.
                </p>
              </div>
            </Card>

            <Card title="Ordner" subtitle="Falls du Dateien manuell ablegst">
              <dl className="instr-list compact">
                <div><dt>Windows</dt><dd>Dokumente\Sports Interactive\Football Manager 2027\tactics</dd></div>
                <div><dt>macOS</dt><dd>~/Library/Application Support/Sports Interactive/Football Manager 2027/tactics</dd></div>
                <div><dt>Xbox / Game Pass</dt><dd>%LOCALAPPDATA%\Sports Interactive\Football Manager 2027\tactics</dd></div>
              </dl>
              <p className="muted small">Heißt der Ordner bei dir anders, gilt das gleiche Muster mit dem Namen deiner FM27-Installation.</p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
