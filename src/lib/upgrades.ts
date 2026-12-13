export type UpgradeId =
  | 'extra-orbs'
  | 'power-core'
  | 'crit-surge'
  | 'chain-arc'
  | 'pierce-shot'
  | 'blast-nova'
  | 'ricochet-amp'
  | 'rapid-fire';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  tagline: string;
  accent: string;
  maxStacks: number;
}

export const UPGRADE_CATALOG: UpgradeDef[] = [
  {
    id: 'extra-orbs',
    name: 'Orb Swarm (+2)',
    tagline: 'Add 2 more orbs to every fired volley.',
    accent: '#22D3EE',
    maxStacks: 8,
  },
  {
    id: 'power-core',
    name: 'Power Core (+1 DMG)',
    tagline: 'Every orb hit deals +1 base damage.',
    accent: '#F43F5E',
    maxStacks: 6,
  },
  {
    id: 'crit-surge',
    name: 'Crit Surge (+20% 2×)',
    tagline: '+20% chance for each hit to strike for double damage.',
    accent: '#FACC15',
    maxStacks: 4,
  },
  {
    id: 'chain-arc',
    name: 'Chain Lightning',
    tagline: 'Each orb impact zaps 1 adjacent block for 50% damage.',
    accent: '#38BDF8',
    maxStacks: 3,
  },
  {
    id: 'pierce-shot',
    name: 'Phase Pierce',
    tagline: 'Each orb’s first hit per launch pierces through without bouncing.',
    accent: '#A855F7',
    maxStacks: 2,
  },
  {
    id: 'blast-nova',
    name: 'Blast Nova',
    tagline: 'Shattered blocks explode, dealing +2 splash damage to neighbors.',
    accent: '#FB923C',
    maxStacks: 4,
  },
  {
    id: 'ricochet-amp',
    name: 'Ricochet Amp',
    tagline: 'Orbs gain +1 bonus damage after bouncing off 3+ walls.',
    accent: '#34D399',
    maxStacks: 3,
  },
  {
    id: 'rapid-fire',
    name: 'Hyper Volley',
    tagline: '+20% orb travel speed and tighter rapid-fire launch cadence.',
    accent: '#F472B6',
    maxStacks: 3,
  },
];

export function pickUpgradeDraft(
  owned: Partial<Record<UpgradeId, number>>,
  seed: number
): UpgradeDef[] {
  const eligible = UPGRADE_CATALOG.filter((u) => (owned[u.id] || 0) < u.maxStacks);
  const pool = eligible.length >= 3 ? [...eligible] : [...UPGRADE_CATALOG];
  let s = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = pool.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 3);
}
