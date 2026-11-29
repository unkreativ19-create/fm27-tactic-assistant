import type { AttrKey, Club, Fixture, MatchResult, OpponentStyle, Player, Pos } from '../types';

const SCHEMA = 'fm27-tactic-assistant/snapshot@1';

const POSITIONS: Pos[] = ['GK', 'DC', 'DL', 'DR', 'WBL', 'WBR', 'DM', 'MC', 'ML', 'MR', 'AMC', 'AML', 'AMR', 'ST'];
const STYLES: OpponentStyle[] = ['possession', 'high-press', 'low-block', 'direct', 'counter', 'balanced'];

export interface SnapshotImport {
  club: Club;
  fixtures: Fixture[];
  results: MatchResult[];
  playerCount: number;
  warnings: string[];
  source: string;
  reportSummary: string;
}

type Json = Record<string, unknown>;

const asRecord = (value: unknown): Json => (typeof value === 'object' && value !== null ? (value as Json) : {});
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asString = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);
const asNumber = (value: unknown, fallback = 0): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

function asPos(value: unknown, fallback: Pos = 'MC'): Pos {
  const text = asString(value).toUpperCase() as Pos;
  return POSITIONS.includes(text) ? text : fallback;
}

function asStyle(value: unknown): OpponentStyle {
  const text = asString(value) as OpponentStyle;
  return STYLES.includes(text) ? text : 'balanced';
}

function isoDate(value: unknown): string {
  const text = asString(value);
  const match = text.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : new Date().toISOString().slice(0, 10);
}

function parsePlayer(raw: Json, index: number): Player {
  const attrs: Partial<Record<AttrKey, number>> = {};
  const sourceAttrs = asRecord(raw.attrs);
  for (const [key, value] of Object.entries(sourceAttrs)) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      attrs[key as AttrKey] = Math.max(1, Math.min(20, Math.round(value)));
    }
  }
  return {
    id: `snap-${index}-${asString(raw.name, 'spieler').replace(/\s+/g, '-').toLowerCase()}`,
    name: asString(raw.name, `Spieler ${index + 1}`),
    age: Math.round(asNumber(raw.age, 25)),
    pos: asPos(raw.pos),
    alt: asArray(raw.alt).map((entry) => asPos(entry)),
    ability: Math.max(1, Math.min(20, Math.round(asNumber(raw.ability, 10)))),
    attrs,
    condition: Math.max(0, Math.min(100, Math.round(asNumber(raw.condition, 100)))),
    potential: Math.max(1, Math.min(20, Math.round(asNumber(raw.potential, 12)))),
    contractUntil: Math.round(asNumber(raw.contractUntil, new Date().getFullYear() + 2)),
    value: asNumber(raw.value, 0),
    wage: asNumber(raw.wage, 0),
    status: asString(raw.status) === 'suspended' ? 'suspended' : 'fit',
  };
}

export function parseSnapshot(text: string): SnapshotImport {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Datei ist kein gültiges JSON.');
  }
  const root = asRecord(raw);
  if (asString(root.schema) !== SCHEMA) {
    throw new Error('Unbekanntes Format. Erwartet: Snapshot aus bridge/fm27_bridge.py.');
  }

  const clubRaw = asRecord(root.club);
  const clubId = asString(clubRaw.id, `snap-${Date.now().toString(36)}`);
  const clubName = asString(clubRaw.name, 'Importierter Verein');

  const players = asArray(root.players).map((entry, index) => parsePlayer(asRecord(entry), index));
  if (players.length === 0) throw new Error('Snapshot enthält keine Spieler.');

  const club: Club = {
    id: clubId,
    name: clubName,
    league: asString(clubRaw.league, 'Unbekannte Liga'),
    country: asString(clubRaw.country, '–'),
    reputation: 55,
    players,
    source: 'import',
    budget: asNumber(clubRaw.budget, 0),
    wageBudget: asNumber(clubRaw.wageBudget, 0),
    objective: asString(clubRaw.objective, 'Saisonziel offen'),
  };

  const fixtures: Fixture[] = asArray(root.fixtures)
    .map<Fixture | null>((entry, index) => {
      const row = asRecord(entry);
      if (row.played === true) return null;
      const date = isoDate(row.date);
      return {
        id: `fx-${clubId}-${index}`,
        clubId,
        opponent: asString(row.opponent, 'Gegner'),
        style: asStyle(row.style),
        strength: Math.max(1, Math.min(20, Math.round(asNumber(row.strength, 14)))),
        venue: asString(row.venue) === 'away' ? 'away' : 'home',
        date,
        keyPlayer: asString(row.keyPlayer) || undefined,
      };
    })
    .filter((entry): entry is Fixture => entry !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  const results: MatchResult[] = asArray(root.results).map((entry, index) => {
    const row = asRecord(entry);
    return {
      id: `snap-res-${clubId}-${index}`,
      clubId,
      date: isoDate(row.date),
      opponent: asString(row.opponent, 'Gegner'),
      venue: asString(row.venue) === 'away' ? 'away' : 'home',
      goalsFor: Math.round(asNumber(row.goalsFor, 0)),
      goalsAgainst: Math.round(asNumber(row.goalsAgainst, 0)),
      xgFor: typeof row.xgFor === 'number' ? row.xgFor : undefined,
      xgAgainst: typeof row.xgAgainst === 'number' ? row.xgAgainst : undefined,
    };
  });

  const summary = asRecord(asRecord(root.report).summary);
  const reportSummary = Object.entries(summary)
    .filter(([, value]) => typeof value === 'number' && value > 0)
    .map(([key, value]) => `${value} ${key}`)
    .join(' · ');

  return {
    club,
    fixtures,
    results,
    playerCount: players.length,
    warnings: asArray(root.warnings).map((entry) => asString(entry)).filter(Boolean),
    source: asString(asRecord(root.source).tool, 'fm27_bridge'),
    reportSummary,
  };
}
