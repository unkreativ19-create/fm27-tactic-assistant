import type { AttrKey, Club, ImportIssue, ImportResult, Player, Pos } from '../types';

const POSITION_ALIASES: Record<string, Pos> = {
  gk: 'GK', tw: 'GK', torwart: 'GK', goalkeeper: 'GK',
  dc: 'DC', iv: 'DC', cb: 'DC', 'centre-back': 'DC', 'center-back': 'DC',
  dl: 'DL', lv: 'DL', lb: 'DL',
  dr: 'DR', rv: 'DR', rb: 'DR',
  wbl: 'WBL', 'lv (wb)': 'WBL', 'lb (wb)': 'WBL',
  wbr: 'WBR', 'rv (wb)': 'WBR', 'rb (wb)': 'WBR',
  dm: 'DM', 'dmc': 'DM', 'sechser': 'DM',
  mc: 'MC', zm: 'MC', cm: 'MC',
  ml: 'ML', lm: 'ML',
  mr: 'MR', rm: 'MR',
  amc: 'AMC', zom: 'AMC', cam: 'AMC',
  aml: 'AML', la: 'AML', lw: 'AML',
  amr: 'AMR', ra: 'AMR', rw: 'AMR',
  st: 'ST', ms: 'ST', 'st (c)': 'ST', sturm: 'ST', 'striker': 'ST', cf: 'ST',
};

const ATTRIBUTE_ALIASES: Record<string, AttrKey> = {
  pac: 'pac', pace: 'pac', tempo: 'pac', geschwindigkeit: 'pac',
  acc: 'acc', acceleration: 'acc', antritt: 'acc', beschleunigung: 'acc',
  sta: 'sta', stamina: 'sta', ausdauer: 'sta',
  str: 'str', strength: 'str', kraft: 'str', 'physis': 'str',
  agi: 'agi', agility: 'agi', beweglichkeit: 'agi',
  jum: 'jum', 'jumping reach': 'jum', jumping: 'jum', sprungkraft: 'jum',
  wor: 'wor', 'work rate': 'wor', arbeitseifer: 'wor',
  tec: 'tec', technique: 'tec', technik: 'tec',
  pas: 'pas', passing: 'pas', passen: 'pas',
  dri: 'dri', dribbling: 'dri',
  fin: 'fin', finishing: 'fin', abschluss: 'fin',
  lon: 'lon', 'long shots': 'lon', distanzschuss: 'lon',
  cro: 'cro', crossing: 'cro', flanken: 'cro',
  hea: 'hea', heading: 'hea', kopfball: 'hea',
  mar: 'mar', marking: 'mar', manndeckung: 'mar',
  tac: 'tac', tackling: 'tac', zweikampf: 'tac', zweikampfstärke: 'tac',
  pos: 'pos', positioning: 'pos', stellungsspiel: 'pos',
  ant: 'ant', anticipation: 'ant', antizipation: 'ant',
  otb: 'otb', 'off the ball': 'otb', laufwege: 'otb', 'ohne ball': 'otb',
  vis: 'vis', vision: 'vis', übersicht: 'vis',
  dec: 'dec', decisions: 'dec', entscheidungen: 'dec',
  cmp: 'cmp', composure: 'cmp', nervenstärke: 'cmp',
  cnt: 'cnt', concentration: 'cnt', konzentration: 'cnt',
  tea: 'tea', teamwork: 'tea',
  fla: 'fla', flair: 'fla', kreativität: 'fla',
  agg: 'agg', aggression: 'agg', aggressivität: 'agg',
  ref: 'ref', reflexes: 'ref', reflexe: 'ref',
  han: 'han', handling: 'han', ballbehandlung: 'han',
  kic: 'kic', kicking: 'kic', abschlag: 'kic',
  cmd: 'cmd', 'command of area': 'cmd', strafraumbeherrschung: 'cmd',
  aer: 'aer', 'aerial reach': 'aer', fangsicherheit: 'aer',
  com: 'com', communication: 'com', kommunikation: 'com',
};

const POSITION_HEADERS = ['pos', 'position', 'positionen', 'spielposition', 'position(s)'];
const NAME_HEADERS = ['name', 'player', 'spieler', 'spielername'];
const AGE_HEADERS = ['age', 'alter'];
const CLUB_HEADERS = ['club', 'verein', 'team'];
const ABILITY_HEADERS = ['ca', 'ability', 'aktuelle fähigkeit', 'stärke', 'rating', 'bewertung'];

interface ParsedTable {
  header: string[];
  rows: string[][];
  delimiter: string;
}

function detectDelimiter(text: string): string {
  const sample = text.split('\n').find((line) => line.includes(';') || line.includes('\t') || line.includes(',')) ?? '';
  if (sample.includes('\t')) return '\t';
  if (sample.includes(';')) return ';';
  return ',';
}

function splitLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (char === delimiter && !quoted) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function normalise(value: string): string {
  return value.toLowerCase().replace(/[._]/g, ' ').replace(/\s+/g, ' ').trim();
}

