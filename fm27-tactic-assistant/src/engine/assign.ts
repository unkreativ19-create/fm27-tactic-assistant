import type { AssignedSlot, BenchEntry, Club, Duty, Formation, Player, Role } from '../types';
import { ROLE_MAP, rolesForPosition } from './roles';
import { derivedAbility, positionFactor, roleScore } from './profile';

interface Candidate {
  slotIndex: number;
  playerIndex: number;
  score: number;
}

function bestRoleFor(player: Player, slotPos: Formation['slots'][number]['pos']): Role {
  const candidates = rolesForPosition(slotPos);
  let best = candidates[0];
  let bestScore = -1;
  for (const role of candidates) {
    const score = roleScore(player, role);
    if (score > bestScore) {
      best = role;
      bestScore = score;
    }
  }
  return best;
}

/** Greedy best-fit assignment with a local improvement pass. */
export function assignEleven(
  club: Club,
  formation: Formation,
  condition?: Map<string, number>,
): AssignedSlot[] {
  const players = club.players;
  const slots = formation.slots;
  if (players.length === 0) return [];

  const fitnessOf = (player: Player): number => {
    const value = condition?.get(player.id) ?? player.condition ?? 100;
    return 0.55 + 0.45 * Math.max(0, Math.min(100, value)) / 100;
  };

  const matrix: number[][] = slots.map((slot) =>
    players.map((player) => {
      const role = bestRoleFor(player, slot.pos);
      const factor = positionFactor(player, slot.pos);
      return roleScore(player, role) * (0.55 + 0.45 * factor) * fitnessOf(player);
    }),
  );

  const usedSlots = new Set<number>();
  const usedPlayers = new Set<number>();
  const assignment = new Map<number, number>();

  const candidates: Candidate[] = [];
  slots.forEach((_, slotIndex) => {
    players.forEach((__, playerIndex) => {
      candidates.push({ slotIndex, playerIndex, score: matrix[slotIndex][playerIndex] });
    });
  });
  candidates.sort((a, b) => b.score - a.score);

  for (const candidate of candidates) {
    if (usedSlots.has(candidate.slotIndex) || usedPlayers.has(candidate.playerIndex)) continue;
    usedSlots.add(candidate.slotIndex);
    usedPlayers.add(candidate.playerIndex);
    assignment.set(candidate.slotIndex, candidate.playerIndex);
  }

  for (let pass = 0; pass < 4; pass += 1) {
    let improved = false;
    for (let a = 0; a < slots.length; a += 1) {
      for (let b = a + 1; b < slots.length; b += 1) {
        const pa = assignment.get(a);
        const pb = assignment.get(b);
        if (pa === undefined || pb === undefined) continue;
        const current = matrix[a][pa] + matrix[b][pb];
        const swapped = matrix[a][pb] + matrix[b][pa];
        if (swapped > current + 0.4) {
          assignment.set(a, pb);
          assignment.set(b, pa);
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  const result: AssignedSlot[] = slots.map((slot, slotIndex) => {
    const playerIndex = assignment.get(slotIndex) ?? 0;
    const player = players[playerIndex];
    const role = bestRoleFor(player, slot.pos);
    return {
      slotId: slot.id,
      pos: slot.pos,
      x: slot.x,
      y: slot.y,
      roleId: role.id,
      roleName: role.name,
      roleShort: role.short,
      duty: role.duty,
      playerId: player.id,
      playerName: player.name,
      score: roleScore(player, role),
      natural: positionFactor(player, slot.pos) >= 0.9,
    };
  });

  const balanced = balanceDuties(result, club);
  return diversifyRoles(balanced, club);
}

/** A back line of three identical roles is a bug, not a tactic: cap duplicates at two. */
function diversifyRoles(slots: AssignedSlot[], club: Club): AssignedSlot[] {
  const counts = new Map<string, number>();
  for (const slot of slots) counts.set(slot.roleId, (counts.get(slot.roleId) ?? 0) + 1);

  for (const slot of slots) {
    if ((counts.get(slot.roleId) ?? 0) <= 2) continue;
    const player = club.players.find((entry) => entry.id === slot.playerId);
    if (!player) continue;
    const alternatives = rolesForPosition(slot.pos)
      .filter((role) => role.id !== slot.roleId && role.duty === slot.duty && (counts.get(role.id) ?? 0) < 2)
      .map((role) => ({ role, score: roleScore(player, role) }))
      .sort((a, b) => b.score - a.score);
    const next = alternatives[0];
    if (!next) continue;
    counts.set(slot.roleId, (counts.get(slot.roleId) ?? 1) - 1);
    counts.set(next.role.id, (counts.get(next.role.id) ?? 0) + 1);
    slot.roleId = next.role.id;
    slot.roleName = next.role.name;
    slot.roleShort = next.role.short;
    slot.score = next.score;
  }
  return slots;
}

/** Keeps the shape honest: at most five attack duties, at least three defend duties. */
function balanceDuties(slots: AssignedSlot[], club: Club): AssignedSlot[] {
  const playerOf = (slot: AssignedSlot) => club.players.find((player) => player.id === slot.playerId);
  const count = (duty: Duty) => slots.filter((slot) => slot.duty === duty).length;

  const switchTo = (slot: AssignedSlot, target: Duty): boolean => {
    const player = playerOf(slot);
    if (!player) return false;
    const alternatives = rolesForPosition(slot.pos).filter((role) => role.duty === target);
    if (alternatives.length === 0) return false;
    const chosen = alternatives
      .map((role) => ({ role, score: roleScore(player, role) }))
      .sort((a, b) => b.score - a.score)[0];
    slot.roleId = chosen.role.id;
    slot.roleName = chosen.role.name;
    slot.roleShort = chosen.role.short;
    slot.duty = chosen.role.duty;
    slot.score = chosen.score;
    return true;
  };

  let guard = 0;
  while (count('Attack') > 5 && guard < 12) {
    const candidate = slots
      .filter((slot) => slot.duty === 'Attack' && slot.pos !== 'ST')
      .sort((a, b) => a.score - b.score)[0];
    if (!candidate || !switchTo(candidate, 'Support')) break;
    guard += 1;
  }

  guard = 0;
  while (count('Defend') > 6 && guard < 6) {
    const candidate = slots
      .filter((slot) => slot.duty === 'Defend' && !['GK', 'DC', 'DL', 'DR', 'WBL', 'WBR'].includes(slot.pos))
      .sort((a, b) => a.score - b.score)[0];
    if (!candidate || !switchTo(candidate, 'Support')) break;
    guard += 1;
  }

  guard = 0;
  while (count('Defend') < 3 && guard < 12) {
    const candidate = slots
      .filter((slot) => slot.duty !== 'Defend')
      .sort((a, b) => a.score - b.score)[0];
    if (!candidate || !switchTo(candidate, 'Defend')) break;
    guard += 1;
  }

  return slots;
}

export function buildBench(club: Club, xi: AssignedSlot[], size = 7): BenchEntry[] {
  const used = new Set(xi.map((slot) => slot.playerId));
  const reserve = club.players
    .filter((player) => !used.has(player.id))
    .sort((a, b) => derivedAbility(b) - derivedAbility(a));
  const bench: BenchEntry[] = [];
  const covered = new Set(xi.map((slot) => slot.pos));
  while (bench.length < size && reserve.length > 0) {
    const next = reserve.shift()!;
    const reason = covered.has(next.pos) ? 'Qualität' : 'Positionsabdeckung';
    if (!covered.has(next.pos)) covered.add(next.pos);
    bench.push({
      playerId: next.id,
      playerName: next.name,
      pos: next.pos,
      ability: derivedAbility(next),
      reason,
    });
  }
  return bench;
}

export function formationFit(club: Club, formation: Formation, xi: AssignedSlot[]): number {
  void formation;
  if (xi.length === 0) return 0;
  const base = xi.reduce((sum, slot) => sum + slot.score, 0) / xi.length;
  const naturals = xi.filter((slot) => slot.natural).length;
  const gaps = xi.filter((slot) => {
    const player = club.players.find((candidate) => candidate.id === slot.playerId);
    return player ? positionFactor(player, slot.pos) < 0.7 : true;
  }).length;
  return Math.round(base - gaps * 5.5 + naturals * 0.9);
}

export function slotRole(slot: AssignedSlot): Role {
  return ROLE_MAP[slot.roleId];
}
