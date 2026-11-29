import type { Club, Tactic } from '../types';
import { round } from './profile';

export interface LiveInput {
  minute: number;
  goalsFor: number;
  goalsAgainst: number;
  possession: number;
  xgFor: number;
  xgAgainst: number;
}

export interface LiveAdvice {
  title: string;
  detail: string;
  severity: 'info' | 'warn' | 'critical';
  kind: 'tactic' | 'substitution' | 'mental';
}

export function liveAdvice(input: LiveInput, tactic: Tactic, club: Club): LiveAdvice[] {
  const advice: LiveAdvice[] = [];
  const { minute, goalsFor, goalsAgainst, possession, xgFor, xgAgainst } = input;
  const diff = goalsFor - goalsAgainst;
  const xgDiff = round(xgFor - xgAgainst, 2);

  if (minute >= 60 && diff < 0) {
    advice.push({
      title: 'Offensive Umstellung',
      detail: `Rückstand ab Minute ${minute}: Variante „All-in" mit höherer Linie und mehr Direktheit, Außenverteidiger mitnehmen.`,
      severity: 'critical',
      kind: 'tactic',
    });
  }
  if (minute >= 70 && diff > 0) {
    advice.push({
      title: 'Ergebnis sichern',
      detail: 'Führung spät im Spiel: auf „Defensiv" wechseln, Linie tiefer, Tempo raus, Ballbesitz halten.',
      severity: 'warn',
      kind: 'tactic',
    });
  }
  if (possession < 42) {
    advice.push({
      title: 'Ballkontrolle verloren',
      detail: `Nur ${possession}% Ballbesitz: kürzere Pässe, eine Support-Rolle mehr im Mittelfeld, nicht blind nach vorn schlagen.`,
      severity: 'warn',
      kind: 'tactic',
    });
  }
  if (xgDiff <= -0.8) {
    advice.push({
      title: 'Chancenverhältnis kippt',
      detail: `xG ${xgFor} : ${xgAgainst}: Gegner kommt zu besseren Abschlüssen. Absicherung vor der Abwehr erhöhen, Konterwege schließen.`,
      severity: 'critical',
      kind: 'tactic',
    });
  }
  if (xgDiff >= 0.8 && diff <= 0) {
    advice.push({
      title: 'Chancen sind da',
      detail: `xG ${xgFor} : ${xgAgainst} trotz Ergebnis: System passt, Abschlüsse erzwingen statt Aufbau ändern.`,
      severity: 'info',
      kind: 'mental',
    });
  }

  const tired = tactic.xi.filter((slot) => {
    const player = club.players.find((entry) => entry.id === slot.playerId);
    return (player?.condition ?? 100) < 65;
  });
  if (tired.length > 0 && minute >= 55) {
    const bench = tactic.bench.slice(0, 3).map((entry) => entry.playerName).join(', ');
    advice.push({
      title: `${tired.length} müde Spieler`,
      detail: `Unter 65 % Frische: ${tired.map((slot) => slot.playerName).join(', ')}. Wechselkandidaten von der Bank: ${bench || 'keine'}.`,
      severity: 'warn',
      kind: 'substitution',
    });
  }

  if (minute >= 75 && Math.abs(diff) === 1) {
    advice.push({
      title: 'Wechselfenster jetzt',
      detail: 'Letzte 15 Minuten: frische Beine für Standards und Gegenpressing bringen, emotionale Führungsspieler auf dem Platz lassen.',
      severity: 'info',
      kind: 'substitution',
    });
  }

  return advice;
}

export function matchMomentum(input: LiveInput): number {
  const result = (input.goalsFor - input.goalsAgainst) * 20 + (input.xgFor - input.xgAgainst) * 15 + (input.possession - 50) * 0.4;
  return Math.max(0, Math.min(100, Math.round(50 + result)));
}
