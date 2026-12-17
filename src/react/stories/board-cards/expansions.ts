/**
 * A set's expansion symbol, printed on the type line and tinted by the card's
 * rarity the way a real one is.
 *
 * Most are one glyph. The alchemical and astrological ones are text
 * presentation, so they take the tint; an emoji is drawn in its own colors and
 * ignores it, which is why the emoji are the occasional intruders here rather
 * than the whole bank. `marks` is for a symbol no font draws — closed paths in
 * a 100 x 100 box. A path with no `fill` takes `currentColor` and so tints
 * like a glyph; one that names a color keeps it, like an emoji.
 */
export interface Expansion {
  id: string;
  /** The set's name, as it would read on a checklist. */
  label: string;
  glyph?: string;
  marks?: Array<{ d: string; fill?: string }>;
  /** Lettering over the marks, for a mark that is mostly letters. Drawn in the
   *  same 100 x 100 box, centered on `x`. */
  letters?: Array<{ s: string; x: number; y: number; size: number; fill?: string }>;
}

/** Used only for ordinary nonlands when themes claim every regular set. */
export const UNMARKED_EXPANSION = { id: 'unmarked', label: 'Unmarked', glyph: '◇' };

export const EXPANSIONS: Expansion[] = [
  { id: 'core', label: 'Core', glyph: '◆' },
  { id: 'second-harvest', label: 'Second Harvest', glyph: '\u{1F346}' },
  { id: 'joint-filing', label: 'Joint Filing', glyph: '\u{1F587}\uFE0F' },
  { id: 'pilcrow', label: 'Pilcrow', glyph: '\u00B6' },
  {
    id: 'keep-dry',
    label: 'Keep Dry',
    // The shipping pictogram, tinting with the rarity like a glyph.
    marks: [
      { d: 'M 50 14 C 22 14 12 38 12 48 L 88 48 C 88 38 78 14 50 14 Z' },
      { d: 'M 46 48 L 54 48 L 54 82 C 54 90 40 90 40 82 L 48 82 L 48 48 Z' },
    ],
  },
  {
    id: 'flame-broiled',
    label: 'Flame Broiled',
    // Two bun halves around a patty, tinting with the rarity like a glyph.
    marks: [
      { d: 'M 12 44 C 12 18, 88 18, 88 44 L 12 44 Z' },
      { d: 'M 15 50 L 85 50 L 85 60 L 15 60 Z' },
      { d: 'M 12 66 L 88 66 C 88 90, 12 90, 12 66 Z' },
    ],
  },
  {
    id: 'this-way-out',
    label: 'This Way Out',
    // ISO 7010 E002. Keeps the green, because a running man that is not green
    // is not the sign — it is a man running.
    marks: [
      { d: 'M 2 18 L 98 18 L 98 82 L 2 82 Z', fill: '#00843d' },
      { d: 'M 34 26 A 8 8 0 1 0 50 26 A 8 8 0 1 0 34 26 Z', fill: '#ffffff' },
      { d: 'M 40 32 L 50 34 L 46 54 L 38 52 Z', fill: '#ffffff' },
      { d: 'M 46 54 L 58 68 L 52 74 L 38 58 Z', fill: '#ffffff' },
      { d: 'M 38 52 L 30 66 L 22 62 L 30 48 Z', fill: '#ffffff' },
      { d: 'M 48 36 L 62 42 L 59 49 L 45 43 Z', fill: '#ffffff' },
      { d: 'M 40 36 L 28 32 L 26 39 L 38 43 Z', fill: '#ffffff' },
      { d: 'M 70 26 L 92 26 L 92 74 L 70 74 L 70 67 L 85 67 L 85 33 L 70 33 Z', fill: '#ffffff' },
    ],
  },
  {
    id: 'combo-number-two',
    label: 'Combo Number Two',
    // A globe of one brand wearing the arches of another. Keeps both liveries,
    // because the whole joke is that you recognise each of them instantly.
    marks: [
      { d: 'M 8 50 A 42 42 0 0 1 92 50 C 80 41 66 44 50 47 C 33 50 20 45 8 50 Z', fill: '#e32934' },
      {
        d: 'M 8 50 C 20 45 33 50 50 47 C 66 44 80 41 92 50 C 80 55 66 60 50 58 C 33 56 20 56 8 50 Z',
        fill: '#f5f5f5',
      },
      { d: 'M 8 50 C 20 56 33 56 50 58 C 66 60 80 55 92 50 A 42 42 0 0 1 8 50 Z', fill: '#0f4d92' },
      {
        d: 'M 28 74 L 28 44 C 28 32 44 30 50 42 C 56 30 72 32 72 44 L 72 74 L 63 74 L 63 46 C 63 39 55 40 54 48 L 54 74 L 46 74 L 46 48 C 45 40 37 39 37 46 L 37 74 Z',
        fill: '#ffc72c',
      },
    ],
  },
  {
    id: 'mature-audiences',
    label: 'Mature Audiences',
    // The TV Parental Guidelines box. Black and white whatever the rarity, the
    // way it is on the corner of the screen for the first fifteen seconds.
    marks: [
      { d: 'M 10 18 L 90 18 L 90 82 L 10 82 Z', fill: '#101014' },
      { d: 'M 10 18 L 90 18 L 90 24 L 10 24 Z', fill: '#f2f2f2' },
      { d: 'M 16 48 L 84 48 L 84 52 L 16 52 Z', fill: '#f2f2f2' },
    ],
    letters: [
      { s: 'TV', x: 50, y: 45, size: 26, fill: '#f2f2f2' },
      { s: 'MA', x: 50, y: 75, size: 26, fill: '#f2f2f2' },
    ],
  },
  {
    id: 'special-hazard',
    label: 'Special Hazard',
    // NFPA 704, quadrant for quadrant: health, flammability, reactivity, and
    // the white square that says which way it reacts. It keeps its own colors,
    // so it is one of the intruders rather than a tinting sigil.
    marks: [
      { d: 'M 50 8 L 71 29 L 50 50 L 29 29 Z', fill: '#d8202a' },
      { d: 'M 29 29 L 50 50 L 29 71 L 8 50 Z', fill: '#1f5fbf' },
      { d: 'M 71 29 L 92 50 L 71 71 L 50 50 Z', fill: '#f2c318' },
      { d: 'M 50 50 L 71 71 L 50 92 L 29 71 Z', fill: '#f4f1e8' },
    ],
  },
  UNMARKED_EXPANSION,
];

export const EXPANSION_IDS = EXPANSIONS.map((e) => e.id);
