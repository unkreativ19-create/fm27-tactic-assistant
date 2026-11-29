import type { AuditEntry, AutomationActionId, AutomationMode, Club, Settings, Tactic } from '../types';
import { Badge, Bar, Card, EmptyState, StatTile } from '../components/ui';

export interface BatchState {
  running: boolean;
  processed: number;
  total: number;
}

const RULES: { id: AutomationActionId; label: string; hint: string }[] = [
  { id: 'lineup', label: 'Startelf berechnen', hint: 'Bei jedem Spiel automatisch die beste Elf.' },
  { id: 'bench', label: 'Ersatzbank zusammenstellen', hint: 'Sieben Spieler nach Qualität und Positionsabdeckung.' },
  { id: 'tactic', label: 'Taktik anpassen', hint: 'Formation und Instruktionen je Gegner.' },
  { id: 'roles', label: 'Rollen ändern', hint: 'Rollen und Aufgaben innerhalb der Formation.' },
  { id: 'subs', label: 'Wechsel durchführen', hint: 'Empfehlungen ab Minute 55.' },
  { id: 'marking', label: 'Gegner eng decken', hint: 'Manndeckung für Schlüsselspieler.' },
  { id: 'training', label: 'Trainingspläne erstellen', hint: 'Fokus pro Spieler aus Attributlücken.' },
  { id: 'transfers', label: 'Transfers durchführen', hint: 'Nur mit Bestätigung – Budget bleibt geschützt.' },
];

const MODE_LABEL: Record<AutomationMode, string> = { auto: 'Automatisch', confirm: 'Mit Bestätigung', off: 'Aus' };

export function Automation({
  clubs,
  tactics,
  settings,
  batch,
  log,
  onRun,
  onNavigate,
  onSetAutomation,
  onClearLog,
}: {
  clubs: Club[];
  tactics: Tactic[];
  settings: Settings;
  batch: BatchState;
  log: AuditEntry[];
  onRun: (clubIds: string[]) => void;
  onNavigate: (view: 'kader' | 'taktik' | 'gegner' | 'transfers') => void;
  onSetAutomation: (action: AutomationActionId, mode: AutomationMode) => void;
  onClearLog: () => void;
}) {
  const eligible = clubs.filter((club) => club.players.length >= 11);
  const skipped = clubs.length - eligible.length;
  const leagues = new Set(eligible.map((club) => club.league)).size;
  const progress = batch.total === 0 ? 0 : Math.round((batch.processed / batch.total) * 100);
  const autoCount = RULES.filter((rule) => settings.automation[rule.id] === 'auto').length;

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Automatisierungszentrum</h1>
          <p className="muted">Lege pro Aufgabe fest, ob sie automatisch, mit Bestätigung oder gar nicht läuft.</p>
        </div>
      </header>

      <div className="stat-grid">
        <StatTile label="Vereine im Lauf" value={eligible.length} hint={skipped > 0 ? `${skipped} ohne volle Elf` : 'alle bereit'} />
        <StatTile label="Ligen" value={leagues} hint="kein Ligalimit" />
        <StatTile label="Taktiken" value={tactics.length} hint="gespeichert" />
        <StatTile label="Automatisch" value={`${autoCount}/${RULES.length}`} hint="Aufgaben" />
      </div>

      <Card title="Regeln" subtitle="Jede Änderung wird protokolliert">
        <div className="rules">
          {RULES.map((rule) => (
            <div key={rule.id} className="rule-row">
              <div>
                <strong>{rule.label}</strong>
                <span className="muted small block">{rule.hint}</span>
              </div>
              <select
                className="select"
                value={settings.automation[rule.id]}
                onChange={(event) => onSetAutomation(rule.id, event.target.value as AutomationMode)}
              >
                {(['auto', 'confirm', 'off'] as AutomationMode[]).map((mode) => (
                  <option key={mode} value={mode}>{MODE_LABEL[mode]}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="Sammellauf"
        subtitle="Startelf, Bank, Taktik und Rollen für alle Vereine"
        actions={<Badge tone={settings.fullAuto ? 'accent' : 'neutral'}>{settings.fullAuto ? 'Vollautomatisch' : 'Einzelschritt'}</Badge>}
      >
        {eligible.length === 0 ? (
          <EmptyState
            title="Keine analysierbaren Kader"
            body="Es werden mindestens 11 Spieler pro Verein benötigt."
            action={<button className="btn primary" onClick={() => onNavigate('kader')}>Kader importieren</button>}
          />
        ) : (
          <>
            <div className="run-row">
              <button className="btn primary" disabled={batch.running} onClick={() => onRun(eligible.map((club) => club.id))}>
                {batch.running ? `Läuft … ${batch.processed}/${batch.total}` : `Alle ${eligible.length} Vereine analysieren`}
              </button>
              <button className="btn ghost" onClick={() => onNavigate('gegner')}>Spielpläne</button>
              {batch.running && <span className="muted small">{progress}%</span>}
            </div>
            {batch.running && <div className="progress"><span style={{ width: `${progress}%` }} /></div>}
            <p className="muted small">
              {settings.confirmImportant
                ? 'Vor dem Start erscheint eine Sicherheitsbestätigung.'
                : 'Sicherheitsbestätigung ist deaktiviert – der Lauf startet sofort.'}
            </p>
          </>
        )}
      </Card>

      <Card title="Protokoll" subtitle="Letzte Aktionen" actions={<button className="btn ghost small" onClick={onClearLog}>Leeren</button>}>
        {log.length === 0 ? (
          <EmptyState title="Kein Protokoll" body="Sobald Aktionen laufen, erscheinen sie hier." />
        ) : (
          <ul className="log-list">
            {log.slice(0, 20).map((entry) => (
              <li key={entry.id}>
                <span className="muted small">{new Date(entry.at).toLocaleTimeString('de-DE')}</span>
                <strong>{entry.action}</strong>
                <span className="muted small">{entry.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Ergebnisse" subtitle="Aktuelle Taktik je Verein">
        {tactics.length === 0 ? (
          <EmptyState title="Noch keine Ergebnisse" body="Starte den Sammellauf." />
        ) : (
          <table className="table">
            <thead>
              <tr><th>Verein</th><th>Liga</th><th>Formation</th><th>Mentality</th><th className="num">Passung</th><th>Status</th></tr>
            </thead>
            <tbody>
              {[...tactics].sort((a, b) => b.fitScore - a.fitScore).map((tactic) => (
                <tr key={tactic.id}>
                  <td>{tactic.clubName}</td>
                  <td className="muted">{tactic.league}</td>
                  <td>{tactic.formationName}</td>
                  <td>{tactic.instructions.mentality}</td>
                  <td className="num">
                    <div className="inline-bar"><Bar value={tactic.fitScore} /><span>{tactic.fitScore}</span></div>
                  </td>
                  <td>
                    <Badge tone={tactic.warnings.length > 0 ? 'warn' : 'accent'}>
                      {tactic.warnings.length > 0 ? `${tactic.warnings.length} Hinweis(e)` : 'sauber'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
