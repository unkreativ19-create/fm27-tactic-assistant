import { useMemo, useState } from 'react';
import type { Club, Fixture, MatchResult, SavedTactic, ScoutTarget, Tactic } from './types';
import { useStore } from './store';
import { generateTactic, rankStrength } from './engine/generate';
import { buildMatchPlans } from './engine/matchup';
import type { SnapshotImport } from './engine/snapshot';
import { bundleToJson, downloadFile, slugify, tacticToJson, tacticToMarkdown } from './engine/export';
import { Icon } from './components/icons';
import { ConfirmDialog, type ConfirmRequest } from './components/ui';
import { Dashboard } from './views/Dashboard';
import { Kader } from './views/Kader';
import { Taktik } from './views/Taktik';
import { Gegner } from './views/Gegner';
import { Live } from './views/Live';
import { Squads } from './views/Squads';
import { Transfer } from './views/Transfer';
import { Saison } from './views/Saison';
import { Automation, type BatchState } from './views/Automation';
import { ExportView } from './views/ExportView';
import { SettingsView } from './views/SettingsView';

type View =
  | 'dashboard' | 'kader' | 'taktik' | 'gegner' | 'live'
  | 'transfers' | 'saison' | 'automation' | 'export' | 'settings' | 'squads';

const NAV: { id: View; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Übersicht', icon: 'dashboard' },
  { id: 'kader', label: 'Kader', icon: 'squads' },
  { id: 'taktik', label: 'Taktik', icon: 'generator' },
  { id: 'gegner', label: 'Gegner', icon: 'matchday' },
  { id: 'live', label: 'Live', icon: 'live' },
  { id: 'transfers', label: 'Transfers', icon: 'transfer' },
  { id: 'saison', label: 'Saison', icon: 'season' },
  { id: 'automation', label: 'Automatisierung', icon: 'automation' },
  { id: 'export', label: 'Export', icon: 'export' },
  { id: 'settings', label: 'Einstellungen', icon: 'settings' },
];

