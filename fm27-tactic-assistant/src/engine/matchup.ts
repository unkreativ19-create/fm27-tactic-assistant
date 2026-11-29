import type {
  Club,
  Fixture,
  MatchPlan,
  Mentality,
  OpponentStyle,
  Tactic,
  TeamInstructions,
} from '../types';
import { FORMATIONS } from './formations';
import { generateTactic } from './generate';
import { round } from './profile';

export const OPPONENT_STYLES: { id: OpponentStyle; label: string; hint: string }[] = [
  { id: 'balanced', label: 'Ausgeglichen', hint: 'Kein klares Muster – eigene Stärken zählen.' },
  { id: 'possession', label: 'Ballbesitz', hint: 'Viel Ball, kurze Pässe, hohe Geduld.' },
  { id: 'high-press', label: 'Hohes Pressing', hint: 'Aggressiv, früh, hohe Linie.' },
  { id: 'low-block', label: 'Tiefer Block', hint: 'Mauert, lauert auf Konter.' },
  { id: 'direct', label: 'Direkt / lang', hint: 'Lange Bälle, zweite Bälle, Kopfballspiel.' },
  { id: 'counter', label: 'Konterstark', hint: 'Schnelle Umschaltmomente, Tempo in der Spitze.' },
];

const MENTALITY: Mentality[] = ['Defensive', 'Cautious', 'Balanced', 'Positive', 'Attacking'];
const WIDTH = ['Fairly Narrow', 'Balanced', 'Fairly Wide'] as const;
const PASSING = ['Shorter', 'Standard', 'More Direct'] as const;
const TEMPO = ['Lower', 'Standard', 'Higher'] as const;
const LINE = ['Lower', 'Standard', 'Higher'] as const;
const BLOCKS = ['Low Block', 'Mid Block', 'High Press'] as const;
const TRIGGER = ['Less Often', 'Standard', 'More Often', 'Much More Often'] as const;

/** Formation tendencies against each opponent shape. */
const FORMATION_MATCHUP: Record<string, Partial<Record<OpponentStyle, number>>> = {
  '4231': { 'low-block': 4, possession: 1, direct: 2, 'high-press': -2, counter: -1 },
  '433': { possession: 1, direct: 2, counter: 0, 'low-block': 2, 'high-press': 0 },
  '442': { 'high-press': 3, possession: 3, counter: 2, 'low-block': -1 },
  '352': { 'high-press': 2, possession: 0, counter: 1, 'low-block': 0, direct: 1 },
  '4141': { 'high-press': 4, counter: 4, possession: 2, 'low-block': -1, direct: 0 },
  '343': { 'low-block': 3, possession: 1, 'high-press': -2, counter: -3 },
  '532': { counter: 3, possession: 3, 'high-press': 3, 'low-block': -3 },
  '442d': { 'low-block': 3, direct: 0, possession: -1, 'high-press': -1 },
};

function step<T extends string>(ladder: readonly T[], value: string, delta: number): T {
  const index = ladder.indexOf(value as T);
  const base = index < 0 ? Math.floor(ladder.length / 2) : index;
  return ladder[Math.max(0, Math.min(ladder.length - 1, base + delta))];
}

function add(toggles: string[], ...items: string[]): string[] {
  return Array.from(new Set([...toggles, ...items]));
}

function remove(toggles: string[], ...items: string[]): string[] {
  return toggles.filter((toggle) => !items.includes(toggle));
}

