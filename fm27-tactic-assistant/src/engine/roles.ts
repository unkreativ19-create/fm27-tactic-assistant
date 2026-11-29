import type { AttrKey, Pos, Role } from '../types';

const r = (
  id: string,
  name: string,
  short: string,
  positions: Pos[],
  duty: Role['duty'],
  weights: Partial<Record<AttrKey, number>>,
  note: string,
): Role => ({ id, name, short, positions, duty, weights, note });

export const ROLES: Role[] = [
  r('gk-d', 'Goalkeeper', 'GK', ['GK'], 'Defend', { ref: 3, han: 3, aer: 2, cmd: 2, ant: 1, dec: 1, cnt: 1 }, 'Klassischer Rückhalt, wenig Risiko im Aufbau.'),
  r('sk-d', 'Sweeper Keeper', 'SK', ['GK'], 'Defend', { ref: 3, han: 2, aer: 2, cmd: 2, kic: 2, dec: 1, agi: 1 }, 'Sichert den Raum hinter der Abwehr.'),
  r('sk-a', 'Sweeper Keeper', 'SK', ['GK'], 'Attack', { ref: 3, han: 2, kic: 3, cmd: 2, pas: 2, cmp: 2, dec: 2, agi: 1 }, 'Aktiver Torwart, startet den Aufbau flach.'),
  r('cd-d', 'Central Defender', 'CD', ['DC'], 'Defend', { mar: 3, tac: 3, pos: 2, hea: 2, str: 2, jum: 1, dec: 1, cnt: 1 }, 'Solide Verteidigung, klare Aufgaben.'),
  r('bpd-d', 'Ball-Playing Defender', 'BPD', ['DC'], 'Defend', { mar: 2, tac: 2, pos: 2, hea: 1, pas: 2, tec: 1, cmp: 1, vis: 1 }, 'Spielt den ersten Pass durch die Linien.'),
  r('ncb-d', 'No-Nonsense Centre-Back', 'NCB', ['DC'], 'Defend', { mar: 3, tac: 3, hea: 3, str: 3, jum: 2, pos: 1 }, 'Klärt konsequent, kein Risiko.'),
  r('fb-d', 'Full-Back', 'FB', ['DL', 'DR'], 'Defend', { mar: 2, tac: 2, pos: 2, pac: 2, sta: 1, cro: 1, wor: 1 }, 'Bleibt hinten, sichert die Außenbahn.'),
  r('fb-s', 'Full-Back', 'FB', ['DL', 'DR'], 'Support', { mar: 1, tac: 1, pos: 1, pac: 2, sta: 2, cro: 2, pas: 1, wor: 1, tea: 1 }, 'Schiebt mit, bleibt aber absichernd.'),
  r('fb-a', 'Full-Back', 'FB', ['DL', 'DR'], 'Attack', { pac: 3, acc: 2, sta: 2, cro: 3, dri: 1, pas: 1, wor: 1 }, 'Höchste Breite, viele Flanken.'),
  r('wb-s', 'Wing-Back', 'WB', ['WBL', 'WBR', 'DL', 'DR'], 'Support', { pac: 2, sta: 3, cro: 2, tac: 1, mar: 1, dri: 1, wor: 2, tea: 1 }, 'Ganze Außenbahn, kontrolliertes Vorwärts.'),
  r('wb-a', 'Wing-Back', 'WB', ['WBL', 'WBR'], 'Attack', { pac: 3, acc: 2, sta: 3, cro: 3, dri: 2, wor: 2, fla: 1 }, 'Dauerläufer, der bis zur Grundlinie geht.'),
  r('ifb-d', 'Inverted Full-Back', 'IFB', ['DL', 'DR'], 'Defend', { pos: 2, tac: 2, mar: 2, pas: 2, dec: 2, str: 1, tea: 1 }, 'Rückt ein und bildet eine Dreierkette.'),
  r('dm-d', 'Defensive Midfielder', 'DM', ['DM'], 'Defend', { tac: 3, pos: 3, mar: 2, sta: 2, dec: 1, tea: 1, str: 1 }, 'Schützt die Zentrale vor der Abwehr.'),
  r('anc-d', 'Anchor', 'A', ['DM'], 'Defend', { pos: 3, tac: 3, mar: 2, cnt: 2, dec: 2, str: 1 }, 'Fixpunkt, kaum Ausflüge nach vorn.'),
  r('bwm-d', 'Ball-Winning Midfielder', 'BWM', ['DM', 'MC'], 'Defend', { tac: 3, wor: 3, sta: 3, agg: 2, mar: 1, tea: 1 }, 'Jagt den Ball, gewinnt Zweikämpfe.'),
  r('dlp-s', 'Deep-Lying Playmaker', 'DLP', ['DM', 'MC'], 'Support', { pas: 3, vis: 3, tec: 2, cmp: 2, dec: 2, tea: 1 }, 'Taktgeber aus der Tiefe.'),
  r('hb-d', 'Half-Back', 'HB', ['DM'], 'Defend', { pos: 2, tac: 2, mar: 2, pas: 2, dec: 1, str: 2, tea: 2 }, 'Kippt zwischen die Innenverteidiger.'),
  r('cm-s', 'Central Midfielder', 'CM', ['MC'], 'Support', { pas: 2, sta: 2, wor: 2, tec: 2, tac: 1, dec: 1, tea: 1 }, 'Verbindet Defensive und Offensive.'),
  r('bbm-s', 'Box-to-Box Midfielder', 'BBM', ['MC'], 'Support', { sta: 3, wor: 3, pas: 2, tec: 1, fin: 1, tac: 1, str: 1 }, 'Läuft beide Strafräume ab.'),
  r('mez-a', 'Mezzala', 'MEZ', ['MC'], 'Attack', { dri: 3, tec: 3, pas: 2, fla: 2, acc: 2, fin: 1, wor: 1 }, 'Halbraumläufer, der nach innen zieht.'),
  r('car-s', 'Carrilero', 'CAR', ['MC'], 'Support', { sta: 2, wor: 2, tea: 2, pas: 2, tac: 1, pos: 1 }, 'Schiebt breit ab, sichert die Halbräume.'),
  r('ap-s', 'Advanced Playmaker', 'AP', ['AMC', 'MC'], 'Support', { pas: 3, vis: 3, tec: 2, fla: 1, cmp: 1, dec: 1 }, 'Sucht den entscheidenden Pass.'),
  r('am-a', 'Attacking Midfielder', 'AM', ['AMC'], 'Attack', { pas: 2, dri: 2, tec: 2, vis: 2, fin: 1, fla: 2, acc: 1 }, 'Stößt in den Strafraum nach.'),
  r('ap-a', 'Advanced Playmaker', 'AP', ['AMC'], 'Attack', { pas: 3, vis: 3, tec: 2, dri: 1, fla: 1, dec: 1 }, 'Offensiver Taktgeber im Zehnerraum.'),
  r('ss-a', 'Shadow Striker', 'SS', ['AMC'], 'Attack', { fin: 3, otb: 3, ant: 2, acc: 2, dri: 1, cmp: 1 }, 'Läuft hinter die Abwehr in den Strafraum.'),
  r('w-s', 'Winger', 'W', ['AML', 'AMR', 'ML', 'MR'], 'Support', { cro: 3, dri: 2, pac: 2, acc: 2, tec: 1, pas: 1 }, 'Hält die Breite, flankt früh.'),
  r('w-a', 'Winger', 'W', ['AML', 'AMR', 'ML', 'MR'], 'Attack', { cro: 3, dri: 3, pac: 3, acc: 3, tec: 1 }, 'Zieht bis zur Grundlinie durch.'),
  r('iw-a', 'Inverted Winger', 'IW', ['AML', 'AMR'], 'Attack', { dri: 3, fin: 2, pas: 2, tec: 2, acc: 2, lon: 1 }, 'Zieht nach innen und sucht den Abschluss.'),
  r('if-a', 'Inside Forward', 'IF', ['AML', 'AMR'], 'Attack', { fin: 3, dri: 3, otb: 2, acc: 2, tec: 1, lon: 1 }, 'Spielt als zweiter Stürmer von außen.'),
  r('wp-s', 'Wide Playmaker', 'WP', ['AML', 'AMR', 'ML', 'MR'], 'Support', { pas: 3, vis: 2, tec: 2, dri: 1, cmp: 1, dec: 1 }, 'Zieht in den Halbraum und verteilt.'),
  r('af-a', 'Advanced Forward', 'AF', ['ST'], 'Attack', { fin: 3, otb: 3, pac: 2, acc: 2, cmp: 1, dri: 1 }, 'Spitze, die ständig in die Tiefe geht.'),
  r('pf-a', 'Pressing Forward', 'PF', ['ST'], 'Attack', { wor: 3, sta: 3, fin: 2, otb: 2, agg: 1, tea: 1 }, 'Erster Verteidiger, presst die Abwehr.'),
  r('dlf-s', 'Deep-Lying Forward', 'DLF', ['ST'], 'Support', { pas: 2, tec: 2, fin: 2, cmp: 2, str: 1, otb: 1 }, 'Lässt sich fallen und bindet Gegenspieler.'),
  r('po-a', 'Poacher', 'P', ['ST'], 'Attack', { fin: 3, otb: 3, ant: 2, acc: 2, cmp: 1 }, 'Lebt von Bällen im Strafraum.'),
  r('tf-s', 'Target Forward', 'TF', ['ST'], 'Support', { str: 3, hea: 3, jum: 2, fin: 1, tea: 1 }, 'Fixpunkt für lange Bälle und Flanken.'),
  r('cf-a', 'Complete Forward', 'CF', ['ST'], 'Attack', { fin: 2, dri: 2, pas: 2, tec: 2, str: 2, pac: 1, otb: 1 }, 'Allrounder mit allen Freiheiten.'),
  r('f9-s', 'False Nine', 'F9', ['ST'], 'Support', { pas: 2, dri: 2, tec: 2, vis: 1, cmp: 1, otb: 1 }, 'Fällt ins Mittelfeld, öffnet Tiefe für andere.'),
];

export const ROLE_MAP: Record<string, Role> = Object.fromEntries(ROLES.map((role) => [role.id, role]));

export function rolesForPosition(pos: Pos): Role[] {
  return ROLES.filter((role) => role.positions.includes(pos));
}
