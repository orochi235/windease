import { describe, expect, it, vi } from 'vitest';
import { pathBounds } from '../path-bounds.js';
import { MOTIFS, motifFor, motifGroundOffset } from './board-art.js';
import { rulesFor, unitRule } from './board-cards/card.js';
import { UNMARKED_EXPANSION } from './board-cards/expansions.js';
import * as generators from './board-cards/generators.js';
import { kindOfNonLand, typeLineFor } from './board-cards/generators.js';
import { cardPool, MANA_TYPES } from './board-cards/index.js';
import { THEMES } from './board-cards/themes/index.js';
import { DAD_JOKES } from './board-cards/themes/people.js';
import { COOKOUT, DEPARTURES, MARGINALIA, UNDER_THE_SINK } from './board-cards/themes/things.js';
import { SPELL_LINES, TYPES } from './board-cards/words.js';

describe('the duel board card pool', () => {
  it('assigns a single draw to the normalized nonland weights', () => {
    const kinds = Array.from({ length: 68 }, (_, index) => kindOfNonLand(() => (index + 0.5) / 68));
    const counts = new Map<string, number>();
    for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    expect(Object.fromEntries(counts)).toEqual({
      unit: 28,
      artifact: 16,
      enchantment: 10,
      aura: 8,
      spell: 6,
    });
  });

  it('keeps the seeded pool when the displayed mana types are reordered', () => {
    const before = cardPool(30);
    const displayOrder = [...MANA_TYPES];
    try {
      MANA_TYPES.sort();
      expect(MANA_TYPES).not.toEqual(displayOrder);
      expect(cardPool(30)).toEqual(before);
    } finally {
      MANA_TYPES.splice(0, MANA_TYPES.length, ...displayOrder);
    }
  });

  it('preserves the size of a small pool and apportions later theme runs', () => {
    const cards = cardPool(30);
    expect(cards).toHaveLength(30);
    expect(cards.filter((card) => !card.land && card.expansion === 'joint-filing')).toHaveLength(2);
  });

  it('reuses a card’s printed identity for every copy in the same set', () => {
    const first = new Map<string, object>();
    let copies = 0;
    for (const { id: _id, foil: _foil, ...card } of cardPool(1_200)) {
      const key = `${card.expansion}:${card.name}`;
      if (first.has(key)) {
        expect(card).toEqual(first.get(key));
        copies++;
      } else {
        first.set(key, card);
      }
    }
    expect(copies).toBeGreaterThan(0);
  });

  it('uses the core set for ordinary nonlands and shows how themed auras are played', () => {
    const cards = cardPool();
    const coreCards = cards.filter((card) => !card.land && card.expansion === 'core');
    expect(coreCards).toHaveLength(13);
    const themedAuras = cards.filter((card) => card.kind === 'aura' && card.expansion !== 'core');
    expect(themedAuras.length).toBeGreaterThan(0);
    for (const aura of themedAuras) {
      expect(aura.type).toMatch(/^Aura — /);
      expect(aura.text).toMatch(/^Attach to a unit you control\./);
    }
  });

  it('prints the rules and kind that Core cards use on the board', () => {
    const cards = cardPool(1200);
    const coreAuras = cards.filter((card) => card.kind === 'aura' && card.expansion === 'core');
    expect(coreAuras.length).toBeGreaterThan(0);
    for (const aura of coreAuras) {
      expect(aura.type).toBe('Aura');
      expect(aura.text).toMatch(/^Attach to a unit you control\./);
    }
    for (const land of cards.filter((card) => card.kind === 'land')) {
      expect(land.text).toMatch(/^Turn for one\./);
      expect(land.text).not.toMatch(/yield|damage|block|upkeep|draw a card/i);
    }
    const coreUnits = cards.filter((card) => card.kind === 'unit' && card.expansion === 'core');
    const coreSpells = cards.filter((card) => card.kind === 'spell' && card.expansion === 'core');
    expect(coreSpells.length).toBeGreaterThan(0);
    expect(coreSpells.every((card) => SPELL_LINES.includes(card.text))).toBe(true);
    expect(cards.some((card) => /pay one to lime/i.test(card.text))).toBe(false);
    const sentinel = (TYPES.indexOf('Artifact Sentinel') + 0.5) / TYPES.length;
    expect(typeLineFor(() => sentinel, 'unit')).toBe('Unit — Artifact Sentinel');
    for (const unit of coreUnits) expect(unit.type).toMatch(/^Unit — /);
  });

  it('reserves an expansion as soon as a live theme claims it', () => {
    const names = ['First', 'Second', 'Third', 'Fourth', 'Fifth'].map((n) => `${n} Core Printing`);
    THEMES.push({
      id: 'new-core',
      expansion: 'core',
      share: 0.01,
      names,
      types: ['Fixture'],
      lines: [],
    });
    try {
      const nonlands = cardPool(1000).filter(({ land }) => !land);
      const core = nonlands.filter(({ expansion }) => expansion === 'core');
      expect(core).toHaveLength(10);
      expect(core.every((card) => names.includes(card.name))).toBe(true);
      expect(nonlands.filter(({ expansion }) => expansion === UNMARKED_EXPANSION.id)).toHaveLength(
        30,
      );
    } finally {
      THEMES.pop();
    }
  });

  it('rejects theme runs that would overfill the deal', () => {
    const theme = THEMES[0]!;
    THEMES.push({ ...theme, share: 0.05 });
    try {
      expect(() => cardPool()).toThrow('Land and theme shares exceed the card pool');
    } finally {
      THEMES.pop();
    }
  });

  it('keeps drafted kinds available across repeated themed names', () => {
    const cards = cardPool(1200, 0).filter(
      (card) => card.expansion === DAD_JOKES.expansion && !card.land,
    );
    expect(new Set(cards.map((card) => card.kind))).toEqual(
      new Set(['unit', 'artifact', 'enchantment', 'aura', 'spell']),
    );
  });

  it('keeps each slot’s dealt kind through themed and ordinary printing reuse', () => {
    const dealt: string[] = [];
    const original = generators.kindOfNonLand;
    const deal = vi.spyOn(generators, 'kindOfNonLand').mockImplementation((random) => {
      const kind = original(random);
      dealt.push(kind);
      return kind;
    });
    try {
      const cards = cardPool(12_000, 0);
      expect(cards.filter((card) => !card.land).map((card) => card.kind)).toEqual(dealt);
    } finally {
      deal.mockRestore();
    }
  });

  it('prints ongoing rules on permanents and self-combat rules on units', () => {
    const cards = cardPool(1200);
    const ongoing =
      /^(?:While this is on the table|Its controller|Sacrifice a beverage:|Exile this\. Return it|Exile the record collection|Whenever this is revised|Tap:)/;
    const oneShot =
      /^(?:Divide your permanents into two piles|Destroy target permanent\. Destroy the surface)/;
    const selfCombat =
      /^(?:Gets [+-]\d+\/[+-]\d+|Cannot block|Cannot be blocked|Blocks only)|\bthis gets [+-]\d+\/[+-]\d+/i;

    expect(cards.some((card) => card.kind !== 'spell' && ongoing.test(card.text))).toBe(true);
    expect(cards.some((card) => card.kind === 'unit' && selfCombat.test(card.text))).toBe(true);
    for (const card of cards) {
      const rules = card.text.replace(/^Attach to a unit you control\. /, '');
      if (card.kind === 'spell') expect(rules).not.toMatch(ongoing);
      if (card.kind !== 'unit') expect(rules).not.toMatch(selfCombat);
      if (card.kind !== 'spell') expect(rules).not.toMatch(oneShot);
      if (card.kind === 'aura') expect(rules).not.toMatch(/^Tap:/);
      expect(rules).not.toContain('all permanents get -0/-1');
    }
  });

  it.each([
    [DAD_JOKES, /untap/i, 2],
    [COOKOUT, /untap|turn it/i, 2],
  ] as const)('keeps turn effects on cards with a turn action in $id', (theme, effect, count) => {
    for (const kind of ['unit', 'artifact', 'enchantment', 'land'] as const) {
      expect(rulesFor(theme.lines, kind).filter((rule) => effect.test(rule))).toHaveLength(count);
    }
    for (const kind of ['aura', 'spell'] as const) {
      expect(rulesFor(theme.lines, kind).filter((rule) => effect.test(rule))).toEqual([]);
    }
  });

  it.each([
    [MARGINALIA, /^(?:Its controller has read|Return this to its author)/, 2],
    [DEPARTURES, /^(?:Return this to its owner|Exile this)/, 2],
    [UNDER_THE_SINK, /^Do not combine this/, 1],
  ] as const)(
    'keeps ongoing and self-removal rules off one-shot spells in $id',
    (theme, effect, count) => {
      expect(rulesFor(theme.lines, 'spell').filter((rule) => effect.test(rule))).toEqual([]);
      expect(rulesFor(theme.lines, 'unit').filter((rule) => effect.test(rule))).toHaveLength(count);
    },
  );

  it('keeps ongoing subtypes available only to permanents', () => {
    for (const theme of THEMES) {
      const spellTypes = rulesFor(theme.types, 'spell');
      expect(spellTypes.length).toBeGreaterThan(0);
      expect(spellTypes.join(' ')).not.toMatch(/ongoing/i);
    }
    expect(THEMES.flatMap((theme) => rulesFor(theme.types, 'unit'))).toContain('Effect — Ongoing');
  });

  it.each(THEMES)('keeps controller and arrival rules off spells in $id', (theme) => {
    for (const rule of rulesFor(theme.lines, 'spell')) {
      expect(rule).not.toMatch(/\bits controller\b|\bwhen(?:ever)? this (?:enters|arrives)\b/i);
    }
  });

  it('uses the general spell bank if a themed run has no rule the spell can use', () => {
    const theme = THEMES.find(({ id }) => id === 'dad-jokes')!;
    const lines = theme.lines;
    try {
      theme.lines = [unitRule('Gets +1/+1 when another groaner enters.')];
      const spells = cardPool(1200).filter(
        (card) => card.kind === 'spell' && card.expansion === theme.expansion,
      );
      expect(spells.length).toBeGreaterThan(0);
      expect(spells.every((card) => SPELL_LINES.includes(card.text))).toBe(true);
    } finally {
      theme.lines = lines;
    }
  });

  it('leaves price and mana adjustments out of generated rules copy', () => {
    const cards = cardPool(2000);
    for (const card of cards) {
      expect(card.text).not.toMatch(/\bcosts? [^.]*\b(?:less|more)\b/i);
      if (!card.land) expect(card.text).not.toMatch(/\b(?:taps? for|turns? for one extra)\b/i);
    }
  });

  it('uses regular English plurals in its generated names', () => {
    const names = Array.from({ length: 8 }, (_, i) => cardPool(1000, i)).flatMap((cards) =>
      cards.map((card) => card.name),
    );
    expect(names.some((name) => /of (Reliquaries|Aegises)$/.test(name))).toBe(true);
    expect(names.some((name) => /of (Reliquarys|Aegiss)$/.test(name))).toBe(false);
  });
});

