import { useMemo, useState } from 'react';
import type { Club, Player } from '../types';
import { derivedAbility, POSITION_LABELS, round, squadMetrics } from '../engine/profile';
import { developmentReport, trainingPlanSummary } from '../engine/development';
import { expiringContracts, squadValue, wageBill } from '../engine/scouting';
import { Badge, Bar, Card, EmptyState, StatTile } from '../components/ui';

type SortKey = 'ability' | 'potential' | 'age' | 'form' | 'value' | 'contract';

export function Kader({
  clubs,
  selectedClubId,
  onSelectClub,
  onCondition,
  onResetConditions,
  onImport,
}: {
  clubs: Club[];
  selectedClubId: string;
  onSelectClub: (id: string) => void;
  onCondition: (clubId: string, playerId: string, condition: number) => void;
  onResetConditions: (clubId: string) => void;
  onImport: () => void;
}) {
  const club = clubs.find((entry) => entry.id === selectedClubId);
  const [sortKey, setSortKey] = useState<SortKey>('ability');

  const players = useMemo(() => {
    if (!club) return [] as Player[];
    const list = [...club.players];
    list.sort((a, b) => {
      switch (sortKey) {
        case 'age': return a.age - b.age;
        case 'potential': return (b.potential ?? 0) - (a.potential ?? 0);
        case 'form': return (b.form ?? 0) - (a.form ?? 0);
        case 'value': return (b.value ?? 0) - (a.value ?? 0);
        case 'contract': return (a.contractUntil ?? 0) - (b.contractUntil ?? 0);
        default: return derivedAbility(b) - derivedAbility(a);
      }
    });
    return list;
  }, [club, sortKey]);

  const development = useMemo(() => (club ? developmentReport(club) : []), [club]);
  const training = useMemo(() => (club ? trainingPlanSummary(club) : []), [club]);
  const expiring = useMemo(() => (club ? expiringContracts(club) : []), [club]);
  const metrics = useMemo(() => (club ? squadMetrics(club.players) : null), [club]);

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Kaderanalyse</h1>
          <p className="muted">Fähigkeit, Entwicklung, Form, Frische und Verträge – Grundlage für Aufstellung und Training.</p>
        </div>
        <div className="view-actions">
          <button className="btn ghost" onClick={onImport}>Kader importieren</button>
          <select className="select" value={selectedClubId} onChange={(event) => onSelectClub(event.target.value)}>
            {clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </div>
      </header>

      {!club ? (
        <Card><EmptyState title="Kein Verein" body="Importiere im Bereich Kader eine Mannschaft." /></Card>
      ) : (
        <>
          <div className="stat-grid">
            <StatTile label="Kaderwert" value={`${squadValue(club)} Mio`} hint={`${club.players.length} Spieler`} />
            <StatTile label="Gehälter" value={`${wageBill(club)} Mio`} hint="pro Jahr" />
            <StatTile label="Ø Fähigkeit" value={metrics?.ability ?? 0} hint={`Technik ${metrics?.technical}`} />
            <StatTile label="Ø Alter" value={metrics?.experience ?? 0} hint={`Tiefe ${metrics?.depth}`} />
          </div>

          <Card
            title="Kader"
            subtitle="Klick auf eine Spalte sortiert"
            actions={<Badge tone="info">{players.length} Spieler</Badge>}
          >
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Pos</th><th>Spieler</th>
                    <th className="num sortable" onClick={() => setSortKey('age')}>Alter</th>
                    <th className="num sortable" onClick={() => setSortKey('ability')}>Fähig.</th>
                    <th className="num sortable" onClick={() => setSortKey('potential')}>Pot.</th>
                    <th className="num sortable" onClick={() => setSortKey('form')}>Form</th>
                    <th>Frische</th>
                    <th className="num sortable" onClick={() => setSortKey('value')}>Wert</th>
                    <th className="num sortable" onClick={() => setSortKey('contract')}>Vertrag</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((player) => {
                    const condition = player.condition ?? 100;
                    return (
                      <tr key={player.id}>
                        <td><span className="pos-chip">{POSITION_LABELS[player.pos]}</span></td>
                        <td>
                          {player.name}
                          {player.age <= 21 && <Badge tone="accent">Talent</Badge>}
                        </td>
                        <td className="num">{player.age}</td>
                        <td className="num">{derivedAbility(player)}</td>
                        <td className="num">{player.potential ?? '–'}</td>
                        <td className="num">{player.form ?? '–'}</td>
                        <td>
                          <div className="mini-bar">
                            <Bar value={condition} tone={condition < 60 ? 'danger' : condition < 80 ? 'warn' : 'accent'} />
                            <span className="muted small">{condition}</span>
                          </div>
                        </td>
                        <td className="num">{player.value ? `${player.value} Mio` : '–'}</td>
                        <td className="num">{player.contractUntil ?? '–'}</td>
                        <td>
                          <Badge tone={player.status === 'injured' ? 'danger' : player.status === 'suspended' ? 'warn' : 'neutral'}>
                            {player.status === 'injured' ? 'verletzt' : player.status === 'suspended' ? 'gesperrt' : 'fit'}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid-2">
            <Card title="Entwicklung" subtitle="Trainingsfokus und Empfehlung je Spieler">
              <ul className="dev-list">
                {development.slice(0, 9).map((entry) => (
                  <li key={entry.playerId}>
                    <div>
                      <strong>{entry.name}</strong>
                      <span className="muted small block">
                        {entry.age} J. · {POSITION_LABELS[entry.pos]} · {entry.ability} → {entry.potential} (+{entry.gap})
                      </span>
                    </div>
                    <div className="dev-right">
                      <Badge tone="info">{entry.focusLabel}</Badge>
                      <Badge tone={entry.decision === 'sell' ? 'danger' : entry.decision === 'loan' ? 'warn' : entry.decision === 'observe' ? 'neutral' : 'accent'}>
                        {entry.decisionLabel}
                      </Badge>
                    </div>
                    <p className="muted small dev-reason">{entry.reason} {entry.focusReason}</p>
                  </li>
                ))}
              </ul>
            </Card>

            <div className="stack">
              <Card title="Trainingsplan" subtitle="Gruppiert nach schwächster Attributgruppe">
                {training.length === 0 ? (
                  <p className="muted small">Keine Empfehlung – alle Spieler sind voll belastbar.</p>
                ) : (
                  <ul className="bullet-list">
                    {training.map((group) => (
                      <li key={group.focus}>
                        <strong>{group.label}</strong>: {group.players.length} Spieler
                        <span className="muted small block">{group.players.slice(0, 5).join(', ')}{group.players.length > 5 ? ' …' : ''}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="Frische & Verträge" subtitle="Belastung steuern, Abgänge früh erkennen">
                <div className="row-between">
                  <span className="muted small">Auslaufende Verträge: {expiring.length}</span>
                  <button className="btn ghost small" onClick={() => onResetConditions(club.id)}>Alle auf 100</button>
                </div>
                <div className="cond-grid">
                  {club.players.map((player) => (
                    <label key={player.id} className={`cond-row ${(player.condition ?? 100) < 80 ? 'low' : ''}`}>
                      <span>{player.name}</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={player.condition ?? 100}
                        onChange={(event) => onCondition(club.id, player.id, Number(event.target.value))}
                      />
                    </label>
                  ))}
                </div>
                {expiring.length > 0 && (
                  <p className="muted small">
                    Auslaufend: {expiring.slice(0, 4).map((player) => `${player.name} (${player.contractUntil})`).join(', ')}
                  </p>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