function adjust(
  base: TeamInstructions,
  fixture: Fixture,
  abilityDelta: number,
): { instructions: TeamInstructions; notes: string[] } {
  const next: TeamInstructions = {
    ...base,
    inPossession: { ...base.inPossession, toggles: [...base.inPossession.toggles] },
    inTransition: { ...base.inTransition, toggles: [...base.inTransition.toggles] },
    outOfPossession: { ...base.outOfPossession, toggles: [...base.outOfPossession.toggles] },
    setPieces: { ...base.setPieces },
    playerInstructions: base.playerInstructions.map((entry) => ({ ...entry })),
  };
  const notes: string[] = [];

  switch (fixture.style) {
    case 'high-press':
      next.inPossession.passingDirectness = step(PASSING, next.inPossession.passingDirectness, 1);
      next.inPossession.toggles = remove(next.inPossession.toggles, 'Play Out of Defence');
      next.inPossession.toggles = add(next.inPossession.toggles, 'Pass Into Space');
      next.outOfPossession.triggerPress = step(TRIGGER, next.outOfPossession.triggerPress, 1);
      notes.push('Gegen hohes Pressing: direkterer Aufbau, kein kurzes Herausspielen, zweite Bälle sichern.');
      break;
    case 'low-block':
      next.inPossession.width = step(WIDTH, next.inPossession.width, 1);
      next.inPossession.toggles = add(next.inPossession.toggles, 'Work Ball Into Box', 'Overlap Left', 'Overlap Right');
      next.inPossession.tempo = step(TEMPO, next.inPossession.tempo, -1);
      next.mentality = step(MENTALITY, next.mentality, 1);
      notes.push('Gegen tiefen Block: breiter, mehr Geduld, Flügelüberlappung und Bälle in den Strafraum erzwingen.');
      break;
    case 'counter':
      next.outOfPossession.defensiveLine = step(LINE, next.outOfPossession.defensiveLine, -1);
      next.outOfPossession.toggles = remove(next.outOfPossession.toggles, 'Offside Trap');
      next.outOfPossession.toggles = add(next.outOfPossession.toggles, 'Drop Off');
      next.inTransition.toggles = remove(next.inTransition.toggles, 'Counter-Press');
      next.inTransition.toggles = add(next.inTransition.toggles, 'Regroup');
      notes.push('Gegen konterstarke Gegner: Linie tiefer, Absicherung statt Gegenpressing, kein Offside-Trap.');
      break;
    case 'possession':
      next.outOfPossession.triggerPress = step(TRIGGER, next.outOfPossession.triggerPress, 1);
      next.outOfPossession.lineOfEngagement = step(BLOCKS, next.outOfPossession.lineOfEngagement, 1);
      next.inTransition.toggles = add(next.inTransition.toggles, 'Counter-Press');
      notes.push('Gegen Ballbesitz: früher stören, Passwege zustellen, Ballgewinne sofort ausspielen.');
      break;
    case 'direct':
      next.outOfPossession.defensiveLine = step(LINE, next.outOfPossession.defensiveLine, 1);
      next.outOfPossession.toggles = add(next.outOfPossession.toggles, 'Prevent Short GK Distribution', 'Trap Outside');
      next.inPossession.toggles = add(next.inPossession.toggles, 'Work Ball Into Box');
      notes.push('Gegen direktes Spiel: höher stehen, zweite Bälle früh gewinnen, keine langen Bälle zulassen.');
      break;
    default:
      notes.push('Ausgeglichener Gegner: eigenes System bleibt unverändert.');
  }

  const venueDelta = fixture.venue === 'home' ? 1 : -1;
  let mentalityDelta = venueDelta;
  if (abilityDelta >= 4) mentalityDelta += 1;
  if (abilityDelta <= -4) mentalityDelta -= 1;
  next.mentality = step(MENTALITY, next.mentality, mentalityDelta);
  notes.push(
    fixture.venue === 'home'
      ? 'Heimspiel: einen Mentality-Schritt offensiver als Basis.'
      : 'Auswärtsspiel: einen Mentality-Schritt vorsichtiger als Basis.',
  );

  if (abilityDelta <= -5) {
    next.outOfPossession.defensiveLine = step(LINE, next.outOfPossession.defensiveLine, -1);
    notes.push('Deutlich stärkerer Gegner: Linie tiefer, kompakt verteidigen, Umschaltmomente nutzen.');
  }
  if (abilityDelta >= 5) {
    next.outOfPossession.lineOfEngagement = step(BLOCKS, next.outOfPossession.lineOfEngagement, 1);
    notes.push('Deutlich schwächerer Gegner: höher anlaufen und früh unter Druck setzen.');
  }

  return { instructions: next, notes };
}

