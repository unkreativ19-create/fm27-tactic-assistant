import { useMemo, useState } from 'react';
import type { Club, MatchResult, Tactic } from '../types';
import { liveAdvice, matchMomentum } from '../engine/live';
import { Badge, Card, EmptyState } from '../components/ui';

export function Live({
  clubs,
  tactics,
  selectedClubId,
  onSelectClub,
  onSaveResult,
  onNavigate,
}: {
  clubs: Club[];
  tactics: Tactic[];
  selectedClubId: string;
  onSelectClub: (id: string) => void;
  onSaveResult: (result: MatchResult) => void;
  onNavigate: (view: 'taktik' | 'gegner') => void;
}) {
  const club = clubs.find((entry) => entry.id === selectedClubId);
  const tactic = tactics.find((entry) => entry.clubId === selectedClubId);
  const [minute, setMinute] = useState(60);
  const [goalsFor, setGoalsFor] = useState(0);
  const [goalsAgainst, setGoalsAgainst] = useState(0);
  const [possession, setPossession] = useState(50);
  const [xgFor, setXgFor] = useState(0);
  const [xgAgainst, setXgAgainst] = useState(0);
  const [opponent, setOpponent] = useState('Gegner');
  const [saved, setSaved] = useState(false);

  const input = { minute, goalsFor, goalsAgainst, possession, xgFor, xgAgainst };
  const advice = useMemo(
    () => (tactic && club ? liveAdvice(input, tactic, club) : []),
    [tactic, club, minute, goalsFor, goalsAgainst, possession, xgFor, xgAgainst],
  );
  const momentum = matchMomentum(input);

  const save = () => {
    if (!club) return;
    onSaveResult({
      id: `res-${Date.now().toString(36)}`,
      clubId: club.id,
      date: new Date().toISOString().slice(0, 10),
      opponent: opponent.trim() || 'Gegner',
      venue: 'home',
      goalsFor,
      goalsAgainst,
      possession,
      xgFor,
      xgAgainst,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Live-Assistent</h1>
          <p className="muted">
            Manuelle Spieldaten eingeben – Empfehlungen für Umstellung und Wechsel. Ein direkter Zugriff auf das laufende Spiel ist nicht enthalten.
          </p>
        </div>
        <div className="view-actions">
          <select className="select" value={selectedClubId} onChange={(event) => onSelectClub(event.target.value)}>
            {clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
          <button className="btn ghost" onClick={() => onNavigate('taktik')}>Taktik öffnen</button>
        </div>
      </header>

      {!tactic ? (
        <Card>
          <EmptyState
            title="Keine Taktik für diesen Verein"
            body="Der Live-Assistent braucht eine Startelf. Erzeuge zuerst eine Taktik."
            action={<button className="btn primary" onClick={() => onNavigate('taktik')}>Zum Taktikmanager</button>}
          />
        </Card>
      ) : (
        <div className="grid-2">
          <Card title="Spieldaten" subtitle={`${tactic.formationName} · ${tactic.instructions.mentality}`}>
            <div className="form-row">
              <label>Minute<input type="number" min={1} max={95} value={minute} onChange={(event) => setMinute(Number(event.target.value))} /></label>
              <label>Tore wir<input type="number" min={0} max={9} value={goalsFor} onChange={(event) => setGoalsFor(Number(event.target.value))} /></label>
              <label>Tore Gegner<input type="number" min={0} max={9} value={goalsAgainst} onChange={(event) => setGoalsAgainst(Number(event.target.value))} /></label>
            </div>
            <div className="form-row">
              <label>Ballbesitz %<input type="number" min={0} max={100} value={possession} onChange={(event) => setPossession(Number(event.target.value))} /></label>
              <label>xG wir<input type="number" step={0.1} min={0} max={6} value={xgFor} onChange={(event) => setXgFor(Number(event.target.value))} /></label>
              <label>xG Gegner<input type="number" step={0.1} min={0} max={6} value={xgAgainst} onChange={(event) => setXgAgainst(Number(event.target.value))} /></label>
            </div>
            <div className="form-row">
              <label>Gegner<input value={opponent} onChange={(event) => setOpponent(event.target.value)} /></label>
            </div>

            <div className="spacer" />
            <div className="row-between">
              <span className="muted small">Momentum</span>
              <strong>{momentum}</strong>
            </div>
            <div className="bar"><span className={`bar-fill ${momentum >= 55 ? 'accent' : momentum >= 40 ? 'warn' : 'danger'}`} style={{ width: `${momentum}%` }} /></div>
            <div className="spacer" />
            <button className="btn primary" onClick={save}>{saved ? 'Gespeichert ✓' : 'Spiel als Ergebnis speichern'}</button>
            <p className="muted small">Gespeicherte Ergebnisse fließen in Punkteprognose und Formkurve ein.</p>
          </Card>

          <Card title="Empfehlungen" subtitle={`${advice.length} Hinweise für Minute ${minute}`}>
            {advice.length === 0 ? (
              <EmptyState title="Keine Auffälligkeit" body="System läuft im Soll. Nächste Prüfung nach dem nächsten Spielabschnitt." />
            ) : (
              <ul className="advice-list">
                {advice.map((entry) => (
                  <li key={entry.title}>
                    <div className="row-between">
                      <strong>{entry.title}</strong>
                      <Badge tone={entry.severity === 'critical' ? 'danger' : entry.severity === 'warn' ? 'warn' : 'info'}>
                        {entry.kind === 'substitution' ? 'Wechsel' : entry.kind === 'mental' ? 'Mentalität' : 'Taktik'}
                      </Badge>
                    </div>
                    <p className="muted small">{entry.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
