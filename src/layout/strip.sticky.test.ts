import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { asNodeId, Store } from '../index.js';
import type { LayoutItem } from '../layout-types.js';
import {
  clipUnderBand,
  clipUnderBands,
  drawnSize,
  frozenBands,
  frozenPaneRects,
  restingPoint,
  shownRect,
  stuckRect,
} from './sticky.js';
import { stripStrategy } from './strip/index.js';

const tab = (id: string, w: number, sticky = false): LayoutItem => ({
  id,
  placement: { size: { w } },
  ...(sticky ? { placement: { size: { w }, sticky: true } } : {}),
});

const row = [tab('p1', 40, true), tab('p2', 40, true), tab('a', 200), tab('b', 200), tab('c', 200)];
const SCROLL = { overflowMode: 'scroll', gap: 4, padding: 6 };

const run = (options: Record<string, unknown>, items = row) =>
  stripStrategy.layout({ items, container: { w: 300, h: 30 }, state: undefined, options });

describe('strip placement.sticky', () => {
  it('reports where each sticky pane sticks, stacked in order from the leading edge', () => {
    expect(run(SCROLL).sticky).toEqual(
      new Map([
        ['p1', { x: 6 }],
        ['p2', { x: 50 }],
      ]),
    );
  });

  it('sticks a pane further down the row after the ones before it', () => {
    const items = [tab('a', 200), tab('p', 40, true), tab('b', 200)];
    expect(run(SCROLL, items).sticky).toEqual(new Map([['p', { x: 6 }]]));
  });

  it('reports nothing unless the row scrolls', () => {
    expect(run({ gap: 4, padding: 6 }).sticky).toBeUndefined();
    expect(run({ ...SCROLL, overflowMode: 'squeeze' }).sticky).toBeUndefined();
  });

  it('reports nothing when no pane is sticky', () => {
    expect(run(SCROLL, [tab('a', 200), tab('b', 200)]).sticky).toBeUndefined();
  });

  it('sticks on the y axis of a vertical strip', () => {
    const items = [
      { id: 'h', placement: { size: { h: 20 }, sticky: true } },
      { id: 'a', placement: { size: { h: 200 } } },
    ];
    expect(run({ ...SCROLL, axis: 'y' }, items).sticky).toEqual(new Map([['h', { y: 6 }]]));
  });

  it('draws a sticky pane and its seam above the panes that scroll under it', () => {
    const r = run(SCROLL);
    expect(r.placements.get('p1')?.z).toBe(2);
    expect(r.placements.get('a')?.z).toBe(0);
    const seam = r.affordances.find((a) => a.childId === 'p2');
    expect(seam?.rect.z).toBe(2);
    expect(r.affordances.find((a) => a.childId === 'a')?.rect.z).toBe(0);
  });

  it.each([
    { before: 0, direction: 1, at: 0 },
    { before: 1, direction: -1, at: 196 },
  ])(
    'keeps a reveal at $at above the sticky pane that would cover it',
    ({ before, direction, at }) => {
      const layout = stripStrategy.layout({
        items: [tab('sticky', 200, true)],
        container: { w: 200, h: 30 },
        state: undefined,
        options: { overflowMode: 'scroll', resizeMode: 'neighbor', overshoot: 'hide', fill: true },
        hidden: [{ id: 'sidebar', before }],
      });
      const reveal = layout.affordances.find((affordance) => affordance.reveal);
      expect(reveal).toMatchObject({
        rect: { x: at, z: 2 },
        sticky: { x: at },
        reveal: { direction },
      });
      const visible = { x: 50, y: 0, w: 300, h: 30 };
      const hit = stuckRect(reveal!.rect, reveal!.sticky, visible);
      const bands = frozenBands(layout.placements, layout.sticky!, visible);
      expect(clipUnderBand(hit, 'x', bands, reveal!.sticky)).toEqual(hit);
      expect(hit.x).toBe(at + 50);
    },
  );

  it('keeps coincident sticky seam slices side by side after scrolling', () => {
    const items = [tab('a', 80, true), tab('b', 0, true), tab('c', 0, true), tab('d', 400)];
    const layout = run({ overflowMode: 'scroll' }, items);
    const seams = layout.affordances.map(({ rect, sticky }) =>
      stuckRect(rect, sticky, { x: 100, y: 0, w: 300, h: 30 }),
    );
    expect(seams).toHaveLength(3);
    expect(seams[0]?.x).toBeCloseTo(178);
    expect(seams[1]?.x).toBeCloseTo(seams[0]!.x + seams[0]!.w);
    expect(seams[2]?.x).toBeCloseTo(seams[1]!.x + seams[1]!.w);
  });

  it("gives a sticky pane's seam the pane's inset, at its trailing edge", () => {
    const seam = run(SCROLL).affordances.find((a) => a.childId === 'p2');
    expect(seam?.sticky).toEqual({ x: 50 + 40 - 2 });
  });
});

