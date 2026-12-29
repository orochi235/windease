import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { stripStrategy } from './strip/index.js';

const CONTAINER = { w: 200, h: 400 };

const run = (items: LayoutItem[], options: Record<string, unknown>) =>
  stripStrategy.layout({ items, container: CONTAINER, state: undefined as void, options });

/** Three panes each asking for 200 in a 400 column: 200 too many. */
const asking = (h: number, n = 3): LayoutItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    placement: { size: { h } },
  })) as unknown as LayoutItem[];

/** Content-sized panes that declare no floor — the silent case. */
const measured = (h: number, n = 3): LayoutItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    hints: { sizing: { h: 'content' as const } },
    natural: { w: 200, h },
  })) as unknown as LayoutItem[];

const heights = (r: ReturnType<typeof run>) => [...r.placements.values()].map((p) => p.h);

describe('strip overflowMode', () => {
  it('squeezes by default, unchanged from before the option existed', () => {
    const r = run(asking(200), { axis: 'y' });
    for (const h of heights(r)) expect(h).toBeCloseTo(400 / 3, 6);
    expect(r.overflow).toBeUndefined();
  });

  it('squeeze is the same as saying nothing', () => {
    const a = run(asking(200), { axis: 'y' });
    const b = run(asking(200), { axis: 'y', overflowMode: 'squeeze' });
    expect(heights(b)).toEqual(heights(a));
  });

  describe('scroll', () => {
    it.each([
      ['x', 'left'],
      ['y', 'top'],
    ] as const)('reports leading overflow from a negative gap on %s', (axis, edge) => {
      const dimension = axis === 'x' ? 'w' : 'h';
      const items = [24, 100].map((size, index) => ({
        id: `pane-${index}`,
        placement: { size: { [dimension]: size } },
      }));
      const result = run(items, { axis, gap: -32, overflowMode: 'scroll' });
      expect(result.overflow).toEqual({ w: 0, h: 0, [edge]: 8 });
    });

    it.each([
      [60, 80, 40],
      [0, 150, 50],
    ])(
      'excludes toolbar defaults for shares beside a %i px fixed extent',
      (fixed, defaultItemSize, shareWidth) => {
        const shares = [0, 1].map((i) => ({
          id: `share-${i}`,
          placement: { share: fixed ? 1 : 0.5 },
        }));
        const result = stripStrategy.layout({
          items: fixed ? [{ id: 'fixed', placement: { size: { w: fixed } } }, shares[0]!] : shares,
          container: { w: 100, h: 100 },
          state: undefined,
          options: { overflowMode: 'scroll', fill: false, defaultItemSize },
        });
        expect(result.placements.get('share-0')?.w).toBe(shareWidth);
        expect(result.overflow).toBeUndefined();
      },
    );

    it('lays out at the intrinsic extent instead of compressing', () => {
      const r = run(asking(200), { axis: 'y', overflowMode: 'scroll' });
      expect(heights(r)).toEqual([200, 200, 200]);
    });

    it('reports the excess so the host can size a scrolling box', () => {
      const r = run(asking(200), { axis: 'y', overflowMode: 'scroll' });
      expect(r.overflow).toEqual({ w: 0, h: 200 });
    });

    it('counts gap and padding in the extent it reports', () => {
      const r = run(asking(200), { axis: 'y', overflowMode: 'scroll', gap: 10, padding: 5 });
      // 3*200 + 2*10 + 2*5 = 630, over a 400 container.
      expect(r.overflow).toEqual({ w: 0, h: 230 });
    });

    it('holds a content-sized pane at its measurement rather than shrinking it', () => {
      // The silent case: a measurement is a stated size that scales under
      // pressure, and with no `minSize` the floor is zero, so these panes
      // quietly shrank and `overflow` stayed absent.
      const r = run(measured(150), { axis: 'y', overflowMode: 'scroll' });
      expect(heights(r)).toEqual([150, 150, 150]);
      expect(r.overflow).toEqual({ w: 0, h: 50 });
    });

    it('changes nothing when the content already fits', () => {
      const a = run(asking(100), { axis: 'y' });
      const b = run(asking(100), { axis: 'y', overflowMode: 'scroll' });
      expect(heights(b)).toEqual(heights(a));
      expect(b.overflow).toBeUndefined();
    });

    it('still floors unconstrained siblings at their minimum', () => {
      const items = [
        { id: 'a', placement: { size: { h: 380 } } },
        { id: 'b', hints: { minSize: { w: 0, h: 60 } } },
      ] as unknown as LayoutItem[];
      const r = run(items, { axis: 'y', overflowMode: 'scroll' });
      expect(heights(r)).toEqual([380, 60]);
      expect(r.overflow).toEqual({ w: 0, h: 40 });
    });

    it('works on the horizontal axis too', () => {
      const items = [
        { id: 'a', placement: { size: { w: 150 } } },
        { id: 'b', placement: { size: { w: 150 } } },
      ] as unknown as LayoutItem[];
      const r = run(items, { axis: 'x', overflowMode: 'scroll' });
      expect([...r.placements.values()].map((p) => p.w)).toEqual([150, 150]);
      expect(r.overflow).toEqual({ w: 100, h: 0 });
    });
  });

  describe('unplaced', () => {
    it('admits panes that fit within the floating-point pixel tolerance', () => {
      const result = stripStrategy.layout({
        items: [10.3, 20.6].map((w, index) => ({
          id: `pane-${index}`,
          placement: { size: { w } },
        })),
        container: { w: 30.9, h: 50 },
        state: undefined,
        options: { overflowMode: 'unplaced' },
      });
      expect(result.placements.size).toBe(2);
      expect(result.unplaced).toBeUndefined();
      expect(result.overflow).toBeUndefined();
    });

    it('drops the panes that do not fit rather than shrinking any of them', () => {
      const r = run(asking(150), { axis: 'y', overflowMode: 'unplaced' });
      expect(heights(r)).toEqual([150, 150]);
      expect(r.unplaced).toEqual(['p3']);
    });

    it('reserves extent for pinned panes before unpinned siblings and keeps child order', () => {
      const result = stripStrategy.layout({
        items: [
          { id: 'wide', placement: { size: { w: 180 } } },
          { id: 'small', placement: { size: { w: 50 } } },
          { id: 'pinned', placement: { size: { w: 120 }, pinned: true } },
        ],
        container: { w: 240, h: 50 },
        options: { overflowMode: 'unplaced' },
        state: undefined,
      });
      expect([...result.placements.keys()]).toEqual(['small', 'pinned']);
      expect(result.placements.get('pinned')).toMatchObject({ x: 50, w: 120 });
      expect(result.unplaced).toEqual(['wide']);
    });

    it('keeps the panes it placed at their asked extent', () => {
      const r = run(asking(150), { axis: 'y', overflowMode: 'unplaced' });
      expect(r.overflow).toBeUndefined();
    });

    it('counts gap and padding against the budget', () => {
      // 2 panes of 150 plus one 10px gap and 2*5 padding is 320; a third would
      // need another 160 and the container holds 400.
      const r = run(asking(150), { axis: 'y', overflowMode: 'unplaced', gap: 10, padding: 5 });
      expect(r.unplaced).toEqual(['p3']);
    });

    it('places the first pane even when it alone does not fit, clamped', () => {
      // Placing nothing renders an empty container and hides the problem. The
      // one pane that must be placed is clamped rather than overflowed, so the
      // mode keeps its promise that `unplace` never reports overflow.
      const r = run(asking(900, 2), { axis: 'y', overflowMode: 'unplaced' });
      expect(heights(r)).toEqual([400]);
      expect(r.unplaced).toEqual(['p2']);
      expect(r.overflow).toBeUndefined();
    });

    it("lays that pane out at its full extent and reports the excess under oversize: 'overflow'", () => {
      const options = { axis: 'y', overflowMode: 'unplaced', oversize: 'overflow' };
      const r = run(asking(900, 2), options);
      expect(heights(r)).toEqual([900]);
      expect(r.unplaced).toEqual(['p2']);
      expect(r.overflow).toEqual({ w: 0, h: 500 });
    });

    it('oversize changes nothing while the placed panes fit', () => {
      const options = { axis: 'y', overflowMode: 'unplaced', oversize: 'overflow' };
      const r = run(asking(150), options);
      expect(heights(r)).toEqual([150, 150]);
      expect(r.overflow).toBeUndefined();
    });

    it('composes with the count cap rather than replacing it', () => {
      const r = run(asking(50, 4), { axis: 'y', overflowMode: 'unplaced', maxItems: 2 });
      expect(r.unplaced).toEqual(['p3', 'p4']);
    });

    it('unplaces nothing when everything fits', () => {
      const r = run(asking(100), { axis: 'y', overflowMode: 'unplaced' });
      expect(heights(r)).toEqual([100, 100, 100]);
      expect(r.unplaced).toBeUndefined();
    });
  });

  describe('affordances agree with the placements', () => {
    it('emits no seam for a pane the size policy unplaced', () => {
      const r = run(asking(150), { axis: 'y', overflowMode: 'unplaced', resizable: true });
      const ids = r.affordances.map((a) => a.childId);
      expect(ids).not.toContain('p3');
    });

    it('a scroll-mode seam reports the extent actually rendered', () => {
      const r = run(asking(200), { axis: 'y', overflowMode: 'scroll', resizable: true });
      expect(r.affordances[0]?.bounds?.valueNow).toBe(200);
    });
  });
});

