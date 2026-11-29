export type AttrKey =
  | 'pac' | 'acc' | 'sta' | 'str' | 'agi' | 'jum' | 'wor'
  | 'tec' | 'pas' | 'dri' | 'fin' | 'lon' | 'cro' | 'hea'
  | 'mar' | 'tac' | 'pos' | 'ant' | 'otb' | 'vis' | 'dec'
  | 'cmp' | 'cnt' | 'tea' | 'fla' | 'agg'
  | 'ref' | 'han' | 'kic' | 'cmd' | 'aer' | 'com';

export type Pos =
  | 'GK' | 'DC' | 'DL' | 'DR' | 'WBL' | 'WBR'
  | 'DM' | 'MC' | 'ML' | 'MR' | 'AMC' | 'AML' | 'AMR' | 'ST';

export type Duty = 'Defend' | 'Support' | 'Attack';

export type Mentality = 'Defensive' | 'Cautious' | 'Balanced' | 'Positive' | 'Attacking';

export type TrainingFocus =
  | 'balanced' | 'attack' | 'technical' | 'physical'
  | 'defensive' | 'mental' | 'goalkeeping' | 'recovery';

export type InjuryStatus = 'fit' | 'injured' | 'suspended';

export interface Player {
  id: string;
  name: string;
  age: number;
  pos: Pos;
  alt: Pos[];
  nation?: string;
  ability: number;
  attrs: Partial<Record<AttrKey, number>>;
  /** 0–100, 100 = voll fit. Wird bei der Aufstellung gewichtet. */
  condition?: number;
  /** 1–20, Entwicklungspotenzial. */
  potential?: number;
  morale?: number;
  form?: number;
  status?: InjuryStatus;
  contractUntil?: number;
  /** Marktwert in Mio. €. */
  value?: number;
  /** Jahresgehalt in Mio. €. */
  wage?: number;
  trainingFocus?: TrainingFocus;
}

export interface Club {
  id: string;
  name: string;
  league: string;
  country: string;
  reputation: number;
  players: Player[];
  source: 'sample' | 'import';
  budget?: number;
  wageBudget?: number;
  leaguePosition?: number;
  objective?: string;
}

export interface Role {
  id: string;
  name: string;
  short: string;
  positions: Pos[];
  duty: Duty;
  weights: Partial<Record<AttrKey, number>>;
  note: string;
}

export interface FormationSlot {
  id: string;
  pos: Pos;
  x: number;
  y: number;
  label: string;
}

export interface Formation {
  id: string;
  name: string;
  slots: FormationSlot[];
  roles: string[];
  style: string;
}

export interface AssignedSlot {
  slotId: string;
  pos: Pos;
  x: number;
  y: number;
  roleId: string;
  roleName: string;
  roleShort: string;
  duty: Duty;
  playerId: string;
  playerName: string;
  score: number;
  natural: boolean;
}

export interface BenchEntry {
  playerId: string;
  playerName: string;
  pos: Pos;
  ability: number;
  reason: string;
}

export interface TeamInstructions {
  mentality: Mentality;
  inPossession: {
    width: string;
    passingDirectness: string;
    tempo: string;
    toggles: string[];
  };
  inTransition: {
    toggles: string[];
  };
  outOfPossession: {
    defensiveLine: string;
    lineOfEngagement: string;
    triggerPress: string;
    toggles: string[];
  };
  setPieces: {
    corners: string;
    freeKicks: string;
    penalties: string;
    longThrows: string;
  };
  playerInstructions: { playerName: string; instruction: string }[];
}

export interface SquadMetrics {
  ability: number;
  pace: number;
  physical: number;
  technical: number;
  creative: number;
  defensive: number;
  aerial: number;
  workrate: number;
  experience: number;
  depth: number;
  gkQuality: number;
}

export interface Tactic {
  id: string;
  clubId: string;
  clubName: string;
  league: string;
  formationId: string;
  formationName: string;
  xi: AssignedSlot[];
  bench: BenchEntry[];
  instructions: TeamInstructions;
  metrics: SquadMetrics;
  fitScore: number;
  potential: number;
  rationale: string[];
  warnings: string[];
  createdAt: string;
}

export interface ImportIssue {
  line: number;
  message: string;
}

export interface ImportResult {
  clubs: Club[];
  issues: ImportIssue[];
  players: number;
}

export interface Settings {
  fullAuto: boolean;
  confirmImportant: boolean;
  autoExport: boolean;
  language: 'de';
  automation: Record<AutomationActionId, AutomationMode>;
}

export type OpponentStyle = 'possession' | 'high-press' | 'low-block' | 'direct' | 'counter' | 'balanced';

export interface Fixture {
  id: string;
  clubId: string;
  opponent: string;
  style: OpponentStyle;
  /** Gegnerstärke 1–20 (wie ein Attributwert). */
  strength: number;
  venue: 'home' | 'away';
  date: string;
  opponentFormation?: string;
  keyPlayer?: string;
  weakness?: string;
}

export interface MatchPlan {
  id: string;
  fixtureId: string;
  tactic: Tactic;
  notes: string[];
  /** Heuristische Einschätzung 0–100, keine Sieggarantie. */
  edge: number;
  createdAt: string;
}

export type VariantId = 'offensive' | 'controlled' | 'counter' | 'defensive' | 'underdog' | 'allin' | 'custom';

export interface SavedTactic {
  id: string;
  clubId: string;
  clubName: string;
  name: string;
  variant: VariantId;
  tactic: Tactic;
  createdAt: string;
}

export interface MatchResult {
  id: string;
  clubId: string;
  date: string;
  opponent: string;
  venue: 'home' | 'away';
  goalsFor: number;
  goalsAgainst: number;
  possession?: number;
  xgFor?: number;
  xgAgainst?: number;
}

export interface ScoutTarget {
  id: string;
  name: string;
  pos: Pos;
  age: number;
  ability: number;
  potential: number;
  value: number;
  wage: number;
  contractUntil: number;
  club: string;
  notes?: string;
}

export type AutomationActionId =
  | 'lineup' | 'bench' | 'tactic' | 'roles'
  | 'subs' | 'marking' | 'training' | 'transfers';

export type AutomationMode = 'auto' | 'confirm' | 'off';

export interface AuditEntry {
  id: string;
  at: string;
  action: string;
  detail: string;
}

export interface AppState {
  clubs: Club[];
  tactics: Tactic[];
  fixtures: Fixture[];
  plans: MatchPlan[];
  library: SavedTactic[];
  results: MatchResult[];
  targets: ScoutTarget[];
  log: AuditEntry[];
  settings: Settings;
}
