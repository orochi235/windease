import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { stripStrategy } from './strip/index.js';

const layout = (items: unknown[], container = { w: 200, h: 600 }) =>
  stripStrategy.layout({
    items: items as LayoutItem[],
    container,
    state: undefined as void,
    options: { axis: 'y', fill: true },
  });

const boundsOf = (items: unknown[], id: string, container?: { w: number; h: number }) =>
  layout(items, container).affordances.find((a) => a.childId === id)?.bounds;

describe('stripStrategy resize affordance bounds', () => {
  it("reports the rendered extent and the child's own min", () => {
    const b = boundsOf(
      [
        { id: 'a', placement: { size: { h: 200 } }, hints: { minSize: { w: 0, h: 80 } } },
        { id: 'b' },
      ],
      'a',
    );
    expect(b?.orientation).toBe('vertical');
    expect(b?.valueNow).toBe(200);
    expect(b?.valueMin).toBe(80);
    expect(b?.atMin).toBe(false);
  });

  it("caps valueMax at the ceiling siblings leave, not the child's own max", () => {
    // usable 600; b and c reserve 250 each, so a can reach 100 at most --
    // well under its own maxSize of 500.
    const b = boundsOf(
      [
        { id: 'a', placement: { size: { h: 90 } }, hints: { maxSize: { w: 0, h: 500 } } },
        { id: 'b', hints: { minSize: { w: 0, h: 250 } } },
        { id: 'c', hints: { minSize: { w: 0, h: 250 } } },
      ],
      'a',
    );
    expect(b?.valueMax).toBe(100);
  });

  it('sets atMax when the pane already fills the reachable range', () => {
    const b = boundsOf(
      [
        { id: 'a', placement: { size: { h: 100 } } },
        { id: 'b', hints: { minSize: { w: 0, h: 250 } } },
        { id: 'c', hints: { minSize: { w: 0, h: 250 } } },
      ],
      'a',
    );
    expect(b?.valueMax).toBe(100);
    expect(b?.atMax).toBe(true);
  });

  it('keeps valueMin at or below valueNow for a pane sized under its own min', () => {
    // A collapsed palette: 32px against a declared min of 120. Advertising a
    // floor of 120 while sitting at 32 would describe a range excluding the
    // current value.
    const b = boundsOf(
      [
        { id: 'a', placement: { size: { h: 32 } }, hints: { minSize: { w: 0, h: 120 } } },
        { id: 'b' },
      ],
      'a',
    );
    expect(b?.valueNow).toBe(32);
    expect(b?.valueMin).toBeLessThanOrEqual(32);
    expect(b?.atMin).toBe(true);
  });

  it('reports horizontal orientation on an x-axis strip', () => {
    const result = stripStrategy.layout({
      items: [{ id: 'a', placement: { size: { w: 100 } } }, { id: 'b' }] as LayoutItem[],
      container: { w: 600, h: 200 },
      state: undefined as void,
      options: { axis: 'x', fill: true },
    });
    expect(result.affordances.find((a) => a.childId === 'a')?.bounds?.orientation).toBe(
      'horizontal',
    );
  });

  describe('under resizeMode: neighbor', () => {
    const paired = (items: unknown[], id: string) =>
      stripStrategy
        .layout({
          items: items as LayoutItem[],
          container: { w: 200, h: 400 },
          state: undefined as void,
          options: { axis: 'y', resizeMode: 'neighbor' },
        })
        .affordances.find((a) => a.childId === id)?.bounds;

    it("stops at the neighbor's minimum, not at every sibling's", () => {
      // The pair conserves its total, so `a` can only take what `b` can give.
      // Reporting the whole row's slack here would publish an
      // `aria-valuemax` the drag refuses to reach.
      const b = paired(
        [
          { id: 'a', placement: { size: { h: 100 } }, hints: { minSize: { w: 0, h: 20 } } },
          { id: 'b', placement: { size: { h: 100 } }, hints: { minSize: { w: 0, h: 20 } } },
          { id: 'c', placement: { size: { h: 100 } }, hints: { minSize: { w: 0, h: 20 } } },
        ],
        'a',
      );
      expect(b?.valueMax).toBe(180);
    });

    it("floors at what the neighbor's maximum will absorb", () => {
      const b = paired(
        [
          { id: 'a', placement: { size: { h: 100 } } },
          { id: 'b', placement: { size: { h: 100 } }, hints: { maxSize: { w: 0, h: 150 } } },
        ],
        'a',
      );
      expect(b?.valueMin).toBe(50);
    });
  });
});

it('derives limits from the panes that participate in the row', () => {
  const items = [
    { id: 'a', hints: { minSize: { w: 100, h: 0 }, maxSize: { w: 75, h: 0 } } },
    { id: 'hidden', collapse: { extent: 0 } },
    { id: 'b', hints: { minSize: { w: 80, h: 0 }, maxSize: { w: 80, h: 0 } } },
  ];
  const options = { gap: 12 };
  const limits = stripStrategy.limits?.({ items, options });
  expect(limits).toEqual({ min: { w: 167 }, max: { w: 167 } });
  const row = stripStrategy.layout({
    items,
    options,
    container: { w: 167, h: 100 },
    state: undefined,
  });
  expect(row.placements.get('b')).toMatchObject({ x: 87, w: 80 });
  expect(row.overflow).toBeUndefined();
});

it('allows cross-axis alignment space while capping the shaped pane itself', () => {
  const items = [
    {
      id: 'a',
      placement: { size: { w: 100 } },
      hints: { aspect: 2, maxSize: { w: 100, h: 40 } },
    },
  ];
  const options = { crossAlign: 'center' };
  expect(stripStrategy.limits?.({ items, options })?.max?.h).toBeUndefined();
  const row = stripStrategy.layout({
    items,
    options,
    container: { w: 100, h: 200 },
    state: undefined,
  });
  expect(row.placements.get('a')).toMatchObject({ y: 80, h: 40 });
});
