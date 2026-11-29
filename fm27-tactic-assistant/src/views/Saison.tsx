import { useMemo, useState } from 'react';
import type { Club, MatchResult } from '../types';
import { leagueGamesFor, summariseSeason } from '../engine/season';
import { Badge, Bar, Card, EmptyState, StatTile } from '../components/ui';

export function Saison({
  clubs,
  results,
  selectedClubId,
  onSelectClub,
  onAddResult,
  onRemoveResult,
  onConfirm,
}: {
  clubs: Club[];
  results: MatchResult[];
  selectedClubId: string;
  onSelectClub: (id: string) => void;
  onAddResult: (result: MatchResult) => void;
  onRemoveResult: (result: MatchResult) => void;
  onConfirm: (request: { title: string; body: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void }) => void;
}) {
  const club = clubs.find((entry) => entry.id === selectedClubId);
  const own = useMemo(() => results.filter((entry) => entry.clubId === selectedClubId), [results, selectedClubId]);
  const summary = useMemo(
    () => (club ? summariseSeason(club, results, leagueGamesFor(club)) : null),
    [club, results],
  );

  const [opponent, setOpponent] = useState('');
  const [venue, setVenue] = useState<'home' | 'away'>('home');
  const [goalsFor, setGoalsFor] = useState(0);
  const [goalsAgainst, setGoalsAgainst] = useState(0);
  const [possession, setPossession] = useState(50);
  const [xgFor, setXgFor] = useState(1.2);
  const [xgAgainst, setXgAgainst] = useState(1.2);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const add = () => {
    if (!club || !opponent.trim()) return;
    onAddResult({
      id: `res-${Date.now().toString(36)}`,
      clubId: club.id,
      date,
      opponent: opponent.trim(),
      venue,
      goalsFor,
      goalsAgainst,
      possession,
      xgFor,
      xgAgainst,
    });
    setOpponent('');
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Saison & Verein</h1>
          <p className="muted">Ergebnisse erfassen, Punkteprognose verfolgen, Saisonziel prüfen.</p>
        </div>
        <div className="view-actions">
          <select className="select" value={selectedClubId} onChange={(event) => onSelectClub(event.target.value)}>
            {clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </div>
      </header>

      {!club || !summary ? (
        <Card><EmptyState title="Kein Verein" body="Importiere zuerst einen Kader." /></Card>
      ) : (
        <>
          <div className="stat-grid">
            <StatTile label="Punkte" value={summary.points} hint={`${summary.played} Spiele`} />
            <StatTile label="Prognose" value={summary.projectedPoints} hint={`Ziel ${summary.objectiveTarget}`} />
            <StatTile label="Form" value={summary.form.length > 0 ? summary.form.map((entry) => entry.outcome).join(' ') : '–'} hint="letzte 5" />
            <StatTile label="Tore" value={`${summary.goalsFor}:${summary.goalsAgainst}`} hint={summary.xgDiff !== null ? `xG ${summary.xgDiff > 0 ? '+' : ''}${summary.xgDiff}` : 'ohne xG'} />
          </div>

          <div className="grid-2">
            <Card title="Saisonziel" subtitle={summary.objective} actions={<Badge tone={summary.objectiveStatus === 'on track' ? 'accent' : summary.objectiveStatus === 'gefährdet' ? 'warn' : 'danger'}>{summary.objectiveStatus}</Badge>}>
              <div className="row-between">
                <span className="muted small">Prognose {summary.projectedPoints} Punkte</span>
                <span className="muted small">Ziel {summary.objectiveTarget} Punkte</span>
              </div>
              <div className="spacer" />
              <Bar value={Math.min(100, (summary.projectedPoints / summary.objectiveTarget) * 100)} tone={summary.objectiveStatus === 'on track' ? 'accent' : summary.objectiveStatus === 'gefährdet' ? 'warn' : 'danger'} />
              <div className="spacer" />
              <dl className="instr-list compact">
                <div><dt>Bilanz</dt><dd>{summary.wins}S · {summary.draws}U · {summary.losses}N</dd></div>
                <div><dt>Punkte/Spiel</dt><dd>{summary.ppg}</dd></div>
                <div><dt>Liga</dt><dd>{club.league}</dd></div>
                <div><dt>Budget</dt><dd>{club.budget ? `${club.budget} Mio` : '–'}</dd></div>
              </dl>
            </Card>

            <Card title="Ergebnis erfassen" subtitle="Fließt in Prognose, Form und xG-Bilanz">
              <div className="form-row">
                <label>Gegner<input value={opponent} onChange={(event) => setOpponent(event.target.value)} /></label>
                <label>
                  Ort
                  <select className="select" value={venue} onChange={(event) => setVenue(event.target.value as 'home' | 'away')}>
                    <option value="home">Heim</option>
                    <option value="away">Auswärts</option>
                  </select>
                </label>
                <label>Datum<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
              </div>
              <div className="form-row">
                <label>Tore wir<input type="number" min={0} max={9} value={goalsFor} onChange={(event) => setGoalsFor(Number(event.target.value))} /></label>
                <label>Tore Gegner<input type="number" min={0} max={9} value={goalsAgainst} onChange={(event) => setGoalsAgainst(Number(event.target.value))} /></label>
                <label>Ballbesitz %<input type="number" min={0} max={100} value={possession} onChange={(event) => setPossession(Number(event.target.value))} /></label>
              </div>
              <div className="form-row">
                <label>xG wir<input type="number" step={0.1} value={xgFor} onChange={(event) => setXgFor(Number(event.target.value))} /></label>
                <label>xG Gegner<input type="number" step={0.1} value={xgAgainst} onChange={(event) => setXgAgainst(Number(event.target.value))} /></label>
                <label>&nbsp;<button className="btn primary" onClick={add} disabled={!opponent.trim()}>Speichern</button></label>
              </div>
            </Card>
          </div>

          <Card title="Spiele" subtitle={`${own.length} Ergebnisse erfasst`}>
            {own.length === 0 ? (
              <EmptyState title="Noch keine Ergebnisse" body="Trage Spiele ein oder übernimm sie aus dem Live-Assistenten." />
            ) : (
              <table className="table">
                <thead>
                  <tr><th>Datum</th><th>Gegner</th><th>Ort</th><th className="num">Ergebnis</th><th className="num">Ballbesitz</th><th className="num">xG</th><th /></tr>
                </thead>
                <tbody>
                  {[...own].sort((a, b) => b.date.localeCompare(a.date)).map((result) => {
                    const outcome = result.goalsFor > result.goalsAgainst ? 'S' : result.goalsFor === result.goalsAgainst ? 'U' : 'N';
                    return (
                      <tr key={result.id}>
                        <td>{new Date(result.date).toLocaleDateString('de-DE')}</td>
                        <td>{result.opponent}</td>
                        <td>{result.venue === 'home' ? 'Heim' : 'Auswärts'}</td>
                        <td className="num">
                          <Badge tone={outcome === 'S' ? 'accent' : outcome === 'U' ? 'warn' : 'danger'}>
                            {result.goalsFor}:{result.goalsAgainst}
                          </Badge>
                        </td>
                        <td className="num">{result.possession ?? '–'}%</td>
                        <td className="num">{result.xgFor ?? '–'} : {result.xgAgainst ?? '–'}</td>
                        <td>
                          <button
                            className="btn ghost small"
                            onClick={() =>
                              onConfirm({
                                title: 'Ergebnis löschen',
                                body: `${result.opponent} ${result.goalsFor}:${result.goalsAgainst} wird entfernt.`,
                                confirmLabel: 'Löschen',
                                danger: true,
                                onConfirm: () => onRemoveResult(result),
                              })
                            }
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
