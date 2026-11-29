import type { AssignedSlot, Player, SquadMetrics, TeamInstructions } from '../types';
import { attr, round } from './profile';

interface InstructionInput {
  metrics: SquadMetrics;
  xi: AssignedSlot[];
  players: Player[];
  strength: number;
}

function pct(values: number[], threshold: number): number {
  if (values.length === 0) return 0;
  return values.filter((value) => value >= threshold).length / values.length;
}

export function buildInstructions({ metrics, xi, players, strength }: InstructionInput): TeamInstructions {
  const byId = new Map(players.map((player) => [player.id, player]));
  const xiPlayers = xi.map((slot) => byId.get(slot.playerId)).filter((player): player is Player => Boolean(player));
  const defenders = xi.filter((slot) => ['DC', 'DL', 'DR', 'WBL', 'WBR'].includes(slot.pos));
  const defenderPlayers = defenders
    .map((slot) => byId.get(slot.playerId))
    .filter((player): player is Player => Boolean(player));
  const widePlayers = xiPlayers.filter((player) => ['AML', 'AMR', 'ML', 'MR', 'WBL', 'WBR'].includes(player.pos));

  const backlinePace = defenderPlayers.length > 0
    ? round(defenderPlayers.reduce((sum, player) => sum + (attr(player, 'pac') + attr(player, 'acc')) / 2, 0) / defenderPlayers.length, 1)
    : 10;
  const pressingIndex = round((metrics.workrate + metrics.pace) / 2, 1);
  const attackDuties = xi.filter((slot) => slot.duty === 'Attack').length;

  const mentality: TeamInstructions['mentality'] =
    strength < 0.3 ? 'Cautious'
      : strength < 0.5 ? 'Balanced'
        : strength < 0.72 ? 'Positive'
          : 'Attacking';

  const width = metrics.creative >= 14 && pct(xiPlayers.map((player) => attr(player, 'cro')), 13) >= 0.3
    ? 'Fairly Wide'
    : metrics.technical >= 15 ? 'Fairly Narrow' : 'Balanced';

  const passingDirectness = metrics.aerial >= 14.5 && metrics.technical < 13.5
    ? 'More Direct'
    : metrics.technical >= 15.5 && metrics.creative >= 14
      ? 'Shorter'
      : 'Standard';

  const tempo = metrics.technical >= 14.5 && metrics.pace >= 14
    ? 'Higher'
    : metrics.pace <= 11.5 && metrics.technical <= 12
      ? 'Lower'
      : 'Standard';

  const inPossession: string[] = [];
  const gkPassing = xiPlayers
    .filter((player) => ['GK', 'DC', 'DL', 'DR'].includes(player.pos))
    .reduce((sum, player) => sum + attr(player, 'pas'), 0) / Math.max(1, xiPlayers.filter((player) => ['GK', 'DC', 'DL', 'DR'].includes(player.pos)).length);
  if (gkPassing >= 13.5 && passingDirectness !== 'More Direct') inPossession.push('Play Out of Defence');
  if (metrics.technical >= 14.5 && metrics.creative >= 13.5) inPossession.push('Work Ball Into Box');
  if (widePlayers.some((player) => attr(player, 'cro') >= 15) && mean(widePlayers.map((player) => attr(player, 'cro'))) >= 12.5) {
    inPossession.push('Overlap Left', 'Overlap Right');
  }
  if (xiPlayers.some((player) => ['ST'].includes(player.pos) && attr(player, 'hea') >= 15 && attr(player, 'str') >= 15)) {
    inPossession.push('Hit Early Crosses');
  }
  if (metrics.creative >= 15 && attackDuties >= 4) inPossession.push('Pass Into Space');

  const inTransition: string[] = [];
  if (metrics.pace >= 13 && attackDuties >= 3) inTransition.push('Counter');
  if (pressingIndex >= 14 && metrics.workrate >= 14) inTransition.push('Counter-Press');
  else inTransition.push('Regroup');
  if (metrics.gkQuality >= 13 && metrics.technical >= 13) inTransition.push('Distribute Quickly');

  const outOfPossession: string[] = [];
  const blocks = ['Low Block', 'Mid Block', 'High Press'];
  let line = backlinePace >= 14.5 ? 'Higher'
    : backlinePace >= 12.5 ? 'Standard'
      : 'Lower';
  let engagement = pressingIndex >= 14.5 ? 'High Press'
    : pressingIndex >= 12.5 ? 'Mid Block'
      : 'Low Block';

  // Mentality and block must not contradict each other.
  const floor = mentality === 'Attacking' ? 2 : mentality === 'Positive' ? 1 : 0;
  engagement = blocks[Math.max(floor, blocks.indexOf(engagement))];
  if (mentality === 'Attacking' && line === 'Lower') line = 'Standard';
  const triggerPress = pressingIndex >= 15 ? 'Much More Often'
    : pressingIndex >= 13.5 ? 'More Often'
      : 'Standard';

  if (engagement === 'High Press' && metrics.workrate >= 14) outOfPossession.push('Prevent Short GK Distribution');
  if (line !== 'Lower' && backlinePace >= 13.5) outOfPossession.push('Offside Trap');
  if (metrics.defensive >= 14.5) outOfPossession.push('Trap Outside');
  if (metrics.aerial >= 15 && engagement === 'Low Block') outOfPossession.push('Drop Off');

  const setPieces = {
    corners: bestBy(xiPlayers, (player) => attr(player, 'cro') * 1.6 + attr(player, 'tec') + attr(player, 'pas') * 0.4),
    freeKicks: bestBy(xiPlayers, (player) => attr(player, 'lon') * 1.4 + attr(player, 'tec') + attr(player, 'fin') * 0.6),
    penalties: bestBy(xiPlayers, (player) => attr(player, 'cmp') * 1.8 + attr(player, 'fin') * 1.6),
    longThrows: bestBy(xiPlayers, (player) => attr(player, 'str') * 1.4 + attr(player, 'sta') + attr(player, 'cro') * 0.5),
  };

  const playerInstructions: { playerName: string; instruction: string }[] = [];
  for (const player of xiPlayers) {
    if (player.pos === 'GK') continue;
    if (attr(player, 'cro') >= 15 && ['AML', 'AMR', 'ML', 'MR', 'WBL', 'WBR'].includes(player.pos)) {
      playerInstructions.push({ playerName: player.name, instruction: 'Cross More Often' });
    } else if (attr(player, 'dri') >= 15 && ['AML', 'AMR', 'AMC'].includes(player.pos)) {
      playerInstructions.push({ playerName: player.name, instruction: 'Dribble More' });
    } else if (attr(player, 'lon') >= 15 && ['MC', 'AMC', 'ST'].includes(player.pos)) {
      playerInstructions.push({ playerName: player.name, instruction: 'Shoot More Often' });
    } else if (attr(player, 'wor') >= 16 && ['ST', 'AMC'].includes(player.pos)) {
      playerInstructions.push({ playerName: player.name, instruction: 'Close Down Much More' });
    }
    if (playerInstructions.length >= 4) break;
  }

  return {
    mentality,
    inPossession: { width, passingDirectness, tempo, toggles: dedupe(inPossession) },
    inTransition: { toggles: dedupe(inTransition) },
    outOfPossession: { defensiveLine: line, lineOfEngagement: engagement, triggerPress, toggles: dedupe(outOfPossession) },
    setPieces,
    playerInstructions,
  };
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function bestBy(players: Player[], score: (player: Player) => number): string {
  if (players.length === 0) return '–';
  return [...players].sort((a, b) => score(b) - score(a))[0].name;
}

function dedupe(values: string[]): string[] {
  return Array.from(new Set(values));
}
