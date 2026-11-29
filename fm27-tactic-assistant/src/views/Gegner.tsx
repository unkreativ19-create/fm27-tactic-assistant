import { useMemo, useState } from 'react';
import type { Club, Fixture, MatchPlan, OpponentStyle, Tactic } from '../types';
import { OPPONENT_STYLES } from '../engine/matchup';
import { FORMATIONS } from '../engine/formations';
import { Badge, Card, EmptyState } from '../components/ui';
import { Pitch } from '../components/Pitch';

const today = () => new Date().toISOString().slice(0, 10);

export function Gegner({
  clubs,
  fixtures,
  plans,
  selectedClubId,
  onSelectClub,
  onAddFixture,
  onRemoveFixture,
  onRun,
  onExport,
}: {
  clubs: Club[];
  fixtures: Fixture[];
  plans: MatchPlan[];
  selectedClubId: string;
  onSelectClub: (id: string) => void;
  onAddFixture: (fixture: Fixture) => void;
  onRemoveFixture: (fixture: Fixture) => void;
  onRun: (clubId: string) => void;
  onExport: (tactic: Tactic) => void;
}) {
  const club = clubs.find((entry) => entry.id === selectedClubId);
  const clubFixtures = fixtures.filter((fixture) => fixture.clubId === selectedClubId);
  const clubPlans = useMemo(
    () => plans.filter((plan) => plan.tactic.clubId === selectedClubId),
    [plans, selectedClubId],
  );

  const [opponent, setOpponent] = useState('');
  const [style, setStyle] = useState<OpponentStyle>('balanced');
  const [strength, setStrength] = useState(14);
  const [venue, setVenue] = useState<'home' | 'away'>('home');
  const [date, setDate] = useState(today());
  const [opponentFormation, setOpponentFormation] = useState('');
  const [keyPlayer, setKeyPlayer] = useState('');
  const [weakness, setWeakness] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');

  const selectedPlan = clubPlans.find((plan) => plan.id === selectedPlanId) ?? clubPlans[0];

  const add = () => {
    if (!club || !opponent.trim()) return;
    onAddFixture({
      id: `fx-${Date.now().toString(36)}`,
      clubId: club.id,
      opponent: opponent.trim(),
      style,
      strength,
      venue,
      date,
      opponentFormation: opponentFormation || undefined,
      keyPlayer: keyPlayer.trim() || undefined,
      weakness: weakness.trim() || undefined,
    });
    setOpponent('');
    setKeyPlayer('');
    setWeakness('');
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Gegneranalyse</h1>
          <p className="muted">Gegnerprofil, Formation, Schlüsselspieler und Schwächen – daraus entsteht der Spielplan.</p>
        </div>
        <div className="view-actions">
          <select className="select" value={selectedClubId} onChange={(event) => onSelectClub(event.target.value)}>
            {clubs.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
          <button className="btn primary" disabled={!club || clubFixtures.length === 0} onClick={() => club && onRun(club.id)}>
            {clubFixtures.length > 0 ? `${clubFixtures.length} Spiele analysieren` : 'Spiel anlegen'}
          </button>
        </div>
      </header>

      {!club ? (
        <Card><EmptyState title="Kein Verein" body="Importiere zuerst einen Kader." /></Card>
      ) : (
        <>
          <div className="grid-2">
            <Card title="Gegnerprofil" subtitle="Je genauer das Profil, desto konkreter die Empfehlung">
              <div className="form-row">
                <label>Gegner<input value={opponent} onChange={(event) => setOpponent(event.target.value)} placeholder="FC Musterstadt" /></label>
                <label>
                  Stil
                  <select className="select" value={style} onChange={(event) => setStyle(event.target.value as OpponentStyle)}>
                    {OPPONENT_STYLES.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                  </select>
                </label>
                <label>
                  Formation
                  <select className="select" value={opponentFormation} onChange={(event) => setOpponentFormation(event.target.value)}>
                    <option value="">unbekannt</option>
                    {FORMATIONS.map((formation) => <option key={formation.id} value={formation.id}>{formation.name}</option>)}
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label>Gegnerstärke (1–20)<input type="number" min={1} max={20} value={strength} onChange={(event) => setStrength(Math.max(1, Math.min(20, Number(event.target.value) || 1)))} /></label>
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
                <label>Schlüsselspieler<input value={keyPlayer} onChange={(event) => setKeyPlayer(event.target.value)} placeholder="Nr. 10, Stürmer" /></label>
                <label>Schwäche<input value={weakness} onChange={(event) => setWeakness(event.target.value)} placeholder="langsame Innenverteidiger" /></label>
                <label>&nbsp;<button className="btn primary" onClick={add} disabled={!opponent.trim()}>Hinzufügen</button></label>
              </div>
              <p className="muted small">{OPPONENT_STYLES.find((entry) => entry.id === style)?.hint}</p>
            </Card>

            <Card title="Spielplan" subtitle={`${clubFixtures.length} Spiele geplant`}>
              {clubFixtures.length === 0 ? (
                <EmptyState title="Kein Spiel" body="Lege links das nächste Spiel an." />
              ) : (
                <ul className="fixture-list">
                  {clubFixtures.map((fixture) => {
                    const plan = clubPlans.find((entry) => entry.fixtureId === fixture.id);
                    return (
                      <li key={fixture.id}>
                        <div>
                          <strong>{fixture.venue === 'home' ? 'vs.' : '@'} {fixture.opponent}</strong>
                          <span className="muted small block">
                            {new Date(fixture.date).toLocaleDateString('de-DE')} · Stärke {fixture.strength}
                            {fixture.opponentFormation ? ` · ${FORMATIONS.find((f) => f.id === fixture.opponentFormation)?.name}` : ''}
                          </span>
                        </div>
                        <div className="row-wrap">
                          {plan && <Badge tone="info">{plan.tactic.formationName}</Badge>}
                          <button className="btn ghost small" onClick={() => onRemoveFixture(fixture)}>Entfernen</button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <Card title="Spielpläne" subtitle="Formation und Anpassungen je Gegner">
            {clubPlans.length === 0 ? (
              <EmptyState title="Noch keine Analyse" body="Starte die Analyse, sobald die Spiele angelegt sind." />
            ) : (
              <table className="table">
                <thead>
                  <tr><th>Datum</th><th>Gegner</th><th>Ort</th><th>Formation</th><th>Mentality</th><th className="num">Einschätzung</th></tr>
                </thead>
                <tbody>
                  {clubPlans.map((plan) => {
                    const fixture = clubFixtures.find((entry) => entry.id === plan.fixtureId);
                    return (
                      <tr key={plan.id} className={selectedPlan?.id === plan.id ? 'selected-row' : ''} onClick={() => setSelectedPlanId(plan.id)}>
                        <td>{fixture ? new Date(fixture.date).toLocaleDateString('de-DE') : '–'}</td>
                        <td>{fixture?.opponent ?? '–'}</td>
                        <td>{fixture?.venue === 'home' ? 'Heim' : 'Auswärts'}</td>
                        <td>{plan.tactic.formationName}</td>
                        <td>{plan.tactic.instructions.mentality}</td>
                        <td className="num">
                          <Badge tone={plan.edge >= 60 ? 'accent' : plan.edge >= 45 ? 'info' : 'warn'}>{plan.edge}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>

          {selectedPlan && (
            <div className="grid-2 pitch-grid">
              <Card
                title={`${selectedPlan.tactic.formationName} — ${selectedPlan.tactic.clubName}`}
                subtitle={clubFixtures.find((entry) => entry.id === selectedPlan.fixtureId)?.opponent ?? ''}
                actions={
                  <>
                    <Badge tone={selectedPlan.edge >= 60 ? 'accent' : selectedPlan.edge >= 45 ? 'info' : 'warn'}>Einschätzung {selectedPlan.edge}</Badge>
                    <button className="btn ghost small" onClick={() => onExport(selectedPlan.tactic)}>Export</button>
                  </>
                }
              >
                <Pitch xi={selectedPlan.tactic.xi} formationName={selectedPlan.tactic.formationName} />
              </Card>
              <Card title="Anpassungen" subtitle="Was für dieses Spiel geändert wurde">
                <ul className="bullet-list">
                  {selectedPlan.notes.map((note, index) => <li key={index}>{note}</li>)}
                </ul>
                <div className="spacer" />
                <dl className="instr-list compact">
                  <div><dt>Mentality</dt><dd>{selectedPlan.tactic.instructions.mentality}</dd></div>
                  <div><dt>Passwege</dt><dd>{selectedPlan.tactic.instructions.inPossession.passingDirectness}</dd></div>
                  <div><dt>Abwehrlinie</dt><dd>{selectedPlan.tactic.instructions.outOfPossession.defensiveLine}</dd></div>
                  <div><dt>Block</dt><dd>{selectedPlan.tactic.instructions.outOfPossession.lineOfEngagement}</dd></div>
                  <div><dt>Schalter</dt><dd>{selectedPlan.tactic.instructions.inPossession.toggles.join(' · ') || '–'}</dd></div>
                </dl>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
