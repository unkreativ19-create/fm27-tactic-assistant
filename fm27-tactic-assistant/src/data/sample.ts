import type { AttrKey, Club, Player, Pos } from '../types';

const ATTRS: AttrKey[] = [
  'pac', 'acc', 'sta', 'str', 'agi', 'jum', 'wor', 'tec', 'pas', 'dri', 'fin', 'lon', 'cro', 'hea',
  'mar', 'tac', 'pos', 'ant', 'otb', 'vis', 'dec', 'cmp', 'cnt', 'tea', 'fla', 'agg',
  'ref', 'han', 'kic', 'cmd', 'aer', 'com',
];

const PROFILE: Record<Pos, Partial<Record<AttrKey, number>>> = {
  GK: { ref: 6, han: 5, aer: 5, cmd: 4, kic: 2, com: 3, pos: 1, pac: -5, fin: -8, dri: -7, cro: -8, hea: -2 },
  DC: { mar: 5, tac: 5, hea: 5, str: 5, jum: 3, pos: 4, cnt: 2, cro: -5, dri: -4, fin: -5, ref: -10, han: -10 },
  DL: { cro: 3, pac: 3, sta: 4, mar: 2, tac: 2, pos: 2, fin: -3, hea: -2, ref: -10, han: -10 },
  DR: { cro: 3, pac: 3, sta: 4, mar: 2, tac: 2, pos: 2, fin: -3, hea: -2, ref: -10, han: -10 },
  WBL: { cro: 4, pac: 4, sta: 5, acc: 3, tac: 1, mar: 1, fin: -2, ref: -10, han: -10 },
  WBR: { cro: 4, pac: 4, sta: 5, acc: 3, tac: 1, mar: 1, fin: -2, ref: -10, han: -10 },
  DM: { tac: 4, pos: 4, mar: 4, pas: 2, sta: 3, wor: 3, fin: -3, pac: -1, ref: -10, han: -10 },
  MC: { pas: 3, tec: 3, vis: 3, sta: 3, wor: 2, tac: 2, dec: 1, ref: -10, han: -10 },
  ML: { cro: 4, pac: 3, dri: 3, sta: 3, tec: 2, tac: -1, ref: -10, han: -10 },
  MR: { cro: 4, pac: 3, dri: 3, sta: 3, tec: 2, tac: -1, ref: -10, han: -10 },
  AMC: { pas: 4, vis: 4, tec: 4, dri: 2, fla: 2, fin: 1, tac: -2, mar: -2, ref: -10, han: -10 },
  AML: { dri: 4, cro: 4, pac: 3, acc: 3, tec: 3, fin: 1, tac: -2, mar: -2, ref: -10, han: -10 },
  AMR: { dri: 4, cro: 4, pac: 3, acc: 3, tec: 3, fin: 1, tac: -2, mar: -2, ref: -10, han: -10 },
  ST: { fin: 5, otb: 4, ant: 3, acc: 2, hea: 2, cmp: 2, dri: 1, tac: -3, mar: -3, ref: -10, han: -10 },
};

interface SquadSpec {
  id: string;
  name: string;
  league: string;
  country: string;
  style: 'possession' | 'physical' | 'balanced';
  seed: number;
  plan: [Pos, number][];
}

const SPECS: SquadSpec[] = [
  {
    id: 'demo-falkenried',
    name: 'SV Falkenried (Demo)',
    league: '2. Bundesliga',
    country: 'Deutschland',
    style: 'physical',
    seed: 17,
    plan: [['GK', 3], ['DC', 4], ['DL', 2], ['DR', 2], ['DM', 2], ['MC', 3], ['AMC', 1], ['AML', 2], ['AMR', 2], ['ST', 2]],
  },
  {
    id: 'demo-verona',
    name: 'Calcio Verona Nord (Demo)',
    league: 'Serie A',
    country: 'Italien',
    style: 'possession',
    seed: 73,
    plan: [['GK', 3], ['DC', 4], ['DL', 2], ['DR', 2], ['DM', 2], ['MC', 3], ['AMC', 2], ['AML', 2], ['AMR', 1], ['ST', 2]],
  },
];

const FIRST = [
  'Lukas', 'Mats', 'Jonas', 'Emil', 'Noah', 'Finn', 'Timo', 'Nico', 'Leon', 'Erik', 'Jannik', 'Fabio',
  'Marco', 'Luca', 'Sandro', 'Matteo', 'Davide', 'Tommaso', 'Alessio', 'Kilian', 'Bennet', 'Rocco',
];
const LAST = [
  'Brandt', 'Wagner', 'Keller', 'Hofmann', 'Reinhardt', 'Vogel', 'Baumann', 'Ehlers', 'Kramer', 'Pohl',
  'Steiner', 'Fischer', 'Bertoli', 'Marchetti', 'Rinaldi', 'Ferraro', 'Lombardi', 'Costa', 'Sartori', 'Bianchi',
];

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number): number {
  return Math.max(1, Math.min(20, Math.round(value)));
}

function buildSquad(spec: SquadSpec): Player[] {
  const random = mulberry32(spec.seed);
  const players: Player[] = [];
  let index = 0;

  for (const [pos, amount] of spec.plan) {
    for (let slot = 0; slot < amount; slot += 1) {
      const isStarter = slot === 0;
      const isRotation = slot === 1 && amount > 1;
      const base = isStarter ? 15.5 : isRotation ? 13.8 : 11.8;
      const ability = Math.round(base + random() * 1.6 - 0.6);
      const first = FIRST[Math.floor(random() * FIRST.length)];
      const last = LAST[Math.floor(random() * LAST.length)];
      const attrs: Player['attrs'] = {};
      const profile = PROFILE[pos];

      for (const key of ATTRS) {
        let value = ability * 0.72 + (profile[key] ?? 0) + random() * 3 - 1.5;
        if (spec.style === 'possession' && ['pas', 'tec', 'vis', 'dri'].includes(key)) value += 2;
        if (spec.style === 'possession' && ['str', 'hea'].includes(key)) value -= 1;
        if (spec.style === 'physical' && ['str', 'hea', 'jum', 'wor'].includes(key)) value += 2;
        if (spec.style === 'physical' && ['tec', 'fla'].includes(key)) value -= 1;
        attrs[key] = clamp(value);
      }

      const age = 20 + Math.floor(random() * 14);
      const potential = Math.min(20, ability + (age <= 21 ? 2 + Math.round(random() * 3) : age <= 25 ? 1 : 0));
      players.push({
        id: `${spec.id}-${index}`,
        name: `${first} ${last}`,
        age,
        pos,
        alt: [],
        ability,
        attrs,
        potential,
        morale: 58 + Math.round(random() * 38),
        form: 48 + Math.round(random() * 48),
        status: 'fit',
        contractUntil: 2027 + Math.floor(random() * 4),
        value: Math.round((ability * ability * 0.16 + random() * 8) * 10) / 10,
        wage: Math.round(ability * 0.09 * 100) / 100,
        condition: 82 + Math.round(random() * 18),
      });
      index += 1;
    }
  }

  return players;
}

export function sampleClubs(): Club[] {
  return SPECS.map((spec) => ({
    id: spec.id,
    name: spec.name,
    league: spec.league,
    country: spec.country,
    reputation: 55,
    players: buildSquad(spec),
    source: 'sample' as const,
    budget: 14,
    wageBudget: 22,
    leaguePosition: 6,
    objective: spec.id === 'demo-falkenried' ? 'Aufstieg' : 'Internationale Plätze',
  }));
}
