import { describe, expect, it } from 'vitest';
import type { LayoutEvent, LayoutResult } from '../layout-types.js';
import { DESKTOP_RESIZE_PLAN, type DesktopResizeAffordance } from './desktop/resize.js';
import {
  AFFORDANCE_FIELDS,
  carryAffordance,
  carryEvent,
  carryResult,
  type FrameSpec,
  inward,
  outward,
  RESULT_FIELDS,
} from './frame-fields.js';
import { GRID_SEAM_BANDS, GRID_SEAM_NEIGHBORS, type GridSeam } from './grid/seams.js';

const inner = { w: 300, h: 200 };
const FRAMES: [string, FrameSpec][] = [
  ['mirrored across', { inner, flipX: true }],
  ['mirrored down', { inner, flipY: true }],
  ['mirrored both ways', { inner, flipX: true, flipY: true }],
  ['under a bar', { inner, top: 20 }],
  ['over a bar', { inner, bottom: 30 }],
  ['between bars, mirrored', { inner, flipX: true, flipY: true, top: 20, bottom: 30 }],
];

/** A seam with every field set. `Required` fails to compile when one is missing. */
const seam: Required<GridSeam & DesktopResizeAffordance> = {
  id: 'desktop:resize:nw:a',
  kind: 'resize-y',
  rect: { x: 10, y: 20, w: 30, h: 4, z: 2 },
  sharedPaint: true,
  paintDepth: 3,
  seamSlice: { index: 0, count: 3 },
  hitEdge: 'se',
  keyboardGroup: 'g',
  cursor: 'nwse-resize',
  label: 'move',
  action: 'resize',
  name: 'Row 1',
  current: 'page',
  meta: { a: 1 },
  childId: 'a',
  affects: ['a', 'b'],
  resizeParticipants: ['a'],
  bounds: {
    orientation: 'vertical',
    valueNow: 40,
    valueMin: 10,
    valueMax: 90,
    atMin: false,
    atMax: true,
  },
  travel: { x: true },
  sticky: { x: 5, y: 7, trailingX: true, trailingY: false },
  bury: { atMin: 'a', atMax: 'b', threshold: 8 },
  buryTravel: { min: 30, max: 50 },
  reveal: { id: 'h', threshold: 4, direction: 1 },
  [DESKTOP_RESIZE_PLAN]: {
    x: { side: 'w', now: 10, min: 0, max: 30 },
    y: { side: 'n', now: 20, min: 5, max: 60 },
  },
  [GRID_SEAM_BANDS]: [
    { x: 10, y: 20, w: 5, h: 4, z: 2, sticky: { x: 1, y: 2, trailingX: false, trailingY: true } },
  ],
  [GRID_SEAM_NEIGHBORS]: ['a', 'b'],
};

const result: Required<LayoutResult> = {
  placements: new Map([['a', { x: 1, y: 2, w: 3, h: 4, z: 5 }]]),
  affordances: [seam],
  unplaced: ['c'],
  pageMembers: new Set(['pane']),
  gridFlow: { preferred: 'x', tracks: 2, gap: 4, cells: new Map([['a', { col: 0, row: 1 }]]) },
  withheld: new Set(['c']),
  unplacedMeasureWidths: new Map([['c', 50]]),
  overflow: { w: 60, h: 70, left: 80, top: 90 },
  channels: new Map([['a', { tx: 1, ty: 2, tw: 3, th: 4, focus: 0.5 }]]),
  channelRects: [{ x: 'tx', y: 'ty', w: 'tw', h: 'th' }],
  sticky: new Map([['a', { x: 5, y: 7, trailingX: true, trailingY: false }]]),
  isPreview: true,
};

const event: Required<Omit<LayoutEvent, 'payload'>> & {
  payload: Required<LayoutEvent['payload']>;
} = {
  affordanceId: 'a',
  kind: 'drag',
  payload: {
    dx: 3,
    dy: 4,
    point: { x: 50, y: 60 },
    press: { point: { x: 47, y: 56 }, snap: { value: 1, pixels: 32 } },
    rawPoint: { x: 51, y: 61 },
    grabOffset: { x: 2, y: -2 },
    edgeGrabOffset: { x: -6, y: 3 },
    grabRatio: { x: 0.25, y: 0.75 },
    handleGrabRatioY: 0.75,
  },
  layoutPointer: { x: 70, y: 80 },
  layoutViewport: { x: 10, y: 15, w: 200, h: 120 },
};