function opponentShapeNotes(formationId?: string): string[] {
  if (!formationId) return [];
  const formation = FORMATIONS.find((entry) => entry.id === formationId || entry.name === formationId);
  if (!formation) return [];
  const notes: string[] = [];
  const strikers = formation.slots.filter((slot) => slot.pos === 'ST').length;
  const wide = formation.slots.filter((slot) => ['AML', 'AMR', 'ML', 'MR', 'WBL', 'WBR'].includes(slot.pos)).length;
  const backThree = formation.slots.filter((slot) => slot.pos === 'DC').length === 3;
  if (strikers >= 2) notes.push(`Gegner spielt ${formation.name} mit zwei Stürmern: Doppelsechs oder Dreierkette als Absicherung.`);
  if (wide >= 4) notes.push('Viel Breite beim Gegner: Flügel doppeln, Innenverteidiger nicht ins Eins-gegen-eins ziehen lassen.');
  if (backThree) notes.push('Gegnerische Dreierkette: Außenbahnen hoch besetzen und die Halbräume attackieren.');
  return notes;
}

export function buildMatchPlan(
  club: Club,
  fixture: Fixture,
  options: { strength: number; condition?: Map<string, number> },
): MatchPlan {
  const candidates = FORMATIONS.map((formation) => {
    const tactic = generateTactic(club, {
      formationId: formation.id,
      strength: options.strength,
      condition: options.condition,
    });
    const bonus = FORMATION_MATCHUP[formation.id]?.[fixture.style] ?? 0;
    return { tactic, score: tactic.fitScore + bonus * 2.5 };
  }).sort((a, b) => b.score - a.score);

  const chosen: Tactic = candidates[0].tactic;
  const abilityDelta = round(chosen.metrics.ability - fixture.strength, 1);
  const { instructions, notes } = adjust(chosen.instructions, fixture, abilityDelta);

  const shapeNotes = opponentShapeNotes(fixture.opponentFormation);
  const style = OPPONENT_STYLES.find((entry) => entry.id === fixture.style);
  const edge = Math.max(
    5,
    Math.min(
      95,
      Math.round(
        50 +
          abilityDelta * 4.5 +
          (fixture.venue === 'home' ? 6 : -3) +
          (chosen.fitScore - 75) * 0.4,
      ),
    ),
  );

  return {
    id: `${club.id}-${fixture.id}`,
    fixtureId: fixture.id,
    tactic: { ...chosen, instructions },
    notes: [
      `Gegnerprofil: ${style?.label ?? fixture.style} – ${style?.hint ?? ''}`,
      `Kaderstärke ${chosen.metrics.ability} gegen Gegnerstärke ${fixture.strength} (Differenz ${abilityDelta > 0 ? '+' : ''}${abilityDelta}).`,
      ...shapeNotes,
      ...(fixture.keyPlayer ? [`Schlüsselspieler ${fixture.keyPlayer}: Manndeckung durch den defensivstärksten Mittelfeldspieler zuweisen.`] : []),
      ...(fixture.weakness ? [`Gegnerische Schwäche: ${fixture.weakness} – gezielt bespielen.`] : []),
      ...notes,
    ],
    edge,
    createdAt: new Date().toISOString(),
  };
}

export function buildMatchPlans(
  club: Club,
  fixtures: Fixture[],
  options: { strength: number; condition?: Map<string, number> },
): MatchPlan[] {
  return fixtures
    .filter((fixture) => fixture.clubId === club.id)
    .map((fixture) => buildMatchPlan(club, fixture, options));
}