describe('stuckRect', () => {
  const rect = { x: 50, y: 0, z: 2, w: 40, h: 30 };
  const at = (x: number, y = 0) => ({ x, y, w: 300, h: 30 });

  it('leaves a pane in place until the scroll reaches it', () => {
    expect(stuckRect(rect, { x: 50 }, at(0))).toEqual(rect);
  });

  it('holds it at its inset from the visible edge once scrolled past', () => {
    expect(stuckRect(rect, { x: 50 }, at(120))).toEqual({ ...rect, x: 170 });
  });

  it('ignores the other axis', () => {
    expect(stuckRect(rect, { x: 50 }, at(0, 500))).toEqual(rect);
  });

  it('returns the rect untouched with no inset', () => {
    expect(stuckRect(rect, undefined, at(120))).toBe(rect);
  });
});

describe('shownRect, restingPoint, and drawnSize', () => {
  const layout = {
    placements: new Map([
      ['held', { x: 50, y: 0, z: 2, w: 40, h: 30 }],
      ['tail', { x: 900, y: 0, z: 2, w: 40, h: 30 }],
      ['loose', { x: 90, y: 0, z: 0, w: 200, h: 30 }],
    ]),
    sticky: new Map([
      ['held', { x: 50 }],
      ['tail', { x: 10, trailingX: true }],
    ]),
    visible: { x: 120, y: 0, w: 300, h: 30 },
  };

  it('shows a held pane at its inset from either edge, and the rest where they were placed', () => {
    expect(shownRect(layout, 'held')?.x).toBe(170);
    expect(shownRect(layout, 'tail')?.x).toBe(120 + 300 - 40 - 10);
    expect(shownRect(layout, 'loose')).toBe(layout.placements.get('loose'));
    expect(shownRect(layout, 'gone')).toBeUndefined();
  });

  it('takes a point over a held pane back to where the pane was placed', () => {
    expect(restingPoint(layout, 'held', { x: 175, y: 4 })).toEqual({ x: 55, y: 4 });
    expect(restingPoint(layout, 'loose', { x: 175, y: 4 })).toEqual({ x: 175, y: 4 });
  });

  it('reads a turned pane by its drawn size, not the box reserved for the turn', () => {
    const turned = { x: 0, y: 0, z: 0, w: 50, h: 50, turn: { deg: 45, w: 40, h: 30 } };
    expect(drawnSize(turned)).toEqual({ w: 40, h: 30 });
    expect(drawnSize({ x: 0, y: 0, z: 0, w: 50, h: 60 })).toEqual({ w: 50, h: 60 });
  });
});

describe('ContainerHost carries sticky insets', () => {
  it('publishes them beside the unscrolled placements, and keeps them across a scroll', () => {
    const Z = asNodeId('z');
    const store = new Store();
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: SCROLL } }));
    for (const it of row) {
      const id = asNodeId(it.id);
      store.registerNode(
        createNode({
          id,
          parentId: Z,
          placement: {
            size: { w: it.placement?.size?.w ?? 0 },
            ...(it.placement?.sticky ? { sticky: true } : {}),
          },
        }),
      );
      store.showNode(id);
    }
    const host = new ContainerHost(store, Z, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 300, h: 30 });
    expect(host.layout().sticky?.get(asNodeId('p2'))).toEqual({ x: 50 });
    host.setScroll({ x: 100, y: 0 });
    expect(host.layout().sticky?.get(asNodeId('p2'))).toEqual({ x: 50 });
    expect(host.layout().placements.get(asNodeId('p2'))?.x).toBe(50);
  });
});