const changed = (table: object, before: object, after: object) =>
  Reflect.ownKeys(table).filter((key) => {
    const read = (o: object) => (o as Record<PropertyKey, unknown>)[key];
    return JSON.stringify(read(before)) !== JSON.stringify(read(after));
  });

describe.each(FRAMES)('%s', (_name, spec) => {
  it('carries a seam out and back unchanged', () => {
    expect(carryAffordance(carryAffordance(seam, outward(spec)), inward(spec))).toEqual(seam);
  });

  it('carries a gesture out and back unchanged', () => {
    expect(carryEvent(carryEvent(event, outward(spec)), inward(spec))).toEqual(event);
  });

  it('changes no field the table calls free', () => {
    const out = carryResult(result, outward(spec));
    const free = (table: Record<PropertyKey, string>, keys: PropertyKey[]) =>
      keys.filter((key) => table[key] === 'free');
    expect(free(RESULT_FIELDS, changed(RESULT_FIELDS, result, out))).toEqual([]);
    const moved = carryAffordance(seam, outward(spec));
    expect(free(AFFORDANCE_FIELDS, changed(AFFORDANCE_FIELDS, seam, moved))).toEqual([]);
  });
});

it('a mirror down the rows changes every geometric field of a row seam', () => {
  const out = carryAffordance(seam, outward({ inner, flipY: true }));
  const geometric = Reflect.ownKeys(AFFORDANCE_FIELDS).filter(
    (key) => (AFFORDANCE_FIELDS as Record<PropertyKey, string>)[key] !== 'free',
  );
  expect(changed(AFFORDANCE_FIELDS, seam, out)).toEqual(geometric);
});

it('a bar gives content the room it covers before that content overflows', () => {
  const under = outward({ inner, top: 20, bottom: 30 });
  const overflow = (o: LayoutResult['overflow']) =>
    carryResult({ placements: new Map(), affordances: [], ...(o && { overflow: o }) }, under)
      .overflow;
  expect(overflow({ w: 0, h: 50, top: 25 })).toEqual({ w: 0, h: 20, top: 5 });
  expect(overflow({ w: 0, h: 10, top: 5 })).toBeUndefined();
});

it('hands a gesture the part of the viewport its bars leave', () => {
  const view = carryEvent(event, inward({ inner, top: 20, bottom: 30 })).layoutViewport;
  expect(view).toEqual({ x: 10, y: 15, w: 200, h: 70 });
});

it.each([...FRAMES, ['identity', { inner }] as [string, FrameSpec]])(
  'transports the captured span range through %s',
  (_name, spec) => {
    for (const orientation of ['horizontal', 'vertical'] as const) {
      const bounds = { orientation, valueMin: 1, valueMax: 7 };
      const flips = orientation === 'horizontal' ? spec.flipX : spec.flipY;
      for (const dx of [2, 4]) {
        const event: LayoutEvent = {
          kind: 'drag',
          affordanceId: 'span',
          payload: {
            dx,
            press: { point: { x: 20, y: 30 }, snap: { value: flips ? 6 : 2, pixels: 10, bounds } },
          },
        };
        expect(carryEvent(event, inward(spec)).payload.press?.snap).toEqual({
          value: 2,
          pixels: 10,
          bounds,
        });
      }
    }
  },
);

it.each([
  ['e-resize', { flipX: true }, 'w-resize'],
  ['n-resize', { flipY: true }, 's-resize'],
  ['ne-resize', { flipX: true, flipY: true }, 'sw-resize'],
  ['nwse-resize', { flipX: true }, 'nesw-resize'],
  ['ew-resize', { flipX: true }, 'ew-resize'],
] as const)('reflects the %s cursor in %j', (cursor, flips, shown) => {
  expect(carryAffordance({ ...seam, cursor }, outward({ inner, ...flips })).cursor).toBe(shown);
});
