import type { Club, Fixture, MatchPlan, MatchResult, SavedTactic, Tactic } from '../types';
import { summariseSeason, leagueGamesFor } from '../engine/season';
import { expiringContracts, squadNeeds } from '../engine/scouting';
import { Badge, Card, EmptyState, StatTile } from '../components/ui';

export function Dashboard({
  clubs,
  selectedClubId,
  tactics,
  fixtures,
  plans,
  results,
  library,
  onNavigate,
}: {
  clubs: Club[];
  selectedClubId: string;
  tactics: Tactic[];
  fixtures: Fixture[];
  plans: MatchPlan[];
  results: MatchResult[];
  library: SavedTactic[];
  onNavigate: (view: 'kader' | 'taktik' | 'gegner' | 'transfers' | 'saison' | 'automation' | 'live') => void;
}) {
  const club = clubs.find((entry) => entry.id === selectedClubId) ?? clubs[0];
  const upcoming = club
    ? fixtures
        .filter((fixture) => fixture.clubId === club.id)
        .sort((a, b) => a.date.localeCompare(b.date))[0]
    : undefined;
  const plan = upcoming ? plans.find((entry) => entry.fixtureId === upcoming.id) : undefined;
  const summary = club ? summariseSeason(club, results, leagueGamesFor(club)) : null;
  const injured = club ? club.players.filter((player) => player.status === 'injured').length : 0;
  const tired = club ? club.players.filter((player) => (player.condition ?? 100) < 65).length : 0;
  const expiring = club ? expiringContracts(club).length : 0;
  const needs = club ? squadNeeds(club).filter((need) => need.severity >= 2) : [];
  const clubTactics = club ? library.filter((entry) => entry.clubId === club.id).length : 0;

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Übersicht</h1>
          <p className="muted">
            {club ? `${club.name} · ${club.league}` : 'Kein Verein geladen'} — lokale Engine, keine Cloud, keine API-Kosten.
          </p>
        </div>
        <div className="view-actions">
          <button className="btn ghost" onClick={() => onNavigate('kader')}>Kader</button>
          <button className="btn primary" onClick={() => onNavigate('gegner')}>Nächstes Spiel planen</button>
        </div>
      </header>

      <div className="stat-grid">
        <StatTile label="Vereine" value={clubs.length} hint={`${new Set(clubs.map((entry) => entry.league)).size} Ligen`} />
        <StatTile label="Punkte" value={summary ? summary.points : '–'} hint={summary ? `${summary.played} Spiele · Prognose ${summary.projectedPoints}` : ''} />
        <StatTile label="Taktikvarianten" value={clubTactics} hint="in der Bibliothek" />
        <StatTile label="Spiele geplant" value={club ? fixtures.filter((fixture) => fixture.clubId === club.id).length : 0} hint="mit Gegnerprofil" />
      </div>

      <div className="grid-2">
        <Card title="Nächstes Spiel" subtitle={upcoming ? new Date(upcoming.date).toLocaleDateString('de-DE') : 'kein Spiel geplant'}>
          {upcoming ? (
            <>
              <div className="next-match">
                <div>
                  <strong>{club?.name}</strong>
                  <span className="muted small block">{upcoming.venue === 'home' ? 'Heimspiel' : 'Auswärtsspiel'}</span>
                </div>
                <span className="vs">vs.</span>
                <div className="align-right">
                  <strong>{upcoming.opponent}</strong>
                  <span className="muted small block">Stärke {upcoming.strength}</span>
                </div>
              </div>
              <div className="spacer" />
              {plan ? (
                <div className="row-between">
                  <span className="muted small">
                    Empfehlung: <strong>{plan.tactic.formationName}</strong> · {plan.tactic.instructions.mentality}
                  </span>
                  <Badge tone={plan.edge >= 60 ? 'accent' : plan.edge >= 45 ? 'info' : 'warn'}>Einschätzung {plan.edge}</Badge>
                </div>
              ) : (
                <p className="muted small">Noch kein Spielplan berechnet.</p>
              )}
              <div className="spacer" />
              <div className="row-wrap">
                <button className="btn ghost small" onClick={() => onNavigate('gegner')}>Gegneranalyse</button>
                <button className="btn ghost small" onClick={() => onNavigate('live')}>Live-Assistent</button>
              </div>
            </>
          ) : (
            <EmptyState
              title="Kein Spiel geplant"
              body="Lege in der Gegneranalyse das nächste Spiel an."
              action={<button className="btn primary small" onClick={() => onNavigate('gegner')}>Spiel anlegen</button>}
            />
          )}
        </Card>

        <Card title="Handlungsbedarf" subtitle="Was jetzt Aufmerksamkeit braucht">
          <ul className="alert-list">
            {injured > 0 && <li><Badge tone="danger">Verletzt</Badge> {injured} Spieler fallen aus.</li>}
            {tired > 0 && <li><Badge tone="warn">Frische</Badge> {tired} Spieler unter 65 %.</li>}
            {needs.length > 0 && (
              <li>
                <Badge tone="danger">Kader</Badge> {needs.map((need) => need.label).join(', ')} unterbesetzt.
              </li>
            )}
            {expiring > 0 && <li><Badge tone="warn">Verträge</Badge> {expiring} Verträge laufen aus.</li>}
            {summary && summary.objectiveStatus !== 'on track' && (
              <li><Badge tone="warn">Saisonziel</Badge> Prognose {summary.projectedPoints} statt {summary.objectiveTarget} Punkte.</li>
            )}
            {injured === 0 && tired === 0 && needs.length === 0 && expiring === 0 && (
              <li className="muted small">Keine offenen Baustellen im Kader.</li>
            )}
          </ul>
          <div className="spacer" />
          <div className="row-wrap">
            <button className="btn ghost small" onClick={() => onNavigate('transfers')}>Transfers</button>
            <button className="btn ghost small" onClick={() => onNavigate('saison')}>Saison</button>
            <button className="btn ghost small" onClick={() => onNavigate('automation')}>Automatisierung</button>
          </div>
        </Card>
      </div>

      <Card title="Aktuelle Taktiken" subtitle="Zuletzt berechnet">
        {tactics.length === 0 ? (
          <EmptyState
            title="Noch keine Taktik"
            body="Starte die Automatisierung oder erzeuge eine Taktik im Taktikmanager."
            action={<button className="btn primary small" onClick={() => onNavigate('taktik')}>Zum Taktikmanager</button>}
          />
        ) : (
          <ul className="tactic-list">
            {[...tactics]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .slice(0, 6)
              .map((tactic) => (
                <li key={tactic.id} onClick={() => onNavigate('taktik')}>
                  <div>
                    <strong>{tactic.clubName}</strong>
                    <span className="muted small block">{tactic.formationName} · {tactic.league}</span>
                  </div>
                  <div className="tactic-list-right">
                    <Badge tone={tactic.fitScore >= 75 ? 'accent' : tactic.fitScore >= 60 ? 'info' : 'warn'}>{tactic.fitScore}</Badge>
                    <div className="bar"><span className="bar-fill accent" style={{ width: `${tactic.fitScore}%` }} /></div>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
