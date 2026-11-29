import { useMemo, useState } from 'react';
import type { Club, Pos, ScoutTarget } from '../types';
import { POSITION_LABELS } from '../engine/profile';
import { expiringContracts, scoreTargets, squadNeeds, squadValue } from '../engine/scouting';
import { Badge, Card, EmptyState, StatTile } from '../components/ui';

const POSITIONS: Pos[] = ['GK', 'DC', 'DL', 'DR', 'DM', 'MC', 'AMC', 'AML', 'AMR', 'ST'];

export function Transfer({
  clubs,
  selectedClubId,
  targets,
  onSelectClub,
  onAddTarget,
  onRemoveTarget,
  onConfirm,
}: {
  clubs: Club[];
  selectedClubId: string;
  targets: ScoutTarget[];
  onSelectClub: (id: string) => void;
  onAddTarget: (target: ScoutTarget) => void;
  onRemoveTarget: (target: ScoutTarget) => void;
  onConfirm: (request: { title: string; body: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void }) => void;
}) {
  const club = clubs.find((entry) => entry.id === selectedClubId);
  const needs = useMemo(() => (club ? squadNeeds(club) : []), [club]);
  const scored = useMemo(() => (club ? scoreTargets(targets, club, needs) : []), [targets, club, needs]);
  const expiring = useMemo(() => (club ? expiringContracts(club) : []), [club]);

  const [name, setName] = useState('');
  const [pos, setPos] = useState<Pos>('ST');
  const [age, setAge] = useState(23);
  const [ability, setAbility] = useState(14);
  const [potential, setPotential] = useState(17);
  const [value, setValue] = useState(8);
  const [wage, setWage] = useState(1.2);
  const [contractUntil, setContractUntil] = useState(2029);
  const [fromClub, setFromClub] = useState('');

  const add = () => {
    if (!name.trim()) return;
    onAddTarget({
      id: `tgt-${Date.now().toString(36)}`,
      name: name.trim(),
      pos,
      age,
      ability,
      potential,
      value,
      wage,
      contractUntil,
      club: fromClub.trim() || 'unbekannt',
    });
    setName('');
    setFromClub('');
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Transfers & Scouting</h1>
          <p className="muted">Kaderlücken, Preis-Leistung, auslaufende Verträge und Verkaufsargumente.</p>
        </div>
        <div className="view-actions">
          <select className="select" value={selectedClubId} onChange={(event) => onSelectClub(event.target.value)}>
            {clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </div>
      </header>

      {!club ? (
        <Card><EmptyState title="Kein Verein" body="Importiere zuerst einen Kader." /></Card>
      ) : (
        <>
          <div className="stat-grid">
            <StatTile label="Kaderwert" value={`${squadValue(club)} Mio`} hint={club.league} />
            <StatTile label="Transferbudget" value={club.budget ? `${club.budget} Mio` : '–'} hint="laut Verein" />
            <StatTile label="Ziele" value={targets.length} hint="auf der Liste" />
            <StatTile label="Auslaufend" value={expiring.length} hint="Verträge" />
          </div>

          <div className="grid-2">
            <Card title="Kaderbedarf" subtitle="Positionen mit Unterbesetzung oder Qualitätslücke">
              <ul className="need-list">
                {needs.map((need) => (
                  <li key={need.pos}>
                    <div>
                      <strong>{need.label}</strong>
                      <span className="muted small block">{need.count} von {need.required} · {need.reason}</span>
                    </div>
                    <Badge tone={need.severity >= 2 ? 'danger' : need.severity === 1 ? 'warn' : 'accent'}>
                      {need.severity >= 2 ? 'akuter Bedarf' : need.severity === 1 ? 'beobachten' : 'ok'}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>

            <Card title="Spieler beobachten" subtitle="Werte manuell aus dem Scouting übernehmen">
              <div className="form-row">
                <label>Name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
                <label>
                  Position
                  <select className="select" value={pos} onChange={(event) => setPos(event.target.value as Pos)}>
                    {POSITIONS.map((entry) => <option key={entry} value={entry}>{POSITION_LABELS[entry]}</option>)}
                  </select>
                </label>
                <label>Verein<input value={fromClub} onChange={(event) => setFromClub(event.target.value)} /></label>
              </div>
              <div className="form-row">
                <label>Alter<input type="number" min={15} max={40} value={age} onChange={(event) => setAge(Number(event.target.value))} /></label>
                <label>Fähigkeit<input type="number" min={1} max={20} value={ability} onChange={(event) => setAbility(Number(event.target.value))} /></label>
                <label>Potential<input type="number" min={1} max={20} value={potential} onChange={(event) => setPotential(Number(event.target.value))} /></label>
              </div>
              <div className="form-row">
                <label>Wert (Mio)<input type="number" step={0.5} min={0} value={value} onChange={(event) => setValue(Number(event.target.value))} /></label>
                <label>Gehalt (Mio/Jahr)<input type="number" step={0.1} min={0} value={wage} onChange={(event) => setWage(Number(event.target.value))} /></label>
                <label>Vertrag bis<input type="number" min={2026} max={2035} value={contractUntil} onChange={(event) => setContractUntil(Number(event.target.value))} /></label>
              </div>
              <button className="btn primary" onClick={add} disabled={!name.trim()}>Zur Liste</button>
            </Card>
          </div>

          <Card title="Bewertung" subtitle="Fit für den Kader, Preis-Leistung und Empfehlung">
            {scored.length === 0 ? (
              <EmptyState title="Keine Ziele" body="Trage Spieler ein, um sie gegen den eigenen Kader zu bewerten." />
            ) : (
              <table className="table">
                <thead>
                  <tr><th>Spieler</th><th>Pos</th><th className="num">Alter</th><th className="num">Fit</th><th className="num">Wert</th><th className="num">P/L</th><th>Urteil</th><th>Begründung</th><th /></tr>
                </thead>
                <tbody>
                  {scored.map((entry) => (
                    <tr key={entry.target.id}>
                      <td>{entry.target.name}<span className="muted small block">{entry.target.club}</span></td>
                      <td><span className="pos-chip">{POSITION_LABELS[entry.target.pos]}</span></td>
                      <td className="num">{entry.target.age}</td>
                      <td className="num">{entry.fit}</td>
                      <td className="num">{entry.target.value} Mio</td>
                      <td className="num">{entry.valueScore}</td>
                      <td>
                        <Badge tone={entry.verdict === 'Top-Ziel' ? 'accent' : entry.verdict === 'Teuer' ? 'danger' : entry.verdict === 'Risiko' ? 'warn' : 'info'}>
                          {entry.verdict}
                        </Badge>
                      </td>
                      <td className="muted small">{entry.reason}</td>
                      <td>
                        <button
                          className="btn ghost small"
                          onClick={() =>
                            onConfirm({
                              title: 'Ziel entfernen',
                              body: `${entry.target.name} wird von der Beobachtungsliste genommen.`,
                              confirmLabel: 'Entfernen',
                              danger: true,
                              onConfirm: () => onRemoveTarget(entry.target),
                            })
                          }
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="Auslaufende Verträge" subtitle="Verlängerung oder Verkauf entscheiden">
            {expiring.length === 0 ? (
              <p className="muted small">Keine auslaufenden Verträge im Kader erfasst.</p>
            ) : (
              <ul className="bullet-list">
                {expiring.map((player) => (
                  <li key={player.id}>
                    <strong>{player.name}</strong> ({POSITION_LABELS[player.pos]}, {player.age}) — bis {player.contractUntil}
                    <span className="muted small"> · Wert {player.value ?? '–'} Mio</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
