import { describe, expect, it } from 'vitest';
import { MOTIFS, motifFor } from './board-art.js';
import { cardPool } from './board-cards/index.js';

describe('the duel board card pool', () => {
  it('preserves the size of a small pool and apportions later theme runs', () => {
    const cards = cardPool(30);
    expect(cards).toHaveLength(30);
    expect(cards.filter((card) => !card.land && card.expansion === 'joint-filing')).toHaveLength(2);
  });

  it('uses the core set for ordinary nonlands and shows how themed auras are played', () => {
    const cards = cardPool();
    const coreCards = cards.filter((card) => !card.land && card.expansion === 'core');
    expect(coreCards).toHaveLength(13);
    const themedAuras = cards.filter((card) => card.kind === 'aura' && card.expansion !== 'core');
    expect(themedAuras.length).toBeGreaterThan(0);
    for (const aura of themedAuras) {
      expect(aura.type).toMatch(/^Aura — /);
      expect(aura.text).toMatch(/^Attach to a unit\./);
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
});