function parsePosition(raw: string): { pos: Pos; alt: Pos[] } | null {
  const cleaned = normalise(raw).replace(/\s*\(.*?\)\s*/g, '').trim();
  const parts = raw.split(/[,/|]+/).map((part) => normalise(part).replace(/\s*\(.*?\)\s*/g, '').trim());
  const primary = POSITION_ALIASES[cleaned] ?? POSITION_ALIASES[parts[0] ?? ''];
  if (!primary) return null;
  const alt: Pos[] = [];
  for (const part of parts.slice(1)) {
    const mapped = POSITION_ALIASES[part];
    if (mapped && mapped !== primary) alt.push(mapped);
  }
  return { pos: primary, alt };
}

function clamp(value: number): number {
  return Math.max(1, Math.min(20, Math.round(value)));
}

function makePlayer(cells: string[], header: string[], delimiter: string, fallbackPos: Pos): Player | null {
  void delimiter;
  const get = (names: string[]) => {
    const index = header.findIndex((cell) => names.includes(cell));
    return index >= 0 ? cells[index] ?? '' : '';
  };

  const name = get(NAME_HEADERS);
  if (!name) return null;
  const posRaw = get(POSITION_HEADERS);
  const parsed = posRaw ? parsePosition(posRaw) : null;
  const age = Number.parseInt(get(AGE_HEADERS), 10);
  const abilityRaw = Number.parseFloat(get(ABILITY_HEADERS));

  const attrs: Player['attrs'] = {};
  header.forEach((column, index) => {
    const key = ATTRIBUTE_ALIASES[column];
    if (!key) return;
    const value = Number.parseFloat(cells[index] ?? '');
    if (Number.isFinite(value)) attrs[key] = clamp(value);
  });

  return {
    id: `${normalise(name).replace(/\s+/g, '-')}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    age: Number.isFinite(age) ? age : 25,
    pos: parsed?.pos ?? fallbackPos,
    alt: parsed?.alt ?? [],
    ability: Number.isFinite(abilityRaw) ? abilityRaw : 0,
    attrs,
  };
}

/**
 * Reads a squad export copied out of FM (tabs, semicolons or commas).
 * Optional club markers: "# club: Name" / "# league: ..." / "# country: ...".
 */
export function parseSquadImport(text: string, defaultClub = { name: 'Import', league: 'Unbekannt', country: '–' }): ImportResult {
  const issues: ImportIssue[] = [];
  const lines = text.replace(/\r/g, '').split('\n');
  const delimiter = detectDelimiter(text);

  let clubName = defaultClub.name;
  let league = defaultClub.league;
  let country = defaultClub.country;
  let fallbackPos: Pos = 'MC';
  const players: Player[] = [];
  let pendingRows: string[][] = [];
  let header: string[] | null = null;

  const flush = () => {
    if (!header || pendingRows.length === 0) return;
    for (const row of pendingRows) {
      const player = makePlayer(row, header, delimiter, fallbackPos);
      if (player) players.push(player);
    }
    pendingRows = [];
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('#')) {
      const body = trimmed.replace(/^#\s*/, '');
      const [key, ...rest] = body.split(':');
      const value = rest.join(':').trim();
      const field = normalise(key);
      if (field === 'club' || field === 'verein') {
        flush();
        clubName = value || clubName;
      } else if (field === 'league' || field === 'liga') {
        league = value || league;
      } else if (field === 'country' || field === 'land') {
        country = value || country;
      } else if (field === 'position' || field === 'positionen') {
        const parsed = parsePosition(value);
        if (parsed) fallbackPos = parsed.pos;
      }
      return;
    }

    const cells = splitLine(trimmed, delimiter);
    const looksLikeHeader = cells.some((cell) => NAME_HEADERS.includes(normalise(cell)))
      && cells.some((cell) => POSITION_HEADERS.includes(normalise(cell)) || ATTRIBUTE_ALIASES[normalise(cell)]);

    if (looksLikeHeader) {
      flush();
      header = cells.map((cell) => normalise(cell));
      return;
    }

    if (!header) {
      // Quick format without header: Name; Position; Age; Ability
      const quickPos = cells.length >= 2 ? parsePosition(cells[1]) : null;
      if (cells.length >= 2 && quickPos && cells[0]) {
        players.push({
          id: `${normalise(cells[0]).replace(/\s+/g, '-')}-${Math.random().toString(36).slice(2, 7)}`,
          name: cells[0],
          age: Number.parseInt(cells[2] ?? '', 10) || 25,
          pos: quickPos.pos,
          alt: quickPos.alt,
          ability: Number.parseFloat(cells[3] ?? '') || 0,
          attrs: {},
        });
      } else {
        issues.push({ line: index + 1, message: 'Zeile konnte nicht gelesen werden (kein Header gefunden).' });
      }
      return;
    }

    if (cells.length < header.length) {
      issues.push({ line: index + 1, message: `Nur ${cells.length} von ${header.length} Spalten – Zeile übersprungen.` });
      return;
    }
    pendingRows.push(cells);
  });

  flush();

  if (players.length === 0) {
    issues.push({ line: 0, message: 'Keine Spieler erkannt. Bitte Squad-Tabelle inklusive Kopfzeile einfügen.' });
    return { clubs: [], issues, players: 0 };
  }

  const club: Club = {
    id: `import-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: clubName,
    league,
    country,
    reputation: 50,
    players,
    source: 'import',
  };

  return { clubs: [club], issues, players: players.length };
}
