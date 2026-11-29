import type { Settings } from '../types';
import { Badge, Card, Toggle } from '../components/ui';

export function SettingsView({
  settings,
  onUpdate,
  onReset,
  clubCount,
  tacticCount,
}: {
  settings: Settings;
  onUpdate: (patch: Partial<Settings>) => void;
  onReset: () => void;
  clubCount: number;
  tacticCount: number;
}) {
  return (
    <div className="view">
      <header className="view-head">
        <div>
          <h1>Einstellungen</h1>
          <p className="muted">Automatisierung, Sicherheitsnetz und lokale Daten.</p>
        </div>
      </header>

      <div className="grid-2">
        <Card title="Automatisierung" subtitle="Vollautomatischer Lauf über alle Vereine">
          <Toggle
            label="Vollautomatisch"
            description="Sammellauf berechnet alle Vereine in einem Durchgang, ohne Zwischenschritte."
            checked={settings.fullAuto}
            onChange={(value) => onUpdate({ fullAuto: value })}
          />
          <Toggle
            label="Sicherheitsbestätigung"
            description="Wichtige Aktionen (Sammellauf, Export, Überschreiben) müssen bestätigt werden."
            checked={settings.confirmImportant}
            onChange={(value) => onUpdate({ confirmImportant: value })}
          />
          <Toggle
            label="Nach dem Lauf automatisch exportieren"
            description="Speichert das komplette Paket direkt als JSON-Datei."
            checked={settings.autoExport}
            onChange={(value) => onUpdate({ autoExport: value })}
          />
          <p className="muted small">
            Löschen von Vereinen und das Zurücksetzen der Daten fragen immer nach – unabhängig von dieser Einstellung.
          </p>
        </Card>

        <Card title="KI & Daten" subtitle="Keine Kosten, keine Übertragung">
          <div className="kv">
            <span>Analyse</span><strong>Lokale Regel-Engine</strong>
          </div>
          <div className="kv">
            <span>Externe API</span><strong>Keine</strong>
          </div>
          <div className="kv">
            <span>Speicherung</span><strong>localStorage im Browser</strong>
          </div>
          <div className="kv">
            <span>Vereine / Taktiken</span><strong>{clubCount} / {tacticCount}</strong>
          </div>
          <div className="spacer" />
          <div className="row-between">
            <Badge tone="accent">Offline nutzbar</Badge>
            <button className="btn danger small" onClick={onReset}>Daten zurücksetzen</button>
          </div>
        </Card>
      </div>

      <Card title="Über den Assistant">
        <p className="muted small">
          FM27 Tactic Assistant erzeugt Taktiken aus Kaderdaten: Formationswahl über Passungsoptimierung,
          Rollen über Attributgewichtung, Instruktionen über Kaderkennzahlen. Alle Vereine und Ligen sind möglich,
          weil es keine fest eingebaute Liga- oder Vereinsliste gibt – die Engine arbeitet mit den Kadern, die du
          importierst. Demo-Vereine sind als solche markiert und dienen nur zum Ausprobieren.
        </p>
      </Card>
    </div>
  );
}
