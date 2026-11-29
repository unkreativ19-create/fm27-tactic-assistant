import { useMemo, useState } from 'react';
import type { Club, SavedTactic, Tactic, VariantId } from '../types';
import { FORMATIONS } from '../engine/formations';
import { applyVariant, VARIANTS } from '../engine/variants';
import { Badge, Card, EmptyState } from '../components/ui';
import { Pitch } from '../components/Pitch';
import { downloadFile, slugify, tacticToMarkdown } from '../engine/export';

export function Taktik({
  clubs,
  tactics,
  library,
  selectedClubId,
  formationId,
  onSelectClub,
  onSelectFormation,
  onGenerate,
  onSave,
  onRemoveSaved,
  onConfirm,
  onLog,
}: {
  clubs: Club[];
  tactics: Tactic[];
  library: SavedTactic[];
  selectedClubId: string;
  formationId: string;
  onSelectClub: (id: string) => void;
  onSelectFormation: (id: string) => void;
  onGenerate: (clubId: string, formationId: string) => void;
  onSave: (entry: SavedTactic) => void;
  onRemoveSaved: (entry: SavedTactic) => void;
  onConfirm: (request: { title: string; body: string; confirmLabel?: string; onConfirm: () => void }) => void;
  onLog: (action: string, detail: string) => void;
}) {
  const club = clubs.find((entry) => entry.id === selectedClubId);
  const tactic = tactics.find((entry) => entry.clubId === selectedClubId);
  const [variant, setVariant] = useState<VariantId>('controlled');
  const [savedName, setSavedName] = useState('');

  const preview = useMemo(() => (tactic ? applyVariant(tactic, variant) : undefined), [tactic, variant]);
  const clubLibrary = library.filter((entry) => entry.clubId === selectedClubId);

  const save = () => {
    if (!preview || !club) return;
    const label = VARIANTS.find((entry) => entry.id === variant)?.label ?? 'Variante';
    const entry: SavedTactic = {
      id: `lib-${Date.now().toString(36)}`,
      clubId: club.id,
      clubName: club.name,
      name: savedName.trim() || `${preview.formationName} · ${label}`,
      variant,
      tactic: preview,
      createdAt: new Date().toISOString(),
    };
    onSave(entry);
    onLog('Taktik gespeichert', `${club.name}: ${entry.name}`);
    setSavedName('');
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Taktikmanager</h1>
          <p className="muted">Formation, Rollen und sechs Varianten – als Bibliothek speicherbar und vergleichbar.</p>
        </div>
        <div className="view-actions">
          <select className="select" value={selectedClubId} onChange={(event) => onSelectClub(event.target.value)}>
            {clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
          <select className="select" value={formationId} onChange={(event) => onSelectFormation(event.target.value)}>
            <option value="auto">Automatisch</option>
            {FORMATIONS.map((formation) => <option key={formation.id} value={formation.id}>{formation.name}</option>)}
          </select>
          <button className="btn primary" onClick={() => onGenerate(selectedClubId, formationId)} disabled={!club}>
            {tactic ? 'Neu berechnen' : 'Taktik erstellen'}
          </button>
        </div>
      </header>

      {!preview ? (
        <Card><EmptyState title="Noch keine Taktik" body="Erzeuge zuerst eine Basis-Taktik für diesen Verein." /></Card>
      ) : (
        <>
          <Card title="Variante" subtitle="Basis-Taktik bleibt erhalten, die Variante überschreibt Mentality und Instruktionen">
            <div className="chips">
              {VARIANTS.map((entry) => (
                <button
                  key={entry.id}
                  className={`chip ${variant === entry.id ? 'active' : ''}`}
                  onClick={() => setVariant(entry.id)}
                  title={entry.description}
                >
                  {entry.label}
                </button>
              ))}
            </div>
            <p className="muted small">
              {VARIANTS.find((entry) => entry.id === variant)?.description}
            </p>
          </Card>

          <div className="grid-2 pitch-grid">
            <Card
              title={`${preview.formationName}`}
              subtitle={`${preview.clubName} · Passung ${preview.fitScore} · Potential ${preview.potential}`}
              actions={<Badge tone="accent">{preview.instructions.mentality}</Badge>}
            >
              <Pitch xi={preview.xi} formationName={preview.formationName} />
              <div className="row-wrap">
                <button className="btn ghost small" onClick={() => downloadFile(`${slugify(preview.clubName)}-${slugify(preview.formationName)}.md`, tacticToMarkdown(preview))}>
                  Blatt exportieren
                </button>
              </div>
            </Card>

            <Card title="Einstellungen" subtitle="Für den Taktik-Screen">
              <dl className="instr-list compact">
                <div><dt>Mentality</dt><dd>{preview.instructions.mentality}</dd></div>
                <div><dt>Breite</dt><dd>{preview.instructions.inPossession.width}</dd></div>
                <div><dt>Passwege</dt><dd>{preview.instructions.inPossession.passingDirectness}</dd></div>
                <div><dt>Tempo</dt><dd>{preview.instructions.inPossession.tempo}</dd></div>
                <div><dt>Abwehrlinie</dt><dd>{preview.instructions.outOfPossession.defensiveLine}</dd></div>
                <div><dt>Block</dt><dd>{preview.instructions.outOfPossession.lineOfEngagement}</dd></div>
                <div><dt>Pressing</dt><dd>{preview.instructions.outOfPossession.triggerPress}</dd></div>
                <div><dt>In Possession</dt><dd>{preview.instructions.inPossession.toggles.join(' · ') || '–'}</dd></div>
                <div><dt>Transition</dt><dd>{preview.instructions.inTransition.toggles.join(' · ') || '–'}</dd></div>
                <div><dt>Out of Possession</dt><dd>{preview.instructions.outOfPossession.toggles.join(' · ') || '–'}</dd></div>
              </dl>
              <div className="spacer" />
              <div className="row-between">
                <input
                  value={savedName}
                  onChange={(event) => setSavedName(event.target.value)}
                  placeholder="Name der Variante"
                  className="grow"
                />
                <button className="btn primary small" onClick={save}>In Bibliothek</button>
              </div>
            </Card>
          </div>

          <Card title="Taktikbibliothek" subtitle={`${clubLibrary.length} gespeicherte Varianten für diesen Verein`}>
            {clubLibrary.length === 0 ? (
              <EmptyState title="Bibliothek leer" body="Speichere Varianten, um sie vor dem Spiel schnell zu vergleichen." />
            ) : (
              <table className="table">
                <thead>
                  <tr><th>Name</th><th>Formation</th><th>Mentality</th><th>Tempo</th><th className="num">Passung</th><th>Erstellt</th><th /></tr>
                </thead>
                <tbody>
                  {clubLibrary.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.name}</td>
                      <td>{entry.tactic.formationName}</td>
                      <td>{entry.tactic.instructions.mentality}</td>
                      <td>{entry.tactic.instructions.inPossession.tempo}</td>
                      <td className="num">{entry.tactic.fitScore}</td>
                      <td className="muted small">{new Date(entry.createdAt).toLocaleDateString('de-DE')}</td>
                      <td>
                        <button
                          className="btn ghost small"
                          onClick={() =>
                            onConfirm({
                              title: 'Variante löschen',
                              body: `${entry.name} wird aus der Bibliothek entfernt.`,
                              confirmLabel: 'Löschen',
                              onConfirm: () => onRemoveSaved(entry),
                            })
                          }
                        >
                          Löschen
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
