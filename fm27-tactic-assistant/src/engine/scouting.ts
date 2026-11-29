import type { Club, Player, Pos, ScoutTarget } from '../types';
import { average, derivedAbility, round } from './profile';

export interface SquadNeed {
  pos: Pos;
  label: string;
  count: number;
  required: number;
  severity: number;
  reason: string;
}

const REQUIREMENTS: { pos: Pos; label: string; required: number; accepts: Pos[] }[] = [
  { pos: 'GK', label: 'Torwart', required: 2, accepts: ['GK'] },
  { pos: 'DC', label: 'Innenverteidiger', required: 4, accepts: ['DC'] },
  { pos: 'DL', label: 'Linker Verteidiger', required: 2, accepts: ['DL', 'WBL'] },
  { pos: 'DR', label: 'Rechter Verteidiger', required: 2, accepts: ['DR', 'WBR'] },
  { pos: 'DM', label: 'Defensives Mittelfeld', required: 2, accepts: ['DM', 'MC'] },
  { pos: 'MC', label: 'Zentrales Mittelfeld', required: 5, accepts: ['MC', 'DM', 'AMC'] },
  { pos: 'AML', label: 'Flügel links', required: 2, accepts: ['AML', 'ML'] },
  { pos: 'AMR', label: 'Flügel rechts', required: 2, accepts: ['AMR', 'MR'] },
  { pos: 'ST', label: 'Sturm', required: 3, accepts: ['ST'] },
];

export function squadNeeds(club: Club): SquadNeed[] {
  const squadAbility = average(club.players.map(derivedAbility));
  return REQUIREMENTS.map((requirement) => {
    const group = club.players.filter((player) => requirement.accepts.includes(player.pos));
    const best = group.length > 0 ? Math.max(...group.map(derivedAbility)) : 0;
    const qualityGap = squadAbility > 0 && best < squadAbility - 1.5 ? 1 : 0;
    const quantityGap = Math.max(0, requirement.required - group.length);
    const severity = Math.min(3, quantityGap + qualityGap);
    const reason = quantityGap > 0
      ? `${group.length} von ${requirement.required} Plätzen besetzt`
      : qualityGap
        ? `Qualität (${round(best, 1)}) unter Kaderschnitt (${round(squadAbility, 1)})`
        : 'ausreichend besetzt';
    return {
      pos: requirement.pos,
      label: requirement.label,
      count: group.length,
      required: requirement.required,
      severity,
      reason,
    };
  }).sort((a, b) => b.severity - a.severity);
}

export interface TargetScore {
  target: ScoutTarget;
  fit: number;
  valueScore: number;
  verdict: 'Top-Ziel' | 'Solide' | 'Teuer' | 'Risiko';
  reason: string;
  contractAlert: boolean;
}

export function scoreTargets(targets: ScoutTarget[], club: Club, needs: SquadNeed[]): TargetScore[] {
  const squadAbility = average(club.players.map(derivedAbility));
  const needMap = new Map(needs.map((need) => [need.pos, need]));
  const currentYear = new Date().getFullYear();

  return targets
    .map((target) => {
      const fit = round(target.ability + (target.potential - target.ability) * 0.35, 1);
      const valueScore = target.value > 0
        ? round((fit * 10) / Math.max(0.5, target.value), 1)
        : 0;
      const need = needMap.get(target.pos)
        ?? needs.find((entry) => Math.abs(entry.severity) > 0 && entry.label.toLowerCase().includes(target.pos.toLowerCase()));
      const solvesNeed = (need?.severity ?? 0) > 0;
      const aboveSquad = fit >= squadAbility;
      const contractAlert = target.contractUntil <= currentYear + 1;

      let verdict: TargetScore['verdict'] = 'Solide';
      if (fit >= squadAbility + 2 && valueScore >= 8) verdict = 'Top-Ziel';
      else if (valueScore < 4) verdict = 'Teuer';
      else if (target.potential - target.ability >= 4 && target.age <= 21) verdict = 'Risiko';

      const reasons: string[] = [];
      if (solvesNeed) reasons.push(`schließt Lücke: ${need?.label}`);
      if (aboveSquad) reasons.push('über Kaderschnitt');
      else reasons.push('unter Kaderschnitt');
      if (contractAlert) reasons.push('Vertrag läuft aus');
      reasons.push(`Preis-Leistung ${valueScore}`);

      return {
        target,
        fit,
        valueScore,
        verdict,
        reason: reasons.join(' · '),
        contractAlert,
      };
    })
    .sort((a, b) => b.fit + b.valueScore - (a.fit + a.valueScore));
}

export function expiringContracts(club: Club): Player[] {
  const currentYear = new Date().getFullYear();
  return club.players
    .filter((player) => (player.contractUntil ?? currentYear + 3) <= currentYear + 1)
    .sort((a, b) => (a.contractUntil ?? 0) - (b.contractUntil ?? 0));
}

export function wageBill(club: Club): number {
  return round(club.players.reduce((sum, player) => sum + (player.wage ?? 0), 0), 2);
}

export function squadValue(club: Club): number {
  return round(club.players.reduce((sum, player) => sum + (player.value ?? 0), 0), 1);
}
