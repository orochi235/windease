import { describe, expect, it } from 'vitest';
import { describePackContract, runPack, sized } from '../test-utils/pack-contract.js';
import { shelfStrategy } from './shelf.js';

describePackContract(shelfStrategy);

describe('shelfStrategy', () => {
  it('puts the first item at the origin', () => {
    const r = runPack(shelfStrategy, [sized('a', 70, 30), sized('b', 20, 90)], { w: 400, h: 400 });
    expect(r.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 70, h: 30 });
  });

  it('fits and positions items inside padding on every edge', () => {
    const result = runPack(
      shelfStrategy,
      [sized('a', 44, 40), sized('b', 44, 40)],
      { w: 100, h: 100 },
      { padding: 4, gap: 4 },
    );
    expect(result.placements.get('a')).toMatchObject({ x: 4, y: 4 });
    expect(result.placements.get('b')).toMatchObject({ x: 52, y: 4 });
    expect(result.overflow).toBeUndefined();
  });

  it('probes withheld content at the natural width the shelf packed', () => {
    const card = {
      id: 'card',
      natural: { w: 180, h: 80 },
      hints: { preferredSize: { w: 100, h: 80 }, sizing: { h: 'content' as const } },
    };
    const result = runPack(shelfStrategy, [card], { w: 180, h: 60 }, { overflowMode: 'unplaced' });
    expect(result.unplaced).toEqual(['card']);
    expect(result.unplacedMeasureWidths?.get('card')).toBe(180);
  });

  it('wraps below the tallest item in the row when the next would cross the width', () => {
    const items = [sized('a', 150, 60), sized('b', 150, 90), sized('c', 150, 40)];
    const r = runPack(shelfStrategy, items, { w: 320, h: 500 }, { gap: 10 });
    expect(r.placements.get('b')).toMatchObject({ x: 160, y: 0 });
    expect(r.placements.get('c')).toMatchObject({ x: 0, y: 100 });
  });

  it('keeps an item that ends exactly at the width on the row', () => {
    const items = [sized('a', 100, 10), sized('b', 100, 10), sized('c', 100, 10)];
    const r = runPack(shelfStrategy, items, { w: 300, h: 100 });
    expect([...r.placements.values()].map((p) => [p.x, p.y])).toEqual([
      [0, 0],
      [100, 0],
      [200, 0],
    ]);
  });

  it('declares its config keys so a typo is reported, not silently defaulted', () => {
    expect(Object.keys(shelfStrategy.configSpec ?? {})).toEqual([
      'gap',
      'padding',
      'sort',
      'rotate',
      'overflowMode',
      'pocket',
    ]);
  });

  describe('rotate', () => {
    const turn = { rotate: true };

    it('uses the remaining width when a box fits only turned on a scrolling shelf', () => {
      const items = [sized('a', 30, 30), sized('b', 120, 60)];
      const result = runPack(shelfStrategy, items, { w: 100, h: 200 }, turn);
      expect(result.placements.get('b')).toMatchObject({ x: 30, y: 0, w: 60, h: 120 });
      expect(result.channels?.get('b')).toEqual({ rotation: 90 });
    });

    it('starts a row with the item upright when upright fits', () => {
      const r = runPack(shelfStrategy, [sized('a', 50, 100)], { w: 400, h: 400 }, turn);
      expect(r.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 50, h: 100 });
      expect(r.channels?.get('a')).toEqual({ rotation: 0 });
    });

    it('turns an item that would raise the row when turned it fits under it', () => {
      const items = [sized('a', 100, 100), sized('b', 30, 150)];
      const r = runPack(shelfStrategy, items, { w: 400, h: 400 }, turn);
      expect(r.placements.get('b')).toEqual({ x: 100, y: 0, z: 0, w: 150, h: 30 });
    });

    it('of two ways that both fit under the row, takes the narrower', () => {
      const items = [sized('a', 200, 100), sized('b', 80, 40)];
      const r = runPack(shelfStrategy, items, { w: 400, h: 400 }, turn);
      expect(r.placements.get('b')).toMatchObject({ x: 200, w: 40, h: 80 });
    });

    it('raises the row with an item upright rather than turned', () => {
      const items = [sized('a', 100, 50), sized('b', 100, 80)];
      const r = runPack(shelfStrategy, items, { w: 400, h: 400 }, turn);
      expect(r.placements.get('b')).toEqual({ x: 100, y: 0, z: 0, w: 100, h: 80 });
    });

    it('turns an item when raising the current row is its only bounded fit', () => {
      const r = runPack(
        shelfStrategy,
        [sized('a', 60, 30), sized('b', 55, 35)],
        { w: 100, h: 60 },
        { ...turn, overflowMode: 'unplaced' },
      );
      expect(r.placements.get('b')).toEqual({ x: 60, y: 0, z: 0, w: 35, h: 55 });
    });

    it('starts a taller bounded bin’s next shelf upright before raising a shelf by turning', () => {
      const r = runPack(
        shelfStrategy,
        [sized('a', 60, 30), sized('b', 55, 35)],
        { w: 100, h: 100 },
        { ...turn, overflowMode: 'unplaced' },
      );
      expect(r.placements.get('b')).toEqual({ x: 0, y: 30, z: 0, w: 55, h: 35 });
    });

    it('turns an item to finish a row it would otherwise wrap from', () => {
      const items = [sized('a', 300, 150), sized('b', 120, 60)];
      const r = runPack(shelfStrategy, items, { w: 400, h: 400 }, turn);
      expect(r.placements.get('b')).toEqual({ x: 300, y: 0, z: 0, w: 60, h: 120 });
    });
  });
});

it.each([
  [{ w: 16, h: 100 }, { w: 72 }],
  [{ w: 100, h: 16 }, { h: 72 }],
  [{ w: 100, h: 60 }, { h: 28 }],
])('reports both paddings in the overflow for %j', (viewport, overflow) => {
  const result = runPack(shelfStrategy, [sized('a', 40, 40)], viewport, { padding: 24 });
  expect(result.overflow).toMatchObject(overflow);
});
