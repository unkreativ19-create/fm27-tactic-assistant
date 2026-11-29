import type { Mentality, Tactic, TeamInstructions, VariantId } from '../types';

export interface VariantDefinition {
  id: VariantId;
  label: string;
  description: string;
  mentality: Mentality;
  width: string;
  passing: string;
  tempo: string;
  line: string;
  block: string;
  press: string;
  possessionToggles: string[];
  oopToggles: string[];
  transition: string[];
}

export const VARIANTS: VariantDefinition[] = [
  {
    id: 'offensive',
    label: 'Offensiv',
    description: 'Gegner überrennen, hohe Linie, viele Angriffsrollen.',
    mentality: 'Attacking', width: 'Fairly Wide', passing: 'Standard', tempo: 'Higher',
    line: 'Higher', block: 'High Press', press: 'Much More Often',
    possessionToggles: ['Overlap Left', 'Overlap Right', 'Pass Into Space', 'Work Ball Into Box'],
    oopToggles: ['Offside Trap', 'Prevent Short GK Distribution'],
    transition: ['Counter-Press'],
  },
  {
    id: 'controlled',
    label: 'Kontrolliert',
    description: 'Ballbesitz dominieren, geduldig auf Lücken warten.',
    mentality: 'Positive', width: 'Balanced', passing: 'Shorter', tempo: 'Lower',
    line: 'Standard', block: 'Mid Block', press: 'More Often',
    possessionToggles: ['Play Out of Defence', 'Work Ball Into Box'],
    oopToggles: [],
    transition: ['Counter-Press'],
  },
  {
    id: 'counter',
    label: 'Konter',
    description: 'Tief stehen, Ballgewinne sofort in die Tiefe spielen.',
    mentality: 'Cautious', width: 'Balanced', passing: 'More Direct', tempo: 'Higher',
    line: 'Lower', block: 'Low Block', press: 'Standard',
    possessionToggles: ['Pass Into Space', 'Hit Early Crosses'],
    oopToggles: ['Drop Off'],
    transition: ['Counter', 'Regroup'],
  },
  {
    id: 'defensive',
    label: 'Defensiv',
    description: 'Ergebnis halten, Räume schließen, kein Risiko.',
    mentality: 'Defensive', width: 'Fairly Narrow', passing: 'Standard', tempo: 'Lower',
    line: 'Lower', block: 'Low Block', press: 'Less Often',
    possessionToggles: [],
    oopToggles: ['Drop Off', 'Trap Outside'],
    transition: ['Regroup'],
  },
  {
    id: 'underdog',
    label: 'Außenseiter',
    description: 'Gegen stärkere Gegner kompakt bleiben und Nadelstiche setzen.',
    mentality: 'Cautious', width: 'Fairly Narrow', passing: 'More Direct', tempo: 'Standard',
    line: 'Lower', block: 'Mid Block', press: 'Standard',
    possessionToggles: ['Pass Into Space', 'Hit Early Crosses'],
    oopToggles: ['Drop Off', 'Trap Outside'],
    transition: ['Counter', 'Regroup'],
  },
  {
    id: 'allin',
    label: 'All-in',
    description: 'Ein Tor muss her: alles nach vorn, Risiko akzeptiert.',
    mentality: 'Attacking', width: 'Fairly Wide', passing: 'More Direct', tempo: 'Higher',
    line: 'Higher', block: 'High Press', press: 'Much More Often',
    possessionToggles: ['Overlap Left', 'Overlap Right', 'Pass Into Space', 'Hit Early Crosses', 'Work Ball Into Box'],
    oopToggles: ['Offside Trap'],
    transition: ['Counter-Press'],
  },
];

const dedupe = (values: string[]) => Array.from(new Set(values));

export function applyVariant(tactic: Tactic, variantId: VariantId): Tactic {
  const definition = VARIANTS.find((entry) => entry.id === variantId);
  if (!definition) return tactic;

  const base = tactic.instructions;
  const instructions: TeamInstructions = {
    ...base,
    mentality: definition.mentality,
    inPossession: {
      width: definition.width,
      passingDirectness: definition.passing,
      tempo: definition.tempo,
      toggles: dedupe(definition.possessionToggles),
    },
    inTransition: { toggles: dedupe(definition.transition) },
    outOfPossession: {
      defensiveLine: definition.line,
      lineOfEngagement: definition.block,
      triggerPress: definition.press,
      toggles: dedupe(definition.oopToggles),
    },
    setPieces: { ...base.setPieces },
    playerInstructions: base.playerInstructions.map((entry) => ({ ...entry })),
  };

  return { ...tactic, instructions };
}

export function buildVariants(tactic: Tactic): { id: VariantId; label: string; tactic: Tactic }[] {
  return VARIANTS.map((definition) => ({
    id: definition.id,
    label: definition.label,
    tactic: applyVariant(tactic, definition.id),
  }));
}
