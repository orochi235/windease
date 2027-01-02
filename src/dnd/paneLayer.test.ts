import { expect, it } from 'vitest';
import type { Rect, StickyInset } from '../layout-types.js';
import { paneLayerAt, stickyGutterAt } from './paneLayer.js';

// A 100×40 grid with a gap of 10, scrolled by (60, 30): a frozen heading row, a frozen
// column, the corner held on both, and a pane floating over the first heading.
const pane = (id: string, x: number, y: number, z = 0, w = 100, h = 40) => ({
  id,
  rect: { x, y, z, w, h } satisfies Rect,
});
const PANES = [
  pane('corner', 0, 0, 4),
  pane('colB', 50, 0, 2),
  pane('colC', 160, 0, 2),
  pane('row2', 0, 20, 2),
  pane('row3', 0, 70, 2),
  pane('b2', 50, 20),
  pane('c3', 160, 70),
  pane('float', 120, 5, 10, 20, 20),
];
const STICKY = new Map<string, StickyInset>([
  ['corner', { x: 0, y: 0 }],
  ['colB', { y: 0 }],
  ['colC', { y: 0 }],
  ['row2', { x: 0 }],
  ['row3', { x: 0 }],
]);

it.each([
  ['a heading over the pane scrolled under it', { x: 130, y: 35 }, { pane: 'colB' }],
  ['a floating pane over a heading', { x: 130, y: 10 }, { pane: 'float' }],
  ['the corner over both frozen bands', { x: 60, y: 30 }, { pane: 'corner' }],
  ['the gutter of the frozen row', { x: 155, y: 10 }, { held: 'y', before: 'colB' }],
  ['the gutter of the frozen column', { x: 20, y: 65 }, { held: 'x', before: 'row2' }],
  ['the content between scrolling panes', { x: 155, y: 80 }, undefined],
  ['past the last heading', { x: 300, y: 10 }, undefined],
])('finds %s', (_, point, layer) => {
  expect(paneLayerAt(PANES, STICKY, point, 10)).toEqual(layer);
  const turned = PANES.map(({ id, rect: { x, y, z, w, h } }) => ({
    id,
    rect: { x: y, y: x, z, w: h, h: w },
  }));
  expect(paneLayerAt(turned, STICKY, { x: point.y, y: point.x }, 10, undefined, true)).toEqual(
    layer,
  );
});

it("holds the dragged heading's own slot in its frozen row", () => {
  const layer = { held: 'y', before: 'colB' };
  expect(paneLayerAt(PANES, STICKY, { x: 110, y: 10 }, 10, 'colB')).toEqual(layer);
  expect(paneLayerAt(PANES, STICKY, { x: 130, y: 35 }, 10, 'colB')).toEqual(layer);
  expect(paneLayerAt(PANES, STICKY, { x: 130, y: 22 }, 10, 'colB')).toEqual({ pane: 'float' });
  const turned = PANES.map(({ id, rect: { x, y, z, w, h } }) => ({
    id,
    rect: { x: y, y: x, z, w: h, h: w },
  }));
  expect(paneLayerAt(turned, STICKY, { x: 35, y: 130 }, 10, 'colB', true)).toEqual(layer);
});

it('distinguishes a frozen gutter from an empty track in either orientation', () => {
  const sticky = new Map<string, StickyInset>([
    ['a', { y: 0 }],
    ['c', { y: 0 }],
  ]);
  expect(
    paneLayerAt([pane('a', 0, 0), pane('c', 220, 0)], sticky, { x: 150, y: 10 }, 10),
  ).toBeUndefined();
  expect(
    paneLayerAt(
      [pane('a', 0, 0, 0, 40, 100), pane('c', 0, 220, 0, 40, 100)],
      sticky,
      { x: 10, y: 150 },
      10,
      undefined,
      true,
    ),
  ).toBeUndefined();
});

it('holds the front frozen corner over an earlier heading', () => {
  const panes = [pane('colB', 110, 0, 2), pane('corner', 80, 0, 4)];
  const layer = { held: 'y', before: 'corner' };
  expect(paneLayerAt(panes, STICKY, { x: 130, y: 10 }, 10, 'corner')).toEqual(layer);
  const turned = panes.map(({ id, rect: { x, y, z, w, h } }) => ({
    id,
    rect: { x: y, y: x, z, w: h, h: w },
  }));
  expect(paneLayerAt(turned, STICKY, { x: 10, y: 130 }, 10, 'corner', true)).toEqual(layer);
});

it('holds a complete gutter at fractional zoom on either axis', () => {
  const start = 60 * 1.1;
  const next = 170 * 1.1;
  const width = 100 * 1.1;
  const gap = 10 * 1.1;
  expect(
    paneLayerAt(
      [pane('colB', start, 0, 0, width), pane('colC', next, 0, 0, width)],
      STICKY,
      { x: 181, y: 10 },
      gap,
    ),
  ).toEqual({ held: 'y', before: 'colB' });
  expect(
    paneLayerAt(
      [pane('colB', 0, start, 0, 40, width), pane('colC', 0, next, 0, 40, width)],
      STICKY,
      { x: 10, y: 181 },
      gap,
      undefined,
      true,
    ),
  ).toEqual({ held: 'y', before: 'colB' });
});

function track(quarter: boolean) {
  const pane = (id: string, at: number, extent: number, z = 0) => ({
    id,
    rect: quarter ? { x: 0, y: at, w: 100, h: extent, z } : { x: at, y: 0, w: extent, h: 100, z },
  });
  const sticky = new Map(['corner', 'covered', 'next'].map((id) => [id, { y: 0 }]));
  return {
    pane,
    probe: (panes: ReturnType<typeof pane>[], at: number) =>
      stickyGutterAt(panes, sticky, quarter ? { x: 50, y: at } : { x: at, y: 50 }, quarter, 10),
  };
}

it.each([false, true])(
  'uses collapsed frozen slots only as boundaries (quarter turn %s)',
  (quarter) => {
    const { pane, probe } = track(quarter);
    const collapsed = pane('next', 110, 0);
    expect(probe([collapsed], 110)).toBeUndefined();
    expect(probe([pane('corner', 0, 100), collapsed], 110)?.before).toBe('corner');
  },
);

it.each([false, true])(
  'anchors a frozen gutter to the frontmost tied edge (quarter turn %s)',
  (quarter) => {
    const { pane, probe } = track(quarter);
    const corner = pane('corner', 0, 100, 2);
    const covered = pane('covered', 0, 100 + 1e-8, 1);
    const next = pane('next', 110, 100);
    expect(probe([corner, covered, next], 105)?.before).toBe('corner');
    expect(probe([covered, corner, next], 105)?.before).toBe('corner');
  },
);

it.each([0, 2, 3])('gives the frozen gutter precedence over scrolling panes at depth %s', (z) => {
  const point = { x: 155, y: 10 };
  const panes = [...PANES, pane('spanning', 50, 0, z, 240)];
  expect(paneLayerAt(panes, STICKY, point, 10)).toEqual(
    z > 2 ? { pane: 'spanning' } : { held: 'y', before: 'colB' },
  );
});