it('leaves a headless seam exposed between individually frozen panes', () => {
  const placements = new Map([
    ['first', { x: 0, y: 0, z: 1, w: 20, h: 30 }],
    ['last', { x: 0, y: 70, z: 1, w: 20, h: 30 }],
  ]);
  const sticky = new Map([
    ['first', { x: 0 }],
    ['last', { x: 0 }],
  ]);
  const { x: bands } = frozenPaneRects(placements, sticky, { x: 10, y: 0, w: 100, h: 100 });
  const seam = { x: 20, y: 0, z: 0, w: 4, h: 100 };
  expect(clipUnderBands(seam, 'x', bands)).toEqual({ ...seam, y: 30, h: 40 });
});

it('keeps the exposed seam fragment inside the scrolled viewport', () => {
  const seam = { x: 20, y: 0, z: 0, w: 4, h: 200 };
  const cover = { x: 10, y: 90, z: 1, w: 30, h: 60 };
  const view = { x: 0, y: 100, w: 200, h: 100 };
  expect(clipUnderBands(seam, 'x', [cover], undefined, view)).toEqual({ ...seam, y: 150, h: 50 });
});

it('holds every sticky pane inside the leading edge under a gap wider than one of them', () => {
  const items = [tab('a', 100), tab('p1', 20, true), tab('b', 200), tab('p2', 60, true)];
  expect(run({ overflowMode: 'scroll', gap: -30 }, items).sticky).toEqual(
    new Map([
      ['p1', { x: 0 }],
      ['p2', { x: 0 }],
    ]),
  );
});

it('slices sticky seams that meet only once both are stuck', () => {
  const items = [tab('a', 100, true), tab('b', 100), tab('c', 0, true), tab('d', 400)];
  const { affordances } = run({ overflowMode: 'scroll' }, items);
  for (const scrolled of [0, 100, 150]) {
    const bands = affordances
      .map(({ childId, rect, sticky }) => ({
        childId,
        ...stuckRect(rect, sticky, { x: scrolled, y: 0, w: 300, h: 30 }),
      }))
      .filter(({ childId }) => scrolled === 0 || childId !== 'b')
      .sort((a, b) => a.x - b.x);
    for (const [i, band] of bands.slice(1).entries()) {
      expect(band.x).toBeGreaterThanOrEqual(bands[i]!.x + bands[i]!.w - 1e-9);
    }
  }
  // Each slice still names the pane edge its drag is measured from.
  const origins = affordances.map(
    ({ rect, seamSlice }) => rect.x + rect.w * (seamSlice!.count / 2 - seamSlice!.index),
  );
  for (const [i, edge] of [100, 200, 200].entries()) expect(origins[i]).toBeCloseTo(edge);
});

it.each(['x', 'y'] as const)('preserves the exposed thickness along %s', (axis) => {
  const along = axis === 'x' ? 'y' : 'x';
  const span = axis === 'x' ? 'w' : 'h';
  const length = axis === 'x' ? 'h' : 'w';
  const seam = { x: 0, y: 0, z: 0, w: 4, h: 4, [length]: 100 };
  const left = { ...seam, [axis]: -3, [span]: 4 };
  const right = { ...seam, [axis]: 3, [span]: 4 };
  expect(clipUnderBands(seam, axis, [left])).toEqual({ ...seam, [axis]: 1, [span]: 3 });
  expect(clipUnderBands(seam, axis, [right])).toEqual({ ...seam, [span]: 3 });
  expect(clipUnderBands(seam, axis, [left, right])).toEqual({ ...seam, [axis]: 1, [span]: 2 });
  const full = { ...seam, [along]: 40, [length]: 20 };
  expect(clipUnderBands(seam, axis, [left, right, full])).toEqual({
    ...seam,
    [axis]: 1,
    [span]: 2,
    [length]: 40,
  });
});

it.each(['x', 'y'] as const)('keeps the longest exposed seam without a viewport (%s)', (axis) => {
  const span = axis === 'x' ? 'w' : 'h';
  const length = axis === 'x' ? 'h' : 'w';
  const seam = { x: 0, y: 0, z: 0, w: 0, h: 0, [span]: 4, [length]: 100 };
  const band = { ...seam, [span]: 3, [length]: 70 };
  expect(clipUnderBand(seam, axis, { [axis]: band }, undefined)).toEqual({
    ...seam,
    [axis]: 3,
    [span]: 1,
  });
});
