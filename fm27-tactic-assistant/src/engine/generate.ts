import type { Club, Tactic } from '../types';
import { FORMATIONS } from './formations';
import { assignEleven, buildBench, formationFit } from './assign';
import { buildInstructions } from './instructions';
import { derivedAbility, positionFactor, round, squadMetrics } from './profile';

export interface GenerateOptions {
  strength?: number;
  formationId?: string;
  /** Spieler-ID → Frische 0–100. */
  condition?: Map<string, number>;
}

export function generateTactic(club: Club, options: GenerateOptions = {}): Tactic {
  const metrics = squadMetrics(club.players);
  const strength = options.strength ?? 0.5;

  const pool = options.formationId
    ? FORMATIONS.filter((formation) => formation.id === options.formationId)
    : FORMATIONS;

  const evaluated = pool.map((formation) => {
    const xi = assignEleven(club, formation, options.condition);
    return { formation, xi, fit: formationFit(club, formation, xi) };
  });
  evaluated.sort((a, b) => b.fit - a.fit);
  const chosen = evaluated[0];

  const xi = chosen.xi;
  const instructions = buildInstructions({ metrics, xi, players: club.players, strength });
  const bench = buildBench(club, xi);

  const rationale: string[] = [];
  rationale.push(
    `${chosen.formation.name} erzielt mit diesem Kader die beste Passung (${chosen.fit} von 100). ` +
    `${xi.filter((slot) => slot.natural).length} von 11 Spielern stehen auf ihrer Stammposition.`,
  );
  rationale.push(
    metrics.technical >= 14.5
      ? `Technisch starker Kader (${metrics.technical}) – kurze Passwege und Ballbesitz sind tragfähig.`
      : `Technikniveau ${metrics.technical}: das System verzichtet bewusst auf riskante kurze Pässe.`,
  );
  rationale.push(
    metrics.workrate >= 14
      ? `Hoher Arbeitseifer (${metrics.workrate}) erlaubt aggressives Anlaufen und Gegenpressing.`
      : `Arbeitseifer ${metrics.workrate}: das Pressing bleibt kontrolliert, die Mannschaft sichert eher ab.`,
  );
  rationale.push(
    `Mentality ${instructions.mentality} ergibt sich aus der Kaderstärke im Vergleich zum Umfeld (${Math.round(strength * 100)}. Perzentil).`,
  );
  rationale.push(
    `Durchschnittsalter der Startelf: ${metrics.experience} Jahre, Bankdifferenz ${metrics.depth > 0 ? '+' : ''}${metrics.depth}.`,
  );

  const warnings: string[] = [];
  const gapSlots = xi.filter((slot) => {
    const player = club.players.find((candidate) => candidate.id === slot.playerId);
    return !player || positionFactor(player, slot.pos) < 0.7;
  });
  if (gapSlots.length > 0) {
    warnings.push(`Notlösung auf ${gapSlots.map((slot) => slot.pos).join(', ')} – hier fehlt ein gelernter Spieler.`);
  }
  if (metrics.gkQuality < 12) warnings.push(`Torwartqualität ${metrics.gkQuality} ist unterdurchschnittlich.`);
  if (metrics.pace < 12) warnings.push('Geringes Tempo in der Spitze: tiefe Abwehrlinie gewählt.');
  if (club.players.length < 18) warnings.push(`Nur ${club.players.length} Spieler im Kader – Belastung wird zum Problem.`);
  if (metrics.experience > 30) warnings.push('Überalterte Startelf: Rotation einplanen.');
  if (xi.filter((slot) => slot.duty === 'Attack').length >= 5) warnings.push('Fünf Angriffsrollen: Restverteidigung bleibt dünn.');

  const fitScore = chosen.fit;
  const potential = Math.round(
    Math.min(99, metrics.ability * 3.4 + fitScore * 0.34 + Math.max(0, metrics.depth) * 1.5 + Math.min(5, metrics.gkQuality / 5)),
  );

  return {
    id: `${club.id}-${chosen.formation.id}`,
    clubId: club.id,
    clubName: club.name,
    league: club.league,
    formationId: chosen.formation.id,
    formationName: chosen.formation.name,
    xi,
    bench,
    instructions,
    metrics,
    fitScore,
    potential,
    rationale,
    warnings,
    createdAt: new Date().toISOString(),
  };
}

export function rankStrength(clubs: Club[]): Map<string, number> {
  const ranked = [...clubs]
    .map((club) => ({ id: club.id, ability: round(club.players.reduce((sum, player) => sum + derivedAbility(player), 0) / Math.max(1, club.players.length), 2) }))
    .sort((a, b) => a.ability - b.ability);
  const map = new Map<string, number>();
  ranked.forEach((entry, index) => {
    map.set(entry.id, (index + 1) / (ranked.length + 1));
  });
  return map;
}

export function generateAll(clubs: Club[], formationId?: string): Tactic[] {
  const strength = rankStrength(clubs);
  return clubs
    .filter((club) => club.players.length >= 11)
    .map((club) => generateTactic(club, { strength: strength.get(club.id) ?? 0.5, formationId }));
}
