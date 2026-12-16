/**
 * The card pool for the duel board story: a few hundred cards generated from a
 * name grammar and a line pool, deterministically, so the board looks the same
 * on every render and in every screenshot.
 *
 * A generator rather than a list because a list of three hundred cards is three
 * hundred things to keep in step with the `Card` shape. Nothing here is anyone's
 * property: the words are ordinary demonyms, household objects and invented
 * fantasy terms, deliberately colliding.
 */

export type Rarity = 'common' | 'uncommon' | 'rare' | 'mythic';

/**
 * What a card is, which decides where it may be played. `aura` is the one that
 * does not go to a band at all: it attaches to a unit already on the table.
 */
export type CardKind = 'land' | 'unit' | 'artifact' | 'enchantment' | 'aura' | 'spell';

/** Most lines are flavor; some assume their card stays in play or can fight. */
export type RuleLine =
  | string
  | { text: string; requires: 'permanent' | 'unit' | 'tappable' | 'spell' };

export const permanentRule = (text: string): RuleLine => ({ text, requires: 'permanent' });
export const unitRule = (text: string): RuleLine => ({ text, requires: 'unit' });
export const tapRule = (text: string): RuleLine => ({ text, requires: 'tappable' });
export const spellRule = (text: string): RuleLine => ({ text, requires: 'spell' });

export function rulesFor(lines: readonly RuleLine[], kind: CardKind): string[] {
  return lines.flatMap((line) => {
    if (typeof line === 'string') return [line];
    switch (line.requires) {
      case 'unit':
        return kind === 'unit' ? [line.text] : [];
      case 'permanent':
        return kind !== 'spell' ? [line.text] : [];
      case 'tappable':
        return kind === 'unit' || kind === 'artifact' || kind === 'land' ? [line.text] : [];
      default:
        return kind === 'spell' ? [line.text] : [];
    }
  });
}

/**
 * The set's eight mana types. No two of them are the same kind of thing — a
 * suit, a country, an allium, a fuel, a silence, an insect, a feeling and an
 * absence — which is the joke, and also why nobody has ever agreed on the
 * order to print them in. `frame` is the card border it takes, `panel` the tint under its
 * text, `ink` the color its art is drawn in.
 */
export const MANA = {
  clubs: { label: 'Clubs', glyph: '♣', frame: '#2b2f33', panel: '#d9dcd8', ink: '#15181b' },
  america: { label: 'America', glyph: '★', frame: '#2f4570', panel: '#dfe3ee', ink: '#8c2b33' },
  garlic: { label: 'Garlic', glyph: '✿', frame: '#7a6f86', panel: '#efe9dd', ink: '#584a63' },
  peat: { label: 'Peat', glyph: '●', frame: '#4a3a29', panel: '#e3d9c6', ink: '#2c2015' },
  hush: { label: 'Hush', glyph: '◐', frame: '#5d5f72', panel: '#dfe0e6', ink: '#3b3d4d' },
  bees: { label: 'Bees', glyph: '⬣', frame: '#8a6a1c', panel: '#f0e4c2', ink: '#3b2c08' },
  love: { label: 'Love', glyph: '♥', frame: '#8c2f4a', panel: '#f2dde3', ink: '#5e1a2e' },
  /** Not a color at all. A Hole card is printed with one punched through it,
   *  and you pay for it with what you can see of the table underneath. */
  hole: { label: 'Hole', glyph: '○', frame: '#6e6a63', panel: '#e2e0da', ink: '#3a3833' },
} as const;

export type Mana = keyof typeof MANA;
export const MANA_TYPES = Object.keys(MANA) as Mana[];

export interface PoolCard {
  id: string;
  name: string;
  kind: CardKind;
  /** `kind === 'land'`, kept as its own field because almost everything that
   *  reads a card asks this one question. */
  land: boolean;
  mana: Mana;
  /** Empty for anything without a fight in it. */
  power: string;
  /** What it costs to play. Zero for a land, which is the thing you play to
   *  afford the rest. */
  cost: number;
  type: string;
  text: string;
  rarity: Rarity;
  /** Which set it was printed in — an `EXPANSIONS` id. */
  expansion: string;
  foil: boolean;
  hue: number;
}
