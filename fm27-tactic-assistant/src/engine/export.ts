import type { Tactic } from '../types';

export function tacticToMarkdown(tactic: Tactic): string {
  const lines: string[] = [];
  lines.push(`# ${tactic.clubName} — ${tactic.formationName}`);
  lines.push('');
  lines.push(`Liga: ${tactic.league} · Passung: ${tactic.fitScore}/100 · Potential: ${tactic.potential}/100 · erstellt: ${new Date(tactic.createdAt).toLocaleString('de-DE')}`);
  lines.push('');
  lines.push('## Startelf');
  lines.push('');
  lines.push('| Pos | Spieler | Rolle | Aufgabe | Passung |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const slot of tactic.xi) {
    lines.push(`| ${slot.pos} | ${slot.playerName} | ${slot.roleName} | ${slot.duty} | ${slot.score} |`);
  }
  lines.push('');
  lines.push('## Bank');
  lines.push('');
  for (const entry of tactic.bench) {
    lines.push(`- ${entry.pos} · ${entry.playerName} (${entry.ability}) – ${entry.reason}`);
  }
  lines.push('');
  lines.push('## Team Instructions');
  lines.push('');
  lines.push(`- Mentality: **${tactic.instructions.mentality}**`);
  lines.push(`- In Possession: Width ${tactic.instructions.inPossession.width}, Passing ${tactic.instructions.inPossession.passingDirectness}, Tempo ${tactic.instructions.inPossession.tempo}`);
  if (tactic.instructions.inPossession.toggles.length > 0) {
    lines.push(`- In Possession (Schalter): ${tactic.instructions.inPossession.toggles.join(', ')}`);
  }
  lines.push(`- In Transition: ${tactic.instructions.inTransition.toggles.join(', ') || '–'}`);
  lines.push(`- Out of Possession: Line ${tactic.instructions.outOfPossession.defensiveLine}, Block ${tactic.instructions.outOfPossession.lineOfEngagement}, Press ${tactic.instructions.outOfPossession.triggerPress}`);
  if (tactic.instructions.outOfPossession.toggles.length > 0) {
    lines.push(`- Out of Possession (Schalter): ${tactic.instructions.outOfPossession.toggles.join(', ')}`);
  }
  if (tactic.instructions.playerInstructions.length > 0) {
    lines.push('');
    lines.push('## Player Instructions');
    lines.push('');
    for (const entry of tactic.instructions.playerInstructions) {
      lines.push(`- ${entry.playerName}: ${entry.instruction}`);
    }
  }
  lines.push('');
  lines.push('## Standards');
  lines.push('');
  lines.push(`- Ecken: ${tactic.instructions.setPieces.corners}`);
  lines.push(`- Freistöße: ${tactic.instructions.setPieces.freeKicks}`);
  lines.push(`- Elfmeter: ${tactic.instructions.setPieces.penalties}`);
  lines.push(`- Einwürfe: ${tactic.instructions.setPieces.longThrows}`);
  lines.push('');
  lines.push('## Begründung');
  lines.push('');
  for (const reason of tactic.rationale) lines.push(`- ${reason}`);
  if (tactic.warnings.length > 0) {
    lines.push('');
    lines.push('## Hinweise');
    lines.push('');
    for (const warning of tactic.warnings) lines.push(`- ${warning}`);
  }
  lines.push('');
  lines.push('## In FM27 übernehmen');
  lines.push('');
  lines.push('1. Im Spiel: Tactics → neue Taktik anlegen, Formation oben wählen.');
  lines.push('2. Rollen und Aufgaben je Position aus der Startelf-Tabelle setzen.');
  lines.push('3. Team Instructions aus dem Block oben übernehmen.');
  lines.push('4. Standards-Schützen im Reiter „Set Pieces" zuweisen.');
  lines.push('');
  return lines.join('\n');
}

export function tacticToJson(tactic: Tactic): string {
  return JSON.stringify(tactic, null, 2);
}

export function bundleToJson(tactics: Tactic[]): string {
  return JSON.stringify(
    {
      tool: 'FM27 Tactic Assistant',
      exportedAt: new Date().toISOString(),
      count: tactics.length,
      tactics,
    },
    null,
    2,
  );
}

export function downloadFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
