import { describe, expect, it } from 'vitest';
import { describePackContract, runPack, sized } from '../test-utils/pack-contract.js';
import { shelfStrategy } from './shelf.js';
import { skylineStrategy } from './skyline.js';

describePackContract(skylineStrategy);

describe('skylineStrategy', () => {
  it('reports a withheld text pane’s wrapping width so its shorter measurement can place it', () => {
    const lead = sized('lead', 100, 100);
    const card = {
      id: 'card',
      hints: { preferredSize: { w: 100, h: 120 }, sizing: { h: 'content' as const } },
    };
    const container = { w: 300, h: 100 };
    const options = { overflowMode: 'unplaced' };
    const initial = runPack(skylineStrategy, [lead, card], container, options);
    expect(initial.unplaced).toEqual(['card']);
    expect(initial.unplacedMeasureWidths?.get('card')).toBe(100);
    const measured = { ...card, natural: { w: 100, h: 60 } };
    expect(
      runPack(skylineStrategy, [lead, measured], container, options).placements.get('card'),
    ).toMatchObject({ x: 100, y: 0, w: 100, h: 60 });
  });

  it('fits a box flush beside a fractional skyline edge', () => {
    const items = [
      sized('a', 100.1, 20),
      sized('b', 20.1, 20),
      sized('tower', 79.8, 100),
      sized('flush', 120.2, 20),
    ];
    const result = runPack(
      skylineStrategy,
      items,
      { w: 200, h: 100 },
      { overflowMode: 'unplaced' },
    );
    expect(result.placements.get('flush')).toMatchObject({ x: 0, y: 20 });
    expect(result.unplaced).toBeUndefined();
  });

  it('withholds a run of wide sprites that cannot fit over the outline', () => {
    const towers = Array.from({ length: 1000 }, (_, i) => sized(String(i), 1, 1000 - i));
    const wide = Array.from({ length: 1000 }, (_, i) => sized(`wide-${i}`, 500, 1000));
    const result = runPack(
      skylineStrategy,
      [...towers, ...wide],
      { w: 1000, h: 1000 },
      { overflowMode: 'unplaced' },
    );
    expect(result.placements.size).toBe(towers.length);
    expect(result.unplaced).toEqual(wide.map(({ id }) => id));
  });

  it('omits subpixel shelf sprites from focus visibility', () => {
    expect(
      shelfStrategy.shownChildren?.({
        items: [sized('tiny', 0.5, 20), sized('large', 30, 30)],
        options: {},
        container: { w: 100, h: 100 },
        state: undefined,
      }),
    ).toEqual(['large']);
  });

  it('puts the first item at the origin and the next beside it', () => {
    const r = runPack(skylineStrategy, [sized('a', 50, 50), sized('b', 50, 50)], {
      w: 100,
      h: 100,
    });
    expect(r.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 50, h: 50 });
    expect(r.placements.get('b')).toMatchObject({ x: 50, y: 0 });
  });

  it('drops a small item into the space beside a tall one that a shelf leaves empty', () => {
    const items = [sized('tall', 60, 100), sized('b', 40, 20), sized('c', 40, 20)];
    const container = { w: 100, h: 1000 };
    const skyline = runPack(skylineStrategy, items, container).placements.get('c')!;
    const shelf = runPack(shelfStrategy, items, container).placements.get('c')!;
    expect(skyline).toEqual({ x: 60, y: 20, z: 0, w: 40, h: 20 });
    expect(shelf.y).toBe(100);
    expect(skyline.y).toBeLessThan(shelf.y);
  });

  it('keeps the gap below an item it stacks under', () => {
    const items = [sized('tall', 60, 100), sized('b', 40, 20), sized('c', 40, 20)];
    const r = runPack(skylineStrategy, items, { w: 110, h: 1000 }, { gap: 10 });
    expect(r.placements.get('b')).toMatchObject({ x: 70, y: 0 });
    expect(r.placements.get('c')).toMatchObject({ x: 70, y: 30 });
  });

  it('declares its config keys so a typo is reported, not silently defaulted', () => {
    expect(Object.keys(skylineStrategy.configSpec ?? {})).toEqual([
      'gap',
      'sort',
      'rotate',
      'overflowMode',
      'pocket',
    ]);
  });

  describe('rotate', () => {
    it('turns an item when that leaves its top edge lower', () => {
      const items = [sized('block', 60, 60), sized('b', 100, 45)];
      const r = runPack(skylineStrategy, items, { w: 105, h: 1000 }, { rotate: true });
      // Upright, b only fits below block, topping out at 105; turned it stands beside it, at 100.
      expect(r.placements.get('b')).toEqual({ x: 60, y: 0, z: 0, w: 45, h: 100 });
      expect(r.channels?.get('b')).toEqual({ rotation: 90 });
    });

    it('keeps an item upright when turning gains nothing', () => {
      const items = [sized('a', 100, 20), sized('b', 100, 20)];
      const r = runPack(skylineStrategy, items, { w: 100, h: 1000 }, { rotate: true });
      expect(r.placements.get('b')).toEqual({ x: 0, y: 20, z: 0, w: 100, h: 20 });
      expect(r.channels?.get('b')).toEqual({ rotation: 0 });
    });
  });
});
