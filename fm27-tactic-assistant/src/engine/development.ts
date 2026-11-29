import type { AttrKey, Club, Player, TrainingFocus } from '../types';
import { attr, average, derivedAbility, round } from './profile';

export interface DevelopmentReport {
  playerId: string;
  name: string;
  age: number;
  pos: Player['pos'];
  ability: number;
  potential: number;
  gap: number;
  focus: TrainingFocus;
  focusLabel: string;
  focusReason: string;
  decision: 'keep' | 'loan' | 'sell' | 'observe';
  decisionLabel: string;
  reason: string;
  overload: boolean;
}

const FOCUS_LABELS: Record<TrainingFocus, string> = {
  balanced: 'Ausgeglichen',
  attack: 'Offensive',
  technical: 'Technik',
  physical: 'Athletik',
  defensive: 'Defensive',
  mental: 'Mentalität',
  goalkeeping: 'Torwartspiel',
  recovery: 'Regeneration',
};

const GROUPS: { focus: TrainingFocus; keys: AttrKey[] }[] = [
  { focus: 'attack', keys: ['fin', 'otb', 'lon'] },
  { focus: 'technical', keys: ['tec', 'pas', 'dri', 'cro'] },
  { focus: 'physical', keys: ['sta', 'str', 'pac', 'acc'] },
  { focus: 'defensive', keys: ['tac', 'mar', 'pos'] },
  { focus: 'mental', keys: ['dec', 'cmp', 'cnt', 'vis'] },
];

function focusFor(player: Player): { focus: TrainingFocus; value: number } {
  if (player.pos === 'GK') return { focus: 'goalkeeping', value: average(['ref', 'han', 'aer', 'cmd'].map((key) => attr(player, key as AttrKey))) };
  let weakest = GROUPS[0];
  let weakestValue = Number.POSITIVE_INFINITY;
  for (const group of GROUPS) {
    const value = average(group.keys.map((key) => attr(player, key)));
    if (value < weakestValue) {
      weakest = group;
      weakestValue = value;
    }
  }
  return { focus: weakest.focus, value: weakestValue };
}

export function developmentReport(club: Club): DevelopmentReport[] {
  const squadAbility = average(club.players.map(derivedAbility));
  return [...club.players]
    .map((player) => {
      const ability = derivedAbility(player);
      const potential = player.potential ?? Math.min(20, Math.round(ability + Math.max(0, 24 - player.age) * 0.55));
      const gap = round(potential - ability, 1);
      const { focus, value } = focusFor(player);
      const condition = player.condition ?? 100;

      let decision: DevelopmentReport['decision'] = 'keep';
      let reason = 'Im Kader halten und Einsatzzeit geben.';
      if (player.age <= 21 && ability < squadAbility - 1 && gap >= 3) {
        decision = 'loan';
        reason = `Talent mit ${gap} Punkten Entwicklungspotenzial, braucht Spielpraxis woanders.`;
      } else if (player.age >= 31 && ability < squadAbility - 1.5) {
        decision = 'sell';
        reason = 'Älterer Spieler unter Kaderschnitt: Verkauf schafft Budget und Kaderplatz.';
      } else if (gap >= 2 && player.age <= 24) {
        decision = 'keep';
        reason = `${gap} Punkte Luft nach oben – fest einplanen und gezielt trainieren.`;
      } else if (ability < squadAbility - 3) {
        decision = 'observe';
        reason = 'Deutlich unter Kaderschnitt: Entwicklung beobachten oder abgeben.';
      }

      return {
        playerId: player.id,
        name: player.name,
        age: player.age,
        pos: player.pos,
        ability,
        potential,
        gap,
        focus,
        focusLabel: FOCUS_LABELS[focus],
        focusReason: `Schwächste Gruppe: ${FOCUS_LABELS[focus]} (Ø ${round(value, 1)}).`,
        decision,
        decisionLabel:
          decision === 'loan' ? 'Leihe' : decision === 'sell' ? 'Verkauf' : decision === 'observe' ? 'Beobachten' : 'Halten',
        reason,
        overload: condition < 60 || player.status === 'injured',
      };
    })
    .sort((a, b) => b.gap - a.gap);
}

export function trainingPlanSummary(club: Club): { focus: TrainingFocus; label: string; players: string[] }[] {
  const report = developmentReport(club);
  const groups = new Map<TrainingFocus, string[]>();
  for (const entry of report) {
    if (entry.overload) continue;
    groups.set(entry.focus, [...(groups.get(entry.focus) ?? []), entry.name]);
  }
  return [...groups.entries()]
    .map(([focus, players]) => ({ focus, label: FOCUS_LABELS[focus], players }))
    .sort((a, b) => b.players.length - a.players.length);
}