it.each([
  {
    name: 'a middle pane a pinned one was admitted ahead of',
    w: 300,
    options: { gap: -15 },
    panes: [280, 40, 5],
    pinned: 2,
    unplaced: ['p1'],
  },
  {
    name: 'a pane longer than the pinned one after it',
    w: 90,
    options: { gap: -40 },
    panes: [80, 80, 10],
    pinned: 2,
    unplaced: ['p1'],
  },
  {
    name: 'a pane that would push an end-justified row past its edge',
    w: 100,
    options: { gap: -40, justify: 'end' },
    panes: [80, 70],
    pinned: -1,
    unplaced: ['p1'],
  },
])('withholds $name under a negative gap', ({ w, options, panes, pinned, unplaced }) => {
  const result = stripStrategy.layout({
    items: panes.map((size, i) => ({
      id: `p${i}`,
      placement: { size: { w: size }, ...(i === pinned ? { pinned: true } : {}) },
    })),
    container: { w, h: 100 },
    state: undefined,
    options: { overflowMode: 'unplaced', ...options },
  });
  expect(result.unplaced).toEqual(unplaced);
  expect(result.overflow).toBeUndefined();
});

it('places a pane lying within an end-justified one under a negative gap', () => {
  const result = stripStrategy.layout({
    items: [80, 20].map((w, i) => ({ id: `p${i}`, placement: { size: { w } } })),
    container: { w: 100, h: 100 },
    state: undefined,
    options: { overflowMode: 'unplaced', gap: -40, justify: 'end' },
  });
  expect(result.placements.get('p0')).toMatchObject({ x: 20, w: 80 });
  expect(result.placements.get('p1')).toMatchObject({ x: 60, w: 20 });
  expect(result.unplaced).toBeUndefined();
  expect(result.overflow).toBeUndefined();
});
