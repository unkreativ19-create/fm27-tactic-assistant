import type { Club, MatchResult } from '../types';
import { round } from './profile';

export interface FormEntry {
  resultId: string;
  opponent: string;
  outcome: 'S' | 'U' | 'N';
  score: string;
}

export interface SeasonSummary {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  ppg: number;
  projectedPoints: number;
  form: FormEntry[];
  xgDiff: number | null;
  objective: string;
  objectiveTarget: number;
  objectiveStatus: 'on track' | 'gefährdet' | 'verfehlt';
}

const OBJECTIVE_TARGETS: { keyword: string; target: number }[] = [
  { keyword: 'meister', target: 78 },
  { keyword: 'aufstieg', target: 64 },
  { keyword: 'international', target: 62 },
  { keyword: 'klassenerhalt', target: 38 },
  { keyword: 'aufsteiger', target: 40 },
];

export function summariseSeason(club: Club, results: MatchResult[], leagueGames = 34): SeasonSummary {
  const own = results.filter((result) => result.clubId === club.id);
  const wins = own.filter((result) => result.goalsFor > result.goalsAgainst).length;
  const draws = own.filter((result) => result.goalsFor === result.goalsAgainst).length;
  const losses = own.length - wins - draws;
  const goalsFor = own.reduce((sum, result) => sum + result.goalsFor, 0);
  const goalsAgainst = own.reduce((sum, result) => sum + result.goalsAgainst, 0);
  const points = wins * 3 + draws;
  const ppg = own.length > 0 ? points / own.length : 0;

  const form: FormEntry[] = [...own]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-5)
    .map((result) => ({
      resultId: result.id,
      opponent: result.opponent,
      outcome: result.goalsFor > result.goalsAgainst ? 'S' : result.goalsFor === result.goalsAgainst ? 'U' : 'N',
      score: `${result.goalsFor}:${result.goalsAgainst}`,
    }));

  const xgEntries = own.filter((result) => typeof result.xgFor === 'number' && typeof result.xgAgainst === 'number');
  const xgDiff = xgEntries.length > 0
    ? round(xgEntries.reduce((sum, result) => sum + (result.xgFor ?? 0) - (result.xgAgainst ?? 0), 0) / xgEntries.length, 2)
    : null;

  const objective = club.objective ?? 'Mittelfeld';
  const target = OBJECTIVE_TARGETS.find((entry) => objective.toLowerCase().includes(entry.keyword))?.target ?? 50;
  const projectedPoints = Math.round(ppg * leagueGames);
  const objectiveStatus: SeasonSummary['objectiveStatus'] =
    own.length === 0 ? 'gefährdet'
      : projectedPoints >= target ? 'on track'
        : projectedPoints >= target - 8 ? 'gefährdet' : 'verfehlt';

  return {
    played: own.length,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    points,
    ppg: round(ppg, 2),
    projectedPoints,
    form,
    xgDiff,
    objective,
    objectiveTarget: target,
    objectiveStatus,
  };
}

export function leagueGamesFor(club: Club): number {
  const league = club.league.toLowerCase();
  if (league.includes('bundesliga') && !league.includes('2.')) return 34;
  if (league.includes('2. bundesliga')) return 34;
  if (league.includes('premier')) return 38;
  if (league.includes('laliga') || league.includes('la liga')) return 38;
  if (league.includes('serie a')) return 38;
  if (league.includes('ligue 1')) return 34;
  return 34;
}