describe('board artwork', () => {
  it('grounds every silhouette at the bottom of its art box', () => {
    for (const [name, motif] of Object.entries(MOTIFS)) {
      const bottom = Math.max(
        ...motif.ink.map((path) => {
          const bounds = pathBounds(path);
          return bounds ? bounds.y + bounds.h : -Infinity;
        }),
      );
      expect(bottom + motifGroundOffset(motif), name).toBeCloseTo(100);
    }
  });

  it('matches the first noun and prefers a longer noun at the same position', () => {
    expect(motifFor('Egg Cup of Revenants', '', false)).toBe(MOTIFS.eggcup);
    expect(motifFor('Egg Cup of Reliquaries', '', false)).toBe(MOTIFS.eggcup);
    expect(motifFor('Artifact Sentinel', '', false)).toBe(MOTIFS.golem);
  });

  it('recognizes plural nouns and the themed ring', () => {
    expect(motifFor('Unlit Reliquaries', '', false)).toBe(MOTIFS.reliquary);
    expect(motifFor('Collective of Effigies', '', false)).toBe(MOTIFS.effigy);
    expect(motifFor('Gilded Ossuaries', '', false)).toBe(MOTIFS.ossuary);
    expect(motifFor('The Unbroken Ring', '', false)).toBe(MOTIFS.ring);
  });

  it('recognizes standalone household nouns in themed card names', () => {
    expect(motifFor('The Unlabeled Bottle', '', false)).toBe(MOTIFS.bottle);
    expect(motifFor('Half A Bottle Of Something', '', false)).toBe(MOTIFS.bottle);
    expect(motifFor('A Bucket Under The Leak', '', false)).toBe(MOTIFS.bucket);
    expect(motifFor('Boxes In The Hall', '', false)).toBe(MOTIFS.box);
    expect(motifFor('Wafer Of The Blue Box', '', false)).toBe(MOTIFS.box);
    expect(motifFor('Keys, Found At Last', '', false)).toBe(MOTIFS.key);
    expect(motifFor('A Towel From The Boot', '', false)).toBe(MOTIFS.cloth);
    expect(motifFor('The Door Held Open', '', false)).toBe(MOTIFS.door);
    expect(motifFor('Hose Down The Patio', '', false)).toBe(MOTIFS.cord);
  });
});
