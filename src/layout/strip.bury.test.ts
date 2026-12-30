import { describe, expect, it } from 'vitest';
import type { Affordance, LayoutItem } from '../layout-types.js';
import { trackBury } from './seam-bury.js';
import { stripStrategy } from './strip/index.js';

const items: LayoutItem[] = [
  { id: 'a', hints: { minSize: { w: 80, h: 0 } } },
  { id: 'b', hints: { minSize: { w: 80, h: 0 } } },
  { id: 'c', hints: { minSize: { w: 80, h: 0 } } },
];

function seams(options: Record<string, unknown>): Affordance[] {
  return stripStrategy.layout({
    items,
    container: { w: 600, h: 200 },
    state: undefined,
    options,
  }).affordances;
}

describe('strip bury declaration', () => {
  it('omits bury by default', () => {
    for (const aff of seams({ axis: 'x', resizeMode: 'neighbor' })) {
      expect(aff.bury).toBeUndefined();
    }
  });

  it('omits bury under redistribute, which has no single victim', () => {
    for (const aff of seams({ axis: 'x', resizeMode: 'redistribute', overshoot: 'destroy' })) {
      expect(aff.bury).toBeUndefined();
    }
  });

  it('names the dragged pane at min and its neighbor at max', () => {
    const [first, second] = seams({ axis: 'x', resizeMode: 'neighbor', overshoot: 'destroy' });
    expect(first?.bury).toEqual({ atMin: 'a', atMax: 'b', threshold: 24 });
    expect(second?.bury).toEqual({ atMin: 'b', atMax: 'c', threshold: 24 });
  });

  it('honors an explicit threshold', () => {
    const [first] = seams({
      axis: 'x',
      resizeMode: 'neighbor',
      overshoot: 'destroy',
      buryThreshold: 40,
    });
    expect(first?.bury?.threshold).toBe(40);
  });

  it('declares the bury on a vertical strip too', () => {
    const [first] = seams({ axis: 'y', resizeMode: 'neighbor', overshoot: 'destroy' });
    expect(first?.bury).toEqual({ atMin: 'a', atMax: 'b', threshold: 24 });
  });

  it('emits exactly one seam per non-last child, bury or not', () => {
    expect(seams({ axis: 'x', resizeMode: 'neighbor', overshoot: 'destroy' })).toHaveLength(2);
  });
});

it.each([false, true])('arms a stepped bury only at the pane floor (mirrored: %s)', (mirror) => {
  for (const [min, cap, armed] of [
    [0, 100, false],
    [30, 100, true],
    [0, 150, true],
  ] as const) {
    const total = armed ? 150 : 140;
    const row = [
      {
        id: 'victim',
        placement: { size: { w: total - 100 } },
        hints: { minSize: { w: min, h: 0 } },
      },
      { id: 'cap', placement: { size: { w: 100 } }, hints: { maxSize: { w: cap, h: 0 } } },
    ];
    const [seam] = stripStrategy.layout({
      items: mirror ? row.reverse() : row,
      container: { w: total, h: 100 },
      options: { resizeMode: 'neighbor', overshoot: 'hide', step: 50 },
      state: undefined,
    }).affordances;
    expect(seam?.bury?.[mirror ? 'atMax' : 'atMin']).toBe(armed ? 'victim' : undefined);
  }
});

it('offers a hide push at a fixed strip extent when the other pane has room', () => {
  const [seam] = stripStrategy.layout({
    items: [
      { id: 'fixed', hints: { minSize: { w: 200, h: 0 }, maxSize: { w: 200, h: 0 } } },
      { id: 'neighbor', hints: { minSize: { w: 100, h: 0 } } },
    ],
    container: { w: 800, h: 100 },
    options: { fill: true, resizeMode: 'neighbor', overshoot: 'hide' },
    state: undefined,
  }).affordances;
  expect(seam?.bounds).toMatchObject({ atMin: true, atMax: true });
  expect(
    trackBury({
      bury: seam!.bury!,
      ...seam!.bounds!,
      delta: -30,
      overshoot: 0,
      canDestroy: () => true,
    }),
  ).toMatchObject({ armed: true, candidateId: 'fixed' });
});
