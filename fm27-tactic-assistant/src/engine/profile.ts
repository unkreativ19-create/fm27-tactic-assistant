import type { AttrKey, Player, Pos, SquadMetrics } from '../types';

export const ATTRIBUTE_LABELS: Record<AttrKey, string> = {
  pac: 'Tempo', acc: 'Antritt', sta: 'Ausdauer', str: 'Kraft', agi: 'Beweglichkeit', jum: 'Sprungkraft',
  wor: 'Arbeitseifer', tec: 'Technik', pas: 'Passen', dri: 'Dribbling', fin: 'Abschluss', lon: 'Distanzschuss',
  cro: 'Flanken', hea: 'Kopfball', mar: 'Manndeckung', tac: 'Zweikampf', pos: 'Stellungsspiel',
  ant: 'Antizipation', otb: 'Laufwege', vis: 'Übersicht', dec: 'Entscheidungen', cmp: 'Nervenstärke',
  cnt: 'Konzentration', tea: 'Teamwork', fla: 'Kreativität', agg: 'Aggressivität',
  ref: 'Reflexe', han: 'Ballbehandlung', kic: 'Abschlag', cmd: 'Strafraumbeherrschung',
  aer: 'Fangsicherheit', com: 'Kommunikation',
};

export const POSITION_LABELS: Record<Pos, string> = {
  GK: 'TW', DC: 'IV', DL: 'LV', DR: 'RV', WBL: 'LV (WB)', WBR: 'RV (WB)',
  DM: 'DM', MC: 'ZM', ML: 'LM', MR: 'RM', AMC: 'ZOM', AML: 'LA', AMR: 'RA', ST: 'ST',
};

export const POSITION_FAMILY: Record<Pos, string> = {
  GK: 'GK', DC: 'CB', DL: 'FB', DR: 'FB', WBL: 'WB', WBR: 'WB',
  DM: 'DM', MC: 'CM', ML: 'WIDE', MR: 'WIDE', AMC: 'AM', AML: 'WIDE', AMR: 'WIDE', ST: 'ST',
};

const CROSS_FAMILY: Record<string, number> = {
  'CB|DM': 0.86, 'CB|FB': 0.78, 'CB|WB': 0.74, 'DM|CM': 0.92, 'CM|AM': 0.86,
  'AM|ST': 0.82, 'WIDE|ST': 0.72, 'FB|WB': 0.94, 'WIDE|WB': 0.82, 'FB|WIDE': 0.7,
  'WIDE|CM': 0.7, 'DM|CB': 0.86, 'ST|AM': 0.82, 'AM|CM': 0.86, 'WB|WIDE': 0.82,
  'ST|WIDE': 0.72, 'CM|WIDE': 0.7, 'CM|DM': 0.92, 'WB|FB': 0.94, 'FB|CB': 0.78,
  'AM|WIDE': 0.85, 'WIDE|AM': 0.85,
};

export function attr(player: Player, key: AttrKey): number {
  const value = player.attrs[key];
  return typeof value === 'number' ? value : 10;
}

export function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function positionFactor(player: Player, target: Pos): number {
  if (player.pos === target) return 1;
  const ownFamily = POSITION_FAMILY[player.pos];
  const targetFamily = POSITION_FAMILY[target];
  let best = 0.5;
  if (ownFamily === targetFamily) best = 0.93;
  const direct = CROSS_FAMILY[`${ownFamily}|${targetFamily}`];
  if (direct && direct > best) best = direct;
  for (const alternative of player.alt) {
    if (alternative === target) best = Math.max(best, 0.9);
  }
  return best;
}

export function derivedAbility(player: Player): number {
  if (player.ability > 0) return player.ability;
  const keys: AttrKey[] = player.pos === 'GK'
    ? ['ref', 'han', 'aer', 'cmd', 'kic', 'pos', 'ant']
    : ['pac', 'sta', 'tec', 'pas', 'dri', 'fin', 'mar', 'tac', 'pos', 'vis', 'dec', 'wor'];
  return round(average(keys.map((key) => attr(player, key))), 1);
}

export function roleScore(player: Player, role: { weights: Partial<Record<AttrKey, number>>; positions: Pos[] }): number {
  let weightSum = 0;
  let valueSum = 0;
  for (const [key, weight] of Object.entries(role.weights)) {
    if (!weight) continue;
    weightSum += weight;
    valueSum += weight * attr(player, key as AttrKey);
  }
  if (weightSum === 0) return 0;
  const raw = (valueSum / (weightSum * 20)) * 100;
  const factor = Math.max(...role.positions.map((pos) => positionFactor(player, pos)));
  return round(raw * (0.72 + 0.28 * factor), 1);
}

export function squadMetrics(players: Player[]): SquadMetrics {
  const sorted = [...players].sort((a, b) => derivedAbility(b) - derivedAbility(a));
  const core = sorted.slice(0, 11);
  const rest = sorted.slice(11, 24);
  const bestGk = [...players].filter((p) => p.pos === 'GK').sort((a, b) => derivedAbility(b) - derivedAbility(a))[0];
  const avg = (keys: AttrKey[]) => average(core.flatMap((p) => keys.map((key) => attr(p, key))));
  const coreAbility = average(core.map(derivedAbility));
  const restAbility = rest.length > 0 ? average(rest.map(derivedAbility)) : coreAbility - 6;
  return {
    ability: round(coreAbility, 1),
    pace: round(avg(['pac', 'acc']), 1),
    physical: round(avg(['str', 'sta', 'jum']), 1),
    technical: round(avg(['tec', 'dri', 'pas']), 1),
    creative: round(avg(['vis', 'pas', 'fla']), 1),
    defensive: round(avg(['mar', 'tac', 'pos']), 1),
    aerial: round(avg(['hea', 'jum', 'str']), 1),
    workrate: round(avg(['wor', 'sta', 'tea']), 1),
    experience: round(average(core.map((p) => p.age)), 1),
    depth: round(restAbility - coreAbility, 1),
    gkQuality: round(bestGk ? derivedAbility(bestGk) : 0, 1),
  };
}