export default function App() {
  const store = useStore();
  const { state } = store;
  const [view, setView] = useState<View>('dashboard');
  const [selectedClubId, setSelectedClubId] = useState(state.clubs[0]?.id ?? '');
  const [formationId, setFormationId] = useState('auto');
  const [confirmState, setConfirmState] = useState<ConfirmRequest | null>(null);
  const [toast, setToast] = useState('');
  const [batch, setBatch] = useState<BatchState>({ running: false, processed: 0, total: 0 });

  const strength = useMemo(() => rankStrength(state.clubs), [state.clubs]);
  const effectiveClubId = state.clubs.some((club) => club.id === selectedClubId)
    ? selectedClubId
    : state.clubs[0]?.id ?? '';

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(''), 2800);
  };

  const requestConfirm = (request: ConfirmRequest, force = false) => {
    if (!force && !state.settings.confirmImportant) {
      request.onConfirm();
      return;
    }
    setConfirmState(request);
  };

  const runSingle = (clubId: string, formation: string) => {
    const club = state.clubs.find((entry) => entry.id === clubId);
    if (!club) return;
    const tactic = generateTactic(club, {
      strength: strength.get(club.id) ?? 0.5,
      formationId: formation === 'auto' ? undefined : formation,
    });
    store.upsertTactic(tactic);
    store.log('Taktik erzeugt', `${club.name}: ${tactic.formationName} (${tactic.fitScore})`);
    setSelectedClubId(club.id);
    setView('taktik');
    notify(`${club.name}: ${tactic.formationName} erstellt.`);
  };

  const runBatch = (clubIds: string[]) => {
    const clubs = state.clubs.filter((club) => clubIds.includes(club.id));
    requestConfirm({
      title: 'Sammellauf starten',
      body: `${clubs.length} Vereine werden analysiert. Bestehende Taktiken dieser Vereine werden überschrieben.`,
      confirmLabel: 'Analysieren',
      onConfirm: () => {
        void (async () => {
          setBatch({ running: true, processed: 0, total: clubs.length });
          const generated: Tactic[] = [];
          for (const club of clubs) {
            await new Promise((resolve) => setTimeout(resolve, 14));
            generated.push(generateTactic(club, { strength: strength.get(club.id) ?? 0.5 }));
            setBatch((current) => ({ ...current, processed: current.processed + 1 }));
          }
          const ids = new Set(generated.map((tactic) => tactic.clubId));
          store.setTactics([...state.tactics.filter((tactic) => !ids.has(tactic.clubId)), ...generated]);
          store.log('Sammellauf', `${generated.length} Taktiken berechnet`);
          setBatch({ running: false, processed: clubs.length, total: clubs.length });
          if (state.settings.autoExport) {
            downloadFile(`fm27-taktiken-${new Date().toISOString().slice(0, 10)}.json`, bundleToJson(generated), 'application/json');
          }
          notify(`${generated.length} Taktiken berechnet.`);
        })();
      },
    });
  };

  const runMatchday = (clubId: string) => {
    const club = state.clubs.find((entry) => entry.id === clubId);
    if (!club) return;
    const clubFixtures = state.fixtures.filter((fixture) => fixture.clubId === clubId);
    if (clubFixtures.length === 0) {
      notify('Keine Spiele im Spielplan.');
      return;
    }
    requestConfirm({
      title: 'Spielplan analysieren',
      body: `${clubFixtures.length} Spiele für ${club.name}: pro Spiel wird die beste Formation gegen den Gegnerstil gewählt.`,
      confirmLabel: 'Analysieren',
      onConfirm: () => {
        const condition = new Map(club.players.map((player) => [player.id, player.condition ?? 100]));
        const planned = buildMatchPlans(club, clubFixtures, {
          strength: strength.get(club.id) ?? 0.5,
          condition,
        });
        const ids = new Set(planned.map((plan) => plan.fixtureId));
        store.setPlans([...state.plans.filter((plan) => !ids.has(plan.fixtureId)), ...planned]);
        store.log('Spielpläne berechnet', `${club.name}: ${planned.length} Spiele`);
        notify(`${planned.length} Spielpläne berechnet.`);
      },
    });
  };

  const addFixture = (fixture: Fixture) => {
    store.addFixture(fixture);
    notify('Spiel hinzugefügt.');
  };

  const removeFixture = (fixture: Fixture) => {
    requestConfirm(
      {
        title: 'Spiel entfernen',
        body: `${fixture.opponent} wird aus dem Spielplan gelöscht, inklusive vorhandenem Spielplan.`,
        confirmLabel: 'Entfernen',
        tone: 'danger',
        onConfirm: () => {
          store.removeFixture(fixture.id);
          notify('Spiel entfernt.');
        },
      },
      true,
    );
  };

  const saveTactic = (entry: SavedTactic) => {
    store.saveTactic(entry);
    notify(`${entry.name} gespeichert.`);
  };

  const addResult = (result: MatchResult) => {
    store.addResult(result);
    store.log('Ergebnis erfasst', `${result.opponent} ${result.goalsFor}:${result.goalsAgainst}`);
    notify('Ergebnis gespeichert.');
  };

  const addTarget = (target: ScoutTarget) => {
    store.addTarget(target);
    store.log('Scouting', `${target.name} beobachtet`);
    notify(`${target.name} zur Liste hinzugefügt.`);
  };

  const importSnapshot = (data: SnapshotImport) => {
    store.importSnapshot(data.club, data.fixtures, data.results);
    let planCount = 0;
    if (data.fixtures.length > 0) {
      const strengthMap = rankStrength([...state.clubs.filter((club) => club.id !== data.club.id), data.club]);
      const condition = new Map(data.club.players.map((player) => [player.id, player.condition ?? 100]));
      const plans = buildMatchPlans(data.club, data.fixtures, {
        strength: strengthMap.get(data.club.id) ?? 0.5,
        condition,
      });
      store.setPlansForClub(data.club.id, plans);
      planCount = plans.length;
    }
    setSelectedClubId(data.club.id);
    store.log(
      'FM27-Snapshot',
      `${data.club.name}: ${data.playerCount} Spieler, ${data.fixtures.length} Spiele, ${planCount} Spielpläne`,
    );
    notify(`${data.club.name} übernommen · ${planCount} Spielpläne automatisch berechnet.`);
    setView('kader');
  };

  const handleDownload = (tactic: Tactic, kind: 'md' | 'json') => {
    const base = `${slugify(tactic.clubName)}-${slugify(tactic.formationName)}`;
    if (kind === 'md') {
      downloadFile(`${base}.md`, tacticToMarkdown(tactic));
    } else {
      downloadFile(`${base}.json`, tacticToJson(tactic), 'application/json');
    }
    notify(`${base}.${kind} gespeichert.`);
  };

  const exportBundle = () => {
    requestConfirm({
      title: 'Alle Taktiken exportieren',
      body: `${state.tactics.length} Taktiken werden als eine JSON-Datei gespeichert.`,
      confirmLabel: 'Exportieren',
      onConfirm: () => {
        downloadFile(
          `fm27-taktiken-${new Date().toISOString().slice(0, 10)}.json`,
          bundleToJson(state.tactics),
          'application/json',
        );
        notify('Paket gespeichert.');
      },
    });
  };

  const removeClub = (club: Club) => {
    requestConfirm(
      {
        title: 'Verein entfernen',
        body: `${club.name} wird mit Taktiken, Spielen, Ergebnissen und Bibliothek gelöscht. Das lässt sich nicht rückgängig machen.`,
        confirmLabel: 'Entfernen',
        tone: 'danger',
        onConfirm: () => {
          store.removeClub(club.id);
          notify(`${club.name} entfernt.`);
        },
      },
      true,
    );
  };

  const addClub = (club: Club) => {
    store.addClubs([club]);
    setSelectedClubId(club.id);
    notify(`${club.name} mit ${club.players.length} Spielern importiert.`);
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">FM27</span>
          <span className="brand-text">
            Tactic <strong>Assistant</strong>
            <span className="edition">Ultimate</span>
          </span>
        </div>

        <nav className="nav">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${view === item.id ? 'active' : ''}`}
              onClick={() => setView(item.id)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.id === 'automation' && state.settings.fullAuto && <span className="nav-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="status-line">
            <span className="dot" />
            Lokale Engine aktiv
          </div>
          <div className="muted small">{state.clubs.length} Vereine · {state.tactics.length} Taktiken</div>
          <div className="muted small">{state.library.length} Varianten · {state.results.length} Spiele</div>
        </div>
      </aside>

      <main className="main">
        {view === 'dashboard' && (
          <Dashboard
            clubs={state.clubs}
            selectedClubId={effectiveClubId}
            tactics={state.tactics}
            fixtures={state.fixtures}
            plans={state.plans}
            results={state.results}
            library={state.library}
            onNavigate={(target) => setView(target)}
          />
        )}
        {view === 'kader' && (
          <Kader
            clubs={state.clubs}
            selectedClubId={effectiveClubId}
            onSelectClub={setSelectedClubId}
            onCondition={store.setCondition}
            onResetConditions={store.resetConditions}
            onImport={() => setView('squads')}
          />
        )}
        {view === 'taktik' && (
          <Taktik
            clubs={state.clubs}
            tactics={state.tactics}
            library={state.library}
            selectedClubId={effectiveClubId}
            formationId={formationId}
            onSelectClub={setSelectedClubId}
            onSelectFormation={setFormationId}
            onGenerate={runSingle}
            onSave={saveTactic}
            onRemoveSaved={(entry) => store.removeSavedTactic(entry.id)}
            onConfirm={requestConfirm}
            onLog={store.log}
          />
        )}
        {view === 'gegner' && (
          <Gegner
            clubs={state.clubs}
            fixtures={state.fixtures}
            plans={state.plans}
            selectedClubId={effectiveClubId}
            onSelectClub={setSelectedClubId}
            onAddFixture={addFixture}
            onRemoveFixture={removeFixture}
            onRun={runMatchday}
            onExport={(tactic) => handleDownload(tactic, 'md')}
          />
        )}
        {view === 'live' && (
          <Live
            clubs={state.clubs}
            tactics={state.tactics}
            selectedClubId={effectiveClubId}
            onSelectClub={setSelectedClubId}
            onSaveResult={addResult}
            onNavigate={(target) => setView(target)}
          />
        )}
        {view === 'transfers' && (
          <Transfer
            clubs={state.clubs}
            selectedClubId={effectiveClubId}
            targets={state.targets}
            onSelectClub={setSelectedClubId}
            onAddTarget={addTarget}
            onRemoveTarget={(target) => store.removeTarget(target.id)}
            onConfirm={(request) => requestConfirm({ ...request, tone: request.danger ? 'danger' : 'default' })}
          />
        )}
        {view === 'saison' && (
          <Saison
            clubs={state.clubs}
            results={state.results}
            selectedClubId={effectiveClubId}
            onSelectClub={setSelectedClubId}
            onAddResult={addResult}
            onRemoveResult={(result) => store.removeResult(result.id)}
            onConfirm={(request) => requestConfirm({ ...request, tone: request.danger ? 'danger' : 'default' })}
          />
        )}
        {view === 'automation' && (
          <Automation
            clubs={state.clubs}
            tactics={state.tactics}
            settings={state.settings}
            batch={batch}
            log={state.log}
            onRun={runBatch}
            onNavigate={(target) => setView(target)}
            onSetAutomation={store.setAutomation}
            onClearLog={store.clearLog}
          />
        )}
        {view === 'export' && (
          <ExportView tactics={state.tactics} onDownload={handleDownload} onExportBundle={exportBundle} />
        )}
        {view === 'settings' && (
          <SettingsView
            settings={state.settings}
            onUpdate={store.updateSettings}
            onReset={() =>
              requestConfirm(
                {
                  title: 'Daten zurücksetzen',
                  body: 'Alle Vereine, Taktiken, Spiele, Ergebnisse und Einstellungen werden gelöscht und die Demo-Daten neu geladen.',
                  confirmLabel: 'Zurücksetzen',
                  tone: 'danger',
                  onConfirm: () => {
                    store.resetAll();
                    setSelectedClubId('');
                    notify('Zurückgesetzt.');
                  },
                },
                true,
              )
            }
            clubCount={state.clubs.length}
            tacticCount={state.tactics.length}
          />
        )}
        {view === 'squads' && (
          <Squads clubs={state.clubs} onAdd={addClub} onRemove={removeClub} onSnapshot={importSnapshot} />
        )}
      </main>

      {confirmState && <ConfirmDialog request={confirmState} onCancel={() => setConfirmState(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
