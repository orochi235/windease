import { type CardKind, type Rarity, rulesFor } from './card.js';
import {
  ABSURD_LINES,
  AURA_LINES,
  CITY_LANDS,
  DEMONYMS,
  ENCHANT_LINES,
  FANTASY_ADJ,
  FANTASY_NOUN,
  FARM_LINES,
  HOUSEHOLD,
  LAND_FLAVOR_LINES,
  LAND_NAMES,
  MUNDANE_LINES,
  SPELL_LINES,
  TYPES,
} from './words.js';

/** Deterministic PRNG, so the pool is a pure function of its seed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RARITIES: Rarity[] = [
  'common',
  'common',
  'common',
  'uncommon',
  'uncommon',
  'rare',
  'mythic',
];

export const pick = <T>(r: () => number, xs: T[]): T => xs[Math.floor(r() * xs.length)]!;

export function pluralizeNoun(noun: string): string {
  if (/[^aeiou]y$/i.test(noun)) return `${noun.slice(0, -1)}ies`;
  return /(?:s|sh|ch|x|z)$/i.test(noun) ? `${noun}es` : `${noun}s`;
}

export function fantasyPlural(r: () => number): string {
  return pluralizeNoun(pick(r, FANTASY_NOUN));
}

/** Five name shapes, each putting the ordinary next to the invented. */
export function nameOf(r: () => number): string {
  switch (Math.floor(r() * 5)) {
    case 0:
      return `${pick(r, DEMONYMS)} ${pick(r, HOUSEHOLD)}`;
    case 1:
      return `${pick(r, FANTASY_ADJ)} ${pick(r, HOUSEHOLD)}`;
    case 2:
      return `${pick(r, HOUSEHOLD)} of ${fantasyPlural(r)}`;
    case 3:
      return `${pick(r, DEMONYMS)} ${pick(r, FANTASY_NOUN)}`;
    default:
      return `${pick(r, FANTASY_ADJ)} ${pick(r, DEMONYMS)} ${pick(r, HOUSEHOLD)}`;
  }
}

function textOf(r: () => number, kind: CardKind): string {
  const roll = r();
  if (kind === 'spell') return pick(r, SPELL_LINES);
  const bank = roll < 0.4 ? FARM_LINES : roll < 0.72 ? MUNDANE_LINES : ABSURD_LINES;
  return pick(r, rulesFor(bank, kind));
}

/** How often each kind comes up, cumulative. Lands are a third of the deck
 *  because nothing else can be played without them. */
export const KIND_WEIGHTS: Array<[CardKind, number]> = [
  ['land', 0.32],
  ['unit', 0.6],
  ['artifact', 0.76],
  ['enchantment', 0.86],
  ['aura', 0.94],
  ['spell', 1],
];

export function kindOf(r: () => number): CardKind {
  const roll = r();
  for (const [kind, upto] of KIND_WEIGHTS) if (roll < upto) return kind;
  return 'spell';
}

/** The same weights with `land` taken out and the rest renormalized, for a
 *  themed card: a land is a place, and none of the runs are about places. */
export function kindOfNonLand(r: () => number): CardKind {
  const landShare = KIND_WEIGHTS[0]![1];
  return kindOf(() => landShare + r() * (1 - landShare));
}

/** An artifact is a household object with a demonym or a portent on it, which
 *  is the whole reason the household list is as long as it is. */
export function artifactName(r: () => number): string {
  return r() < 0.5
    ? `${pick(r, DEMONYMS)} ${pick(r, HOUSEHOLD)}`
    : `${pick(r, FANTASY_ADJ)} ${pick(r, HOUSEHOLD)}`;
}

/** Enchantments, auras and one-shots lean on the invented half of the bank. */
export function spellName(r: () => number): string {
  switch (Math.floor(r() * 3)) {
    case 0:
      return `${pick(r, FANTASY_ADJ)} ${pick(r, FANTASY_NOUN)}`;
    case 1:
      return `${pick(r, HOUSEHOLD)} of ${fantasyPlural(r)}`;
    default:
      return `${pick(r, DEMONYMS)} ${pick(r, FANTASY_NOUN)}`;
  }
}

export function nameFor(r: () => number, kind: CardKind): string {
  if (kind === 'land') return r() < 0.2 ? pick(r, CITY_LANDS) : pick(r, LAND_NAMES);
  if (kind === 'artifact') return artifactName(r);
  if (kind === 'unit') return nameOf(r);
  return spellName(r);
}

export const KIND_LABEL: Record<CardKind, string> = {
  land: 'Land',
  unit: 'Unit',
  artifact: 'Artifact',
  enchantment: 'Enchantment',
  aura: 'Aura',
  spell: 'Spell',
};

export function typeLineFor(r: () => number, kind: CardKind): string {
  switch (kind) {
    case 'land':
      return 'Land';
    case 'unit':
      return `Unit — ${pick(r, TYPES)}`;
    case 'artifact':
      return r() < 0.3 ? 'Artifact — Fixture' : 'Artifact';
    case 'enchantment':
      return 'Enchantment';
    case 'aura':
      return KIND_LABEL.aura;
    default:
      return r() < 0.5 ? 'Sorcery' : 'Instant';
  }
}

export function textFor(r: () => number, kind: CardKind): string {
  switch (kind) {
    case 'land':
      return `Turn for one. ${pick(r, LAND_FLAVOR_LINES)}`;
    case 'aura':
      return pick(r, AURA_LINES);
    case 'enchantment':
      return pick(r, ENCHANT_LINES);
    case 'artifact':
      return pick(r, rulesFor(r() < 0.6 ? MUNDANE_LINES : ABSURD_LINES, kind));
    default:
      return textOf(r, kind);
  }
}
