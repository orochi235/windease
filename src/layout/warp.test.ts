import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { WindeaseError } from '../errors.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type {
  LayoutEvent,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  Rect,
  Size,
} from '../layout-types.js';
import { asNodeId } from '../node.js';
import type { LayoutPoint } from '../space.js';
import { Store } from '../store/index.js';
import { floatNode } from '../tear.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { dispatchStrategyAffordance } from '../test-utils/dispatch-strategy-affordance.js';
import { checkStrategyConfig } from './config-check.js';
import { desktopStrategy } from './desktop/index.js';
import { desktopResizeAnchor } from './desktop/resize-edge.js';
import { ZOOM_RECORD_KEY } from './desktop-controls.js';
import { floatingStrategy } from './floating.js';
import { carryAffordance, carryRect, outward } from './frame-fields.js';
import { GRID_CELLS } from './geometry-hooks.js';
import { gridStrategy } from './grid/index.js';
import { pageStrategy } from './page.js';
import { trackBury } from './seam-bury.js';
import { stackStrategy } from './stack.js';
import { stripStrategy } from './strip/index.js';
import { withLazyBounds } from './strip/reach.js';
import { invertEvent, invertFloatPoint } from './warp/invert.js';
import { mapResult, splitGridSeams } from './warp/map-result.js';
import {
  desktopResizeEdge,
  INVERT_FLOAT_GRAB,
  INVERT_TRANSLATION,
  type SwellPass,
  type TiltPass,
} from './warp/pass.js';
import { bow, mergeChannels, type Pass, swell, tilt, unwarpedPlacement, warp } from './warp.js';

it.each([
  ['n', 's'],
  ['nw', 'ne'],
] as const)(
  'uses the displayed resize edge when a mirror turns %s into %s',
  (encoded, displayed) => {
    expect(
      desktopResizeEdge({
        id: `desktop:resize:${encoded}:window`,
        kind: encoded.length === 1 ? 'resize-y' : 'resize-xy',
        rect: { x: 0, y: 0, z: 0, w: 10, h: 10 },
        hitEdge: displayed,
      }),
    ).toBe(displayed);
  },
);

it.each(['plain', 'pointer', 'viewport'])('inverts a raw-only drag with %s context', (context) => {
  const point = { x: 120, y: 40 };
  const viewport = { x: 20, y: 0, w: 400, h: 200 };
  const pass: Pass = {
    name: 'translate',
    moves: true,
    apply: (result) => result,
    invert: ({ x, y }) => ({ x: x - 20, y }),
  };
  const event: LayoutEvent = {
    kind: 'drag',
    affordanceId: 'drag',
    payload: { rawPoint: point, dx: 4 },
    ...(context === 'pointer' ? { layoutPointer: point } : {}),
    ...(context === 'viewport' ? { layoutViewport: viewport } : {}),
  };
  expect(invertEvent([pass], event, args()).payload).toEqual({
    rawPoint: { x: 100, y: 40 },
    dx: 4,
  });
});

it('uses only the extent of a previous pane when projecting a trial grab', () => {
  const passes = [swell({ axis: 'y', gain: 1.5 }), tilt({ tilt: 1 })];
  const input = args({ container: { w: 400, h: 400 }, pointer: { x: 150, y: 140 } });
  const point = { x: 150, y: 140 };
  const ratio = { x: 0.5, y: 0.5 };
  const previous = rect(0, 350, 80, 80);
  const expected = invertFloatPoint(passes, point, input, { w: 80, h: 80 }, 'a', ratio);
  const actual = invertFloatPoint(passes, point, input, previous, 'a', ratio);
  expect(actual.x).toBeCloseTo(expected.x);
  expect(actual.y).toBeCloseTo(expected.y);
});

it('keeps ordinary tilt depth when the base adds a sticky layer', () => {
  const pass = tilt({ tilt: 1 });
  const placements = { a: rect(0, 0, 100, 100), b: rect(0, 80, 100, 100) };
  const flat = pass.apply(resultOf(placements), args());
  const sticky = pass.apply(
    {
      ...resultOf({ ...placements, heading: { ...rect(100, 0, 100, 100), z: 4 } }),
      sticky: new Map([['heading', { y: 0 }]]),
    },
    args(),
  );
  expect(sticky.placements.get('a')?.z).toBe(flat.placements.get('a')?.z);
  expect(sticky.placements.get('b')?.z).toBe(flat.placements.get('b')?.z);
  expect(sticky.placements.get('heading')?.z).toBe(4);
});

it('delegates prototype float methods with their original receiver', () => {
  class Hook {
    keys = ['marker'];
    place() {
      return { placement: { marker: this.keys[0] } };
    }
    floats(child: LayoutItem) {
      return this.keys.includes(child.id);
    }
    hasImplicitPosition(child: LayoutItem) {
      return this.floats(child);
    }
    release() {
      expect(this).toBe(hook);
      return undefined;
    }
  }
  const hook = new Hook();
  const strategy = warp({ ...fixedStrategy({}), float: hook }, [bow(0.4)]);
  expect(
    strategy.float?.place({ id: 'marker', options: {}, state: undefined, at: { x: 0, y: 0 } }),
  ).toEqual({ placement: { marker: 'marker' } });
  expect(strategy.float?.floats?.(item('marker'), {})).toBe(true);
  expect(strategy.float?.hasImplicitPosition?.(item('other'), {})).toBe(false);
  strategy.float?.release?.({ id: 'marker', state: undefined });
  expect(
    warp({ ...fixedStrategy({}), float: { keys: [], place: () => ({ placement: {} }) } }, [
      bow(0.4),
    ]).float?.release,
  ).toBeUndefined();
});

const CONTAINER: Size = { w: 400, h: 200 };
const layoutArgs = { items: [], container: CONTAINER, state: undefined, options: {} };

const item = (id: string): LayoutItem => ({ id });

const args = (over: Partial<Parameters<Pass['apply']>[1]> = {}) => ({
  items: [],
  container: CONTAINER,
  state: undefined,
  options: {} as Record<string, unknown>,
  ...over,
});

const rect = (x: number, y: number, w = 0, h = 0): Rect => ({ x, y, z: 0, w, h });

const resultOf = (rects: Record<string, Rect>): LayoutResult<string> => ({
  placements: new Map(Object.entries(rects)),
  affordances: [],
});

/** A stub base strategy placing each item at a fixed rect, recording whatever
 *  `reduce` is handed so a gesture's inverted coordinates can be read back. */
function fixedStrategy(rects: Record<string, Rect>): LayoutStrategy<void, string> & {
  seen: LayoutEvent[];
} {
  const seen: LayoutEvent[] = [];
  return {
    name: 'fixed',
    seen,
    configSpec: { gap: 'number' },
    initialState: () => undefined,
    canAccept: (items) => items.length < 4,
    command: () => undefined,
    layout: () => resultOf(rects),
    reduce: (_state, event) => {
      seen.push(event);
    },
  };
}

/** Where `pass` sends the table-space point `p`, read off a zero-extent rect. */
function forward(pass: Pass, p: LayoutPoint, passArgs = args()): LayoutPoint {
  const out = pass.apply(resultOf({ a: rect(p.x, p.y) }), passArgs);
  const placed = out.placements.get('a');
  if (!placed) throw new Error('unplaced');
  return { x: placed.x, y: placed.y };
}

describe('tilt', () => {
  const camera = { tilt: 1.5, horizon: 0.3 };

  it('tilt: 0 leaves every rect identical and emits no channels', () => {
    const flat = resultOf({ a: rect(10, 20, 30, 40), b: rect(50, 60, 10, 10) });
    const out = tilt({ tilt: 0 }).apply(flat, args());
    expect(out.placements.get('a')).toEqual(rect(10, 20, 30, 40));
    expect(out.placements.get('b')).toEqual(rect(50, 60, 10, 10));
    expect(out.channels).toBeUndefined();
  });

  it('leaves the near edge fixed', () => {
    const sitting = rect(40, CONTAINER.h - 25, 60, 25);
    const out = tilt(camera).apply(resultOf({ a: sitting }), args());
    expect(out.placements.get('a')).toEqual({ ...sitting, z: 0 });
  });

  it('scales monotonically with depth and reports z in 0..1', () => {
    const rows = [0, 50, 100, 160].map((y) => rect(0, y, 100, 40));
    const out = tilt(camera).apply(
      resultOf({
        far: rows[0] as Rect,
        mid: rows[1] as Rect,
        near: rows[2] as Rect,
        edge: rows[3] as Rect,
      }),
      args(),
    );
    const scales = ['far', 'mid', 'near', 'edge'].map((id) => out.channels?.get(id)?.scale ?? 0);
    const depths = ['far', 'mid', 'near', 'edge'].map((id) => out.placements.get(id)?.z ?? -1);
    for (let i = 1; i < scales.length; i++) {
      expect(scales[i] as number).toBeGreaterThan(scales[i - 1] as number);
      expect(depths[i] as number).toBeLessThan(depths[i - 1] as number);
    }
    for (const z of depths) {
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThanOrEqual(1);
    }
    expect(depths[3]).toBe(0);
  });

  it('emits keystone as the far-to-near width ratio, never above 1', () => {
    const out = tilt(camera).apply(resultOf({ a: rect(0, 0, 100, 60) }), args());
    const keystone = out.channels?.get('a')?.keystone ?? 0;
    expect(keystone).toBeGreaterThan(0);
    expect(keystone).toBeLessThan(1);
  });

  it('scales the turned drawing with its warped slot', () => {
    const composed = warp(stripStrategy, [tilt({ tilt: 1 })]);
    const out = composed.layout({
      items: [{ id: 'card', hints: { preferredSize: { w: 100, h: 60 }, turn: 90 } }],
      container: CONTAINER,
      state: undefined,
      options: { crossAlign: 'start' },
    });
    const card = out.placements.get('card');
    expect(card?.turn?.w).toBeCloseTo(card!.h);
    expect(card?.turn?.h).toBeCloseTo(card!.w);
    expect(card?.turn?.deg).toBe(90);
  });

  it('projects affordance rects like any other rect', () => {
    const seam = { id: 's', kind: 'drag-x', rect: rect(10, 0, 4, 100) };
    const out = tilt(camera).apply({ placements: new Map(), affordances: [seam] }, args());
    expect(out.affordances[0]?.rect).not.toEqual(seam.rect);
    expect(out.affordances[0]?.id).toBe('s');
  });

  it('round-trips a grid of points through its inverse', () => {
    const pass = tilt(camera);
    for (const x of [0, 37, 200, 399]) {
      for (const y of [0, 25, 90, 150, 200]) {
        const screen = forward(pass, { x, y });
        const back = pass.invert?.({ x: screen.x, y: screen.y }, args());
        expect(back?.x).toBeCloseTo(x, 6);
        expect(back?.y).toBeCloseTo(y, 6);
      }
    }
  });

  it('reads an out-of-range horizon and a negative tilt as absent', () => {
    const wild = tilt({ tilt: -3, horizon: 1.4 });
    const flat = resultOf({ a: rect(0, 0, 10, 10) });
    expect(wild.apply(flat, args()).placements.get('a')).toEqual(rect(0, 0, 10, 10));
    const viaConfig = tilt({ tilt: 1 }).apply(flat, args({ options: { horizon: 0 } }));
    expect(viaConfig.placements.get('a')).toEqual(
      tilt({ tilt: 1 }).apply(flat, args()).placements.get('a'),
    );
  });

  it('takes container config over the camera it was built with', () => {
    const flat = resultOf({ a: rect(0, 0, 40, 40) });
    const built = tilt({ tilt: 2 }).apply(flat, args());
    const overridden = tilt({ tilt: 2 }).apply(flat, args({ options: { tilt: 0 } }));
    expect(overridden.placements.get('a')).toEqual(rect(0, 0, 40, 40));
    expect(built.placements.get('a')).not.toEqual(rect(0, 0, 40, 40));
  });
});

describe('swell', () => {
  const options = { reach: 120, gain: 1.6, lift: 20 };

  it('is the identity with no pointer', () => {
    const flat = resultOf({ a: rect(0, 0, 40, 40) });
    expect(swell(options).apply(flat, args())).toBe(flat);
  });

  it('is the identity with neither gain nor lift', () => {
    const flat = resultOf({ a: rect(0, 0, 40, 40) });
    expect(swell({ reach: 120 }).apply(flat, args({ pointer: { x: 20, y: 20 } }))).toBe(flat);
  });

  it('peaks under the cursor', () => {
    const run = resultOf({
      a: rect(0, 80, 40, 40),
      b: rect(60, 80, 40, 40),
      c: rect(120, 80, 40, 40),
    });
    const out = swell(options).apply(run, args({ pointer: { x: 80, y: 100 } }));
    const focus = ['a', 'b', 'c'].map((id) => out.channels?.get(id)?.focus ?? 0);
    expect(focus[1] as number).toBeGreaterThan(focus[0] as number);
    expect(focus[1] as number).toBeGreaterThan(focus[2] as number);
    expect(out.placements.get('b')?.w as number).toBeGreaterThan(40);
    expect(out.placements.get('b')?.y as number).toBeLessThan(80);
  });

  it('displaces a symmetric run to a sum of zero', () => {
    const centers = [40, 120, 200, 280, 360];
    const run = resultOf(
      Object.fromEntries(centers.map((c, i) => [`i${i}`, rect(c - 20, 80, 40, 40)])),
    );
    const cursor = 200;
    const out = swell(options).apply(run, args({ pointer: { x: cursor, y: 100 } }));
    let total = 0;
    for (const [id, placed] of out.placements) {
      const before = run.placements.get(id) as Rect;
      total += placed.x + placed.w / 2 - (before.x + before.w / 2);
    }
    expect(total).toBeCloseTo(0, 9);
  });

  it('round-trips a grid of points through its inverse', () => {
    const pass = swell(options);
    for (const cursor of [40, 200, 380]) {
      const passArgs = args({ pointer: { x: cursor, y: 100 } });
      for (const x of [0, 30, 110, 199, 250, 399]) {
        for (const y of [0, 60, 199]) {
          const screen = forward(pass, { x, y }, passArgs);
          const back = pass.invert?.(screen, passArgs);
          expect(back?.x).toBeCloseTo(x, 6);
          expect(back?.y).toBeCloseTo(y, 6);
        }
      }
    }
  });

  it('round-trips on the vertical axis too', () => {
    const pass = swell({ ...options, axis: 'y' });
    const passArgs = args({ pointer: { x: 50, y: 90 } });
    for (const y of [0, 45, 90, 140, 200]) {
      const screen = forward(pass, { x: 50, y }, passArgs);
      const back = pass.invert?.(screen, passArgs);
      expect(back?.y).toBeCloseTo(y, 6);
      expect(back?.x).toBeCloseTo(50, 6);
    }
  });

  it('round-trips with a shrinking gain', () => {
    const pass = swell({ reach: 150, gain: 0.5 });
    const passArgs = args({ pointer: { x: 200, y: 100 } });
    for (const x of [0, 100, 180, 200, 260, 399]) {
      const screen = forward(pass, { x, y: 100 }, passArgs);
      expect(pass.invert?.(screen, passArgs).x).toBeCloseTo(x, 6);
    }
  });

  it('leaves the cursor itself fixed', () => {
    const pass = swell(options);
    const passArgs = args({ pointer: { x: 175, y: 100 } });
    expect(forward(pass, { x: 175, y: 100 }, passArgs).x).toBeCloseTo(175, 9);
  });
});

describe('bow', () => {
  const run = resultOf({
    a: rect(0, 0, 40, 60),
    b: rect(50, 0, 40, 60),
    c: rect(100, 0, 40, 60),
  });

  it('touches no rect and needs no inverse', () => {
    const pass = bow(0.4);
    const out = pass.apply(run, args());
    expect(pass.moves).toBe(false);
    expect(pass.invert).toBeUndefined();
    for (const [id, placed] of out.placements) expect(placed).toEqual(run.placements.get(id));
  });

  it('fans angles symmetrically about the middle of the run', () => {
    const out = bow(0.4).apply(run, args());
    const angles = ['a', 'b', 'c'].map((id) => out.channels?.get(id)?.angle ?? Number.NaN);
    expect(angles[0] as number).toBeLessThan(0);
    expect(angles[1]).toBeCloseTo(0, 9);
    expect(angles[2] as number).toBeGreaterThan(0);
    expect((angles[0] as number) + (angles[2] as number)).toBeCloseTo(0, 9);
  });

  it('bends further with a larger amount', () => {
    const gentle = bow(0.2).apply(run, args()).channels?.get('c')?.angle ?? 0;
    const sharp = bow(0.8).apply(run, args()).channels?.get('c')?.angle ?? 0;
    expect(sharp).toBeGreaterThan(gentle);
  });

  it('is the identity at amount 0, on an empty run and on a single child', () => {
    expect(bow(0).apply(run, args()).channels).toBeUndefined();
    expect(bow(0.4).apply(resultOf({}), args()).channels).toBeUndefined();
    expect(bow(0.4).apply(resultOf({ a: rect(0, 0, 10, 10) }), args()).channels).toBeUndefined();
  });
});

it('restacks a frozen track once across lanes when tilt is applied twice', () => {
  const lens = tilt({ tilt: 1 });
  const input = args({ container: { w: 400, h: 400 } });
  const flat = resultOf({
    farLeft: rect(0, 170, 100, 100),
    farRight: rect(100, 170, 100, 100),
    nearLeft: rect(0, 300, 100, 100),
    nearRight: rect(100, 300, 100, 100),
  });
  flat.sticky = new Map([
    ['farLeft', { x: 0 }],
    ['farRight', { x: 100 }],
    ['nearLeft', { x: 0 }],
    ['nearRight', { x: 100 }],
  ]);
  const result = lens.apply(lens.apply(flat, input), input);
  expect(result.sticky?.get('nearRight')?.x).toBeCloseTo(result.placements.get('nearLeft')!.w);
  expect(result.sticky?.get('farRight')?.x).toBeCloseTo(result.placements.get('farLeft')!.w);
});

it.each([
  ['x', -0.1],
  ['x', 1.1],
  ['y', -0.1],
  ['y', 1.1],
] as const)('inverts a swelled %s grab through padding at ratio %s', (axis, offset) => {
  const lens = swell({ axis, gain: 2, reach: 100 }) as SwellPass;
  const input = args({ pointer: { x: 100, y: 100 } });
  const pane = rect(70, 70, 40, 40);
  const shown = lens.apply(resultOf({ pane }), input).placements.get('pane')!;
  const ratio = { x: axis === 'x' ? offset : 0.5, y: axis === 'y' ? offset : 0.5 };
  const flat = { x: pane.x + pane.w * ratio.x, y: pane.y + pane.h * ratio.y };
  const point = { x: shown.x + shown.w * ratio.x, y: shown.y + shown.h * ratio.y };
  const floating = lens[INVERT_FLOAT_GRAB](point, pane, ratio, input);
  expect(floating[axis]).toBeCloseTo(flat[axis]);
  const moved = lens[INVERT_TRANSLATION](point, flat, pane, input, { screen: point, ratio });
  expect(moved[axis]).toBeCloseTo(flat[axis]);
});

describe('channels', () => {
  it('projects a free-standing frame at the same depth when a badge references it', () => {
    const lens = tilt({ tilt: 1 });
    const original = resultOf({ a: rect(0, 300, 100, 100) });
    const frame = { x: 'fx', y: 'fy', w: 'fw', h: 'fh' };
    const badge = { x: 'bx', y: 'by', w: 'bw', h: 'bh', enclosing: 'fx' };
    original.channels = new Map([['a', { fx: 20, fy: 120, fw: 80, fh: 30 }]]);
    const before = lens.apply({ ...original, channelRects: [frame] }, args());
    original.channels.get('a')!.bx = 25;
    Object.assign(original.channels.get('a')!, { by: 125, bw: 10, bh: 10 });
    const after = lens.apply({ ...original, channelRects: [frame, badge] }, args());
    expect(after.channels?.get('a')).toMatchObject(before.channels!.get('a')!);
  });

  it.each([false, true])('keeps equal channel bounds separate (reverse=%s)', (reverse) => {
    const original = resultOf({ near: rect(0, 300, 100, 100), far: rect(0, 0, 100, 100) });
    if (reverse) original.placements = new Map([...original.placements].reverse());
    original.channelRects = [
      { x: 'ax', y: 'ay', w: 'aw', h: 'ah', enclosing: { pane: true } },
      { x: 'bx', y: 'by', w: 'bw', h: 'bh', enclosing: { pane: true } },
    ];
    original.channels = new Map([
      ['near', { ax: 10, ay: 100, aw: 50, ah: 20 }],
      ['far', { bx: 10, by: 100, bw: 50, bh: 20 }],
      ['hidden', { ax: 10, ay: 100, aw: 50, ah: 20 }],
    ]);
    const shown = tilt({ tilt: 1 }).apply(original, args()).channels!;
    expect(shown.get('hidden')?.aw).toBe(shown.get('near')?.aw);
  });

  it('tilts a marker at its own depth even when another channel rectangle contains it', () => {
    const lens = tilt({ tilt: 1 });
    const region = rect(30, 20, 130, 110);
    const marker = rect(50, 40, 20, 10);
    const original = resultOf({ a: region });
    original.channelRects = [
      { x: 'regionX', y: 'regionY', w: 'regionW', h: 'regionH' },
      { x: 'markX', y: 'markY', w: 'markW', h: 'markH' },
    ];
    original.channels = new Map([
      [
        'a',
        {
          regionX: region.x,
          regionY: region.y,
          regionW: region.w,
          regionH: region.h,
          markX: marker.x,
          markY: marker.y,
          markW: marker.w,
          markH: marker.h,
        },
      ],
    ]);
    const expected = lens.apply(resultOf({ a: marker }), args()).placements.get('a')!;
    expect(lens.apply(original, args()).channels?.get('a')).toMatchObject({
      markX: expected.x,
      markY: expected.y,
      markW: expected.w,
      markH: expected.h,
    });
  });

  it.each([
    ['outermost first', [0, 1, 2]],
    ['innermost first', [2, 1, 0]],
  ])('keeps a badge on the inset frame it is attached to, declared %s', (_name, order) => {
    const keysOf = (name: string, enclosing?: string) => ({
      x: `${name}X`,
      y: `${name}Y`,
      w: `${name}W`,
      h: `${name}H`,
      ...(enclosing ? { enclosing: `${enclosing}X` } : {}),
    });
    const chain = [keysOf('frame'), keysOf('inset', 'frame'), keysOf('badge', 'inset')];
    const inset = rect(50, 30, 60, 40);
    const values: Record<string, number> = {};
    for (const [name, r] of [
      ['frame', rect(20, 10, 120, 100)],
      ['inset', inset],
      ['badge', inset],
    ] as const) {
      Object.assign(values, {
        [`${name}X`]: r.x,
        [`${name}Y`]: r.y,
        [`${name}W`]: r.w,
        [`${name}H`]: r.h,
      });
    }
    const flat: LayoutResult<string> = {
      ...resultOf({}),
      channels: new Map([['slot', values]]),
      channelRects: order.map((i) => chain[i]!),
    };
    const shown = tilt({ tilt: 1 }).apply(flat, args()).channels!.get('slot')!;
    // A quarter of the way across the frame before and after.
    expect(shown.frameW).not.toBe(120);
    expect((shown.insetX! - shown.frameX!) / shown.frameW!).toBeCloseTo(0.25, 9);
    for (const side of ['X', 'Y', 'W', 'H'])
      expect(shown[`badge${side}`]).toBeCloseTo(shown[`inset${side}`]!, 9);
  });

  it('merges rather than clobbers when two passes write for the same id', () => {
    const run = resultOf({ a: rect(0, 80, 40, 40), b: rect(60, 80, 40, 40) });
    const bowed = bow(0.4).apply(run, args());
    const swelled = swell({ reach: 200, gain: 1.5 }).apply(
      bowed,
      args({ pointer: { x: 20, y: 100 } }),
    );
    const a = swelled.channels?.get('a');
    expect(a?.angle).toBeLessThan(0);
    expect(a?.focus).toBeGreaterThan(0);
  });

  it('mergeChannels leaves its inputs alone', () => {
    const base = new Map([['a', { angle: 4 }]]);
    const merged = mergeChannels(base, new Map([['a', { focus: 1 }]]));
    expect(merged.get('a')).toEqual({ angle: 4, focus: 1 });
    expect(base.get('a')).toEqual({ angle: 4 });
  });
});

describe('warp', () => {
  it('refuses a pass that moves rects without an inverse', () => {
    const lopsided: Pass = { name: 'shove', moves: true, apply: (r) => r };
    expect(() => warp(fixedStrategy({}), [lopsided])).toThrow(WindeaseError);
    expect(() => warp(fixedStrategy({}), [lopsided])).toThrow(/shove/);
  });

  it('accepts a pass that moves nothing and omits an inverse', () => {
    expect(() => warp(fixedStrategy({}), [bow(0.4)])).not.toThrow();
  });

  it('names itself for the base and its passes, and merges configSpec', () => {
    const composed = warp(fixedStrategy({}), [bow(0.4), tilt({ tilt: 1 })]);
    expect(composed.name).toBe('warp(fixed, bow, tilt)');
    expect(composed.configSpec?.gap).toBe('number');
    expect(composed.configSpec?.bow).toBe('number');
    expect(composed.configSpec?.horizon).toBe('number');
  });

  it('forwards initialState, canAccept and command', () => {
    const composed = warp(fixedStrategy({}), [tilt({ tilt: 1 })]);
    expect(composed.initialState?.([], {})).toBeUndefined();
    expect(composed.canAccept?.([item('a')], {})).toBe(true);
    expect(composed.canAccept?.([item('a'), item('b'), item('c'), item('d')], {})).toBe(false);
    expect(
      composed.command?.(undefined, { type: 'noop' }, { ...args(), items: [] }),
    ).toBeUndefined();
  });

  it('reports what a moving pass pushed past the container as overflow', () => {
    // Two rects filling the row exactly, so the base strategy reports nothing.
    const base = fixedStrategy({ a: rect(0, 0, 200, 40), b: rect(200, 0, 200, 40) });
    const composed = warp(base, [swell({ reach: 100, gain: 2 })]);
    const flat = composed.layout({
      items: [],
      container: CONTAINER,
      state: undefined,
      options: {},
    });
    expect(flat.overflow).toBeUndefined();

    const swelled = composed.layout({
      items: [],
      container: CONTAINER,
      state: undefined,
      options: {},
      pointer: { x: 200, y: 20 },
    });
    // The run parts around the cursor: past the right edge, and to the left of
    // the origin, which a host can only reach by moving it.
    expect(swelled.overflow?.w).toBeGreaterThan(0);
    expect(swelled.overflow?.left).toBeGreaterThan(0);
  });

  it('uses the flat content scroll extent when tilt changes viewport geometry', () => {
    const input = {
      items: ['a', 'b', 'c'].map((id) => ({
        id,
        hints: { preferredSize: { w: 110, h: 50 }, aspect: 2.2 },
      })),
      container: { w: 300, h: 200 },
      state: undefined,
      options: { overflowMode: 'scroll', crossAlign: 'start' },
    };
    const composed = warp(stripStrategy, [tilt({ tilt: 1 })]);
    const flat = stripStrategy.layout(input);
    const warped = composed.layout(input);
    expect(warped.placements.get('c')!.x + warped.placements.get('c')!.w).toBeLessThan(300);
    expect(warped.overflow).toEqual(flat.overflow);
    expect(warped.overflow?.w).toBe(30);
  });

  it('includes overflow from swell when the same warp also tilts', () => {
    const base = fixedStrategy({ a: rect(0, 0, 400, 50) });
    const swelling = swell({ reach: 240, gain: 2 });
    const input = { ...args(), state: undefined, pointer: { x: 200, y: 60 } };
    const swellOnly = warp(base, [swelling]).layout(input);
    const combined = warp(base, [tilt({ tilt: 1 }), swelling]).layout(input);
    expect(swellOnly.overflow?.w).toBeGreaterThan(0);
    expect(combined.overflow).toEqual(swellOnly.overflow);
  });

  it('hits a visible grid cell through its drawn rect', () => {
    const composed = warp(gridStrategy, [tilt({ tilt: 1 })]);
    const items = [item('a'), item('b')];
    const input = {
      items,
      container: { w: 200, h: 200 },
      options: { cols: 1 },
      sourceId: 'a',
      point: { x: 100, y: 20 },
    };
    expect(composed.cellAt?.(input)).toEqual({ col: 0, row: 0 });
    expect(composed.cellAt?.({ ...input, sourceId: 'b' })).toBeUndefined();
    expect(composed.cellAt?.({ ...input, point: { x: 100, y: 10 } })).toBeUndefined();
  });

  it('keeps the overflow the base reported when no pass adds to it', () => {
    const base = fixedStrategy({ a: rect(0, 0, 100, 40) });
    const withOverflow: LayoutStrategy<void, string> = {
      ...base,
      layout: (input) => ({ ...base.layout(input), overflow: { w: 500, h: 0 } }),
    };
    const composed = warp(withOverflow, [bow(0.4)]);
    const out = composed.layout({ items: [], container: CONTAINER, state: undefined, options: {} });
    expect(out.overflow?.w).toBe(500);
  });

  it('runs passes in order over the base result', () => {
    const base = fixedStrategy({ a: rect(0, 0, 100, 40), b: rect(0, 160, 100, 40) });
    const composed = warp(base, [tilt({ tilt: 1.5 })]);
    const out = composed.layout({ items: [], container: CONTAINER, state: undefined, options: {} });
    expect(out.placements.get('b')).toEqual(rect(0, 160, 100, 40));
    expect((out.placements.get('a') as Rect).w).toBeLessThan(100);
    expect(out.channels?.get('a')?.scale).toBeLessThan(1);
  });

  it('hands the base strategy table space for a screen-space drag, at three depths', () => {
    const base = fixedStrategy({});
    const camera = { tilt: 1.8, horizon: 0.2 };
    const composed = warp(base, [tilt(camera)]);
    const pass = tilt(camera);
    for (const depth of [0, 100, 195]) {
      const table = { x: 260, y: depth };
      const screen = forward(pass, table);
      composed.reduce?.(
        undefined,
        {
          affordanceId: 's',
          kind: 'drag',
          payload: { point: screen, dx: 0, dy: 0 },
        },
        { container: CONTAINER, options: {}, items: [] },
      );
      const seen = base.seen[base.seen.length - 1];
      expect(seen?.payload.point?.x).toBeCloseTo(table.x, 6);
      expect(seen?.payload.point?.y).toBeCloseTo(table.y, 6);
    }
  });

  it('inverts a delta as the difference between the pointer’s two positions', () => {
    const base = fixedStrategy({});
    const camera = { tilt: 1.8, horizon: 0.2 };
    const composed = warp(base, [tilt(camera)]);
    const pass = tilt(camera);
    const from = { x: 100, y: 40 };
    const to = { x: 160, y: 120 };
    const screenFrom = forward(pass, from);
    const screenTo = forward(pass, to);
    composed.reduce?.(
      undefined,
      {
        affordanceId: 's',
        kind: 'drag',
        payload: {
          point: screenTo,
          dx: screenTo.x - screenFrom.x,
          dy: screenTo.y - screenFrom.y,
        },
      },
      { container: CONTAINER, options: {}, items: [] },
    );
    const seen = base.seen[0];
    expect(seen?.payload.dx).toBeCloseTo(to.x - from.x, 6);
    expect(seen?.payload.dy).toBeCloseTo(to.y - from.y, 6);
  });

  it('passes a pointless event through untouched', () => {
    const base = fixedStrategy({});
    const composed = warp(base, [tilt({ tilt: 1.8 })]);
    const event: LayoutEvent = { affordanceId: 's', kind: 'drag', payload: { dx: 12 } };
    composed.reduce?.(undefined, event, { container: CONTAINER, options: {}, items: [] });
    expect(base.seen[0]).toBe(event);
  });

  it('forwards the hover pointer in the inner warp frame during a drag', () => {
    const base = fixedStrategy({});
    const slant = tilt({ tilt: 1 });
    const bulge = swell({ reach: 200, gain: 2 });
    const composed = warp(warp(base, [bulge]), [slant]);
    const layoutPointer = forward(slant, { x: 120, y: 70 });
    const table = { x: 180, y: 90 };
    const shown = forward(slant, forward(bulge, table, args({ pointer: { x: 120, y: 70 } })));
    composed.reduce?.(
      undefined,
      { affordanceId: 's', kind: 'drag', layoutPointer, payload: { point: shown, dx: 2 } },
      args(),
    );
    expect(base.seen[0]?.layoutPointer?.x).toBeCloseTo(120);
    expect(base.seen[0]?.payload.point?.x).toBeCloseTo(table.x);
    expect(base.seen[0]?.payload.point?.y).toBeCloseTo(table.y);
  });

  it('carries the pointer back into each pass’s own space', () => {
    const base = fixedStrategy({ a: rect(180, 100, 40, 40) });
    const camera = { tilt: 1.5, horizon: 0.25 };
    const composed = warp(base, [swell({ reach: 200, gain: 2 }), tilt(camera)]);
    const table = { x: 200, y: 100 };
    const screen = forward(tilt(camera), table);
    const out = composed.layout({
      items: [item('a')],
      container: CONTAINER,
      state: undefined,
      options: {},
      pointer: screen,
    });
    // The child is centered on the table-space cursor, so swell must have seen
    // the pointer un-projected: full focus, not a fraction of it.
    expect(out.channels?.get('a')?.focus).toBeCloseTo(1, 6);
  });

  it('is the identity over an empty run', () => {
    const composed = warp(fixedStrategy({}), [bow(0.4), swell({ gain: 2 }), tilt({ tilt: 1 })]);
    const out = composed.layout({
      items: [],
      container: CONTAINER,
      state: undefined,
      options: {},
      pointer: { x: 10, y: 10 },
    });
    expect(out.placements.size).toBe(0);
    expect(out.affordances).toEqual([]);
  });
});

describe('warp uses the geometry that is drawn', () => {
  it('magnifies a turned drawing with its swell footprint', () => {
    const strategy = warp(stripStrategy, [swell({ gain: 2 })]);
    const input = {
      items: [{ id: 'card', hints: { preferredSize: { w: 100, h: 60 }, turn: 90 } }],
      container: CONTAINER,
      state: undefined,
      options: { crossAlign: 'start' },
    };
    const flat = strategy.layout(input).placements.get('card')!;
    const risen = strategy.layout({ ...input, pointer: { x: 30, y: 50 } }).placements.get('card')!;
    expect(risen.w).toBeGreaterThan(flat.w);
    expect(risen.turn!.w).toBeGreaterThan(flat.turn!.w);
    expect(risen.turn!.h).toBeCloseTo(risen.w);
  });

  it('keeps seam bounds lazy across a moving pass', () => {
    let measured = 0;
    const base = fixedStrategy({ a: rect(0, 0, 100, 100) });
    const flat = base.layout(layoutArgs);
    const bounds = {
      orientation: 'horizontal' as const,
      valueNow: 100,
      valueMin: 0,
      valueMax: 200,
      atMin: false,
      atMax: false,
    };
    const seam = withLazyBounds({ id: 'seam', kind: 'resize-x', rect: rect(98, 0, 4, 100) }, () => {
      measured++;
      return bounds;
    });
    base.layout = () => ({ ...flat, affordances: [seam] });
    const shown = warp(base, [swell({ gain: 2 })]).layout({
      ...layoutArgs,
      pointer: { x: 50, y: 50 },
    });
    expect(measured).toBe(0);
    expect(shown.affordances[0]?.bounds).toEqual(bounds);
    expect(shown.affordances[0]?.bounds).toEqual(bounds);
    expect(measured).toBe(1);
  });

  it('keeps swell divider IDs and dispatch stable as a pointer arrives and leaves', () => {
    const strategy = warp(gridStrategy, [swell({ lift: 40 })]);
    const input = {
      items: ['a', 'b', 'c', 'd'].map(item),
      container: { w: 200, h: 400 },
      options: { cols: 2, resizable: true, tracks: { cols: [100, 100], rows: [100, 100] } },
      state: undefined,
    };
    const store = new Store();
    const parentId = asNodeId('grid');
    store.registerNode(
      createNode({
        id: parentId,
        container: { strategyId: 'grid', config: input.options },
      }),
    );
    for (const [step, pointer] of [undefined, { x: 50, y: 50 }, undefined].entries()) {
      const options = store.truth.getNode(parentId)!.container!.config as Record<string, unknown>;
      const result = strategy.layout({ ...input, options, ...(pointer ? { pointer } : {}) });
      const affordance = result.affordances.find(({ id }) => id === 'track-y-0:col-0');
      expect(affordance).toBeDefined();
      dispatchStrategyAffordance(strategy, {
        ...input,
        options,
        store,
        parentId,
        affordance: affordance!,
        event: {
          affordanceId: affordance!.id,
          kind: 'drag',
          payload: { dy: 5 },
          ...(pointer ? { layoutPointer: pointer } : {}),
        },
      });
      expect(store.truth.getNode(parentId)!.container!.config).toMatchObject({
        tracks: { rows: [105 + 5 * step, 100] },
      });
    }
  });

  it.each(['overlap', 'sticky'] as const)(
    'keeps the tilted band in its owner frame (%s)',
    (scenario) => {
      const items: LayoutItem[] =
        scenario === 'overlap'
          ? ['a', 'b', 'c', 'd'].map(item)
          : [
              { id: 'body', placement: { cell: { col: 0, row: 0 }, span: { rows: 2 } } },
              { id: 'heading', placement: { cell: { col: 1, row: 0 }, sticky: 'y' } },
              { id: 'below', placement: { cell: { col: 1, row: 1 } } },
            ];
      const result = warp(gridStrategy, [tilt({ tilt: 1, horizon: 0.1 })]).layout({
        items,
        container: { w: 400, h: 400 },
        options: {
          gap: scenario === 'overlap' ? -20 : 0,
          overflowMode: 'scroll',
          resizable: true,
          tracks: { cols: [100, 100], rows: [100, 100] },
        },
        state: undefined,
      });
      const band = result.affordances.find(({ id }) => id === 'track-x-0:row-0')!;
      const owner = result.placements.get(scenario === 'overlap' ? 'a' : 'heading')!;
      expect(band.rect.y + band.rect.h).toBeCloseTo(owner.y + owner.h);
      if (scenario === 'sticky') {
        expect(band.rect.x + band.rect.w / 2).toBeCloseTo(owner.x);
        expect(band.sticky?.y).toBeCloseTo(0);
      }
    },
  );

  it.each([
    ['scale', tilt({ tilt: 1 })],
    ['angle', bow(0.4)],
  ] as const)('traces a collision with the pass channel %s', (key, pass) => {
    const trace = captureTrace('layout');
    for (const h of [key, 'badgeH']) {
      const base = fixedStrategy({ a: rect(0, 0, 100, 100), b: rect(100, 0, 100, 100) });
      const flat = base.layout(layoutArgs);
      base.layout = () => ({
        ...flat,
        channelRects: [{ x: 'badgeX', y: 'badgeY', w: 'badgeW', h }],
        channels: new Map([['a', { badgeX: 5, badgeY: 5, badgeW: 20, [h]: 10 }]]),
      });
      warp(base, [pass]).layout(layoutArgs);
    }
    expect(trace.matching(new RegExp(`pass channels reuse rectangle keys: ${key}`))).toHaveLength(
      1,
    );
  });

  it.each([tilt({ tilt: 1 }), swell({ gain: 2 })])(
    'projects a frozen reveal with its sticky pane under $name',
    (pass) => {
      const input = {
        items: [
          { id: 'a', placement: { size: { w: 100, h: 100 } }, hints: { aspect: 1 } },
          { id: 'c', placement: { size: { w: 200, h: 200 }, sticky: true }, hints: { aspect: 1 } },
        ],
        hidden: [{ id: 'b', before: 1 }],
        container: { w: 250, h: 400 },
        options: {
          crossAlign: 'start',
          gap: 0,
          resizeMode: 'neighbor',
          overshoot: 'hide',
          overflowMode: 'scroll',
        },
        pointer: { x: 200, y: 100 },
        state: undefined,
      };
      const flat = stripStrategy.layout(input);
      const shown = warp(stripStrategy, [pass]).layout(input);
      const from = flat.placements.get('c')!;
      const to = shown.placements.get('c')!;
      const original = flat.affordances.find(({ reveal }) => reveal)!;
      const reveal = shown.affordances.find(({ reveal }) => reveal)!;
      const relativeX = ((original.rect.x - from.x) * to.w) / from.w;
      expect(reveal.rect.x).toBeCloseTo(to.x + relativeX);
      expect(reveal.rect.y).toBeCloseTo(to.y + ((original.rect.y - from.y) * to.h) / from.h);
      expect(reveal.rect.h).toBeCloseTo((original.rect.h * to.h) / from.h);
      expect(reveal.sticky?.x).toBeCloseTo(shown.sticky!.get('c')!.x! + relativeX);
    },
  );

  it.each([100, 300])('inverts a tall custom grip drawn at y=%s in its own frame', (y) => {
    const pass = tilt({ tilt: 1 });
    const input = args({ container: { w: 400, h: 400 } });
    const grip = { id: 'grip', kind: 'resize-y', rect: rect(100, y, 4, 100) } as const;
    const draw = (affordance: typeof grip) =>
      pass.apply({ ...resultOf({}), affordances: [affordance] }, input).affordances[0]!.rect;
    const shown = draw(grip);
    const point = { x: shown.x + shown.w / 2, y: shown.y + shown.h / 2 + 30 };
    const flat = pass.invertAffordance!(point, grip.rect, shown, input, grip);
    const moved = draw({ ...grip, rect: { ...grip.rect, y: flat.y - grip.rect.h / 2 } });
    expect(moved.y + moved.h / 2).toBeCloseTo(point.y);
  });

  it.each([tilt({ tilt: 1 }), swell({ axis: 'y', gain: 2 })])(
    'inverts first, middle and last slices at their shared divider under $name',
    (pass) => {
      const input = args({ container: { w: 400, h: 400 }, pointer: { x: 100, y: 170 } });
      const panes = resultOf({ a: rect(0, 50, 100, 100) });
      for (const index of [0, 1, 2]) {
        const grip = {
          id: `slice-${index}`,
          kind: 'resize-y',
          childId: 'a',
          rect: rect(0, 144 + 4 * index, 100, 4),
          seamSlice: { index, count: 3 },
        } as const;
        const shown = pass.apply({ ...panes, affordances: [grip] }, input).affordances[0]!.rect;
        const point = { x: shown.x, y: shown.y + shown.h * (1.5 - index) };
        const flat = pass.invertAffordance!(point, grip.rect, shown, input, grip);
        expect(flat.y).toBeCloseTo(150);
      }
    },
  );

  it.each([tilt({ tilt: 1, vanishX: 0 }), swell({ gain: 2, reach: 100 })])(
    'preserves the drawn gap before scrolling adjacent frozen tracks under $name',
    (pass) => {
      const result = warp(gridStrategy, [pass]).layout({
        items: [0, 1].map((col) => ({
          id: String(col),
          placement: { cell: { col, row: 0 }, sticky: 'x' },
        })),
        container: { w: 400, h: 400 },
        state: undefined,
        pointer: { x: 0, y: 0 },
        options: { cols: 2, gap: 20, tracks: { cols: [100, 100], rows: [100] } },
      });
      expect(result.sticky!.get('1')!.x).toBeCloseTo(result.placements.get('1')!.x);
    },
  );

  it('restacks coincident frozen tracks in track order', () => {
    const items = [0, 1, 2].map((col) => ({
      id: String(col),
      placement: { cell: { col, row: 0 }, sticky: 'x' },
    }));
    const strategy = warp(gridStrategy, [swell({ gain: 2 })]);
    const inset = (items: LayoutItem[]) =>
      strategy
        .layout({
          items,
          container: { w: 400, h: 400 },
          state: undefined,
          pointer: { x: 0, y: 0 },
          options: { cols: 3, gap: -30, tracks: { cols: [20, 100, 100], rows: [100] } },
        })
        .sticky!.get('2')!.x;
    expect(inset(items)).toBeCloseTo(inset([...items].reverse())!);
  });

  it('keeps a tilted reveal handle beside the seam that opens its slot', () => {
    const result = warp(stripStrategy, [tilt({ tilt: 2 })]).layout({
      items: ['a', 'c'].map((id) => ({
        id,
        placement: { size: { w: 100, h: 100 } },
        hints: { aspect: 1 },
      })),
      hidden: [{ id: 'b', before: 1 }],
      container: { w: 400, h: 400 },
      options: { crossAlign: 'start', gap: 0, resizeMode: 'neighbor', overshoot: 'hide' },
      state: undefined,
    });
    const seam = result.affordances.find(({ childId, reveal }) => childId === 'a' && !reveal)!;
    const reveal = result.affordances.find(({ childId }) => childId === 'b')!;
    expect(reveal.rect.x).toBeCloseTo(seam.rect.x + seam.rect.w);
  });

  it('keeps an empty tilted band whole when another row overlaps it', () => {
    const pass = tilt({ tilt: 1 });
    const input = {
      items: [
        { id: 'a', placement: { cell: { col: 0, row: 0 } } },
        { id: 'b', placement: { cell: { col: 2, row: 1 } } },
      ],
      container: { w: 400, h: 400 },
      state: undefined,
      options: {
        gap: -20,
        cols: 3,
        resizable: true,
        tracks: { cols: [100, 100, 100], rows: [100, 100] },
      },
    };
    const id = 'track-x-0:row-1';
    const flat = splitGridSeams(gridStrategy.layout(input)).affordances.find((a) => a.id === id)!;
    const alone = pass.apply({ ...resultOf({}), affordances: [flat] }, args(input)).affordances[0]!;
    const shown = warp(gridStrategy, [pass])
      .layout(input)
      .affordances.find((a) => a.id === id)!;
    expect(shown.rect.h).toBeCloseTo(alone.rect.h);
  });

  it('covers both drawn edges of a divider between cells under swell', () => {
    const result = warp(gridStrategy, [swell({ gain: 2, reach: 50 })]).layout({
      items: [item('a'), item('b')],
      container: { w: 200, h: 100 },
      pointer: { x: 150, y: 50 },
      state: undefined,
      options: { cols: 2, gap: 0, resizable: true, tracks: { cols: [100, 100], rows: [100] } },
    });
    const handle = result.affordances.find(({ id }) => id === 'track-x-0')!.rect;
    const larger = result.placements.get('b')!;
    expect(handle.y).toBeCloseTo(larger.y);
    expect(handle.h).toBeCloseTo(larger.h);
  });

  it('keeps a tilted divider stable when explicitly placed cells are reordered', () => {
    const items = [
      { id: 'a', placement: { cell: { col: 0, row: 0 }, span: { rows: 2 } } },
      { id: 'b', placement: { cell: { col: 1, row: 0 } } },
      { id: 'c', placement: { cell: { col: 1, row: 1 } } },
    ];
    const strategy = warp(gridStrategy, [tilt({ tilt: 1 })]);
    const band = (items: LayoutItem[]) =>
      strategy
        .layout({
          items,
          container: { w: 400, h: 400 },
          state: undefined,
          options: {
            cols: 2,
            gap: 0,
            resizable: true,
            tracks: { cols: [100, 100], rows: [100, 100] },
          },
        })
        .affordances.find(({ id }) => id === 'track-x-0:row-0')!.rect;
    expect(band(items)).toEqual(band([...items].reverse()));
  });

  it('gives a swelling row seam one hit region per visible column and one keyboard group', () => {
    const strategy = warp(gridStrategy, [swell({ reach: 80, lift: 40 })]);
    const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    const input = {
      items,
      container: { w: 200, h: 200 },
      options: { cols: 2, resizable: true, tracks: { cols: [100, 100], rows: [100, 100] } },
      state: undefined,
      pointer: { x: 50, y: 50 },
    };
    const { affordances, placements } = strategy.layout(input);
    const seams = affordances.filter(({ id }) => id.startsWith('track-y-0'));
    expect(seams.map(({ id, keyboardGroup }) => [id, keyboardGroup])).toEqual([
      ['track-y-0:col-0', 'track-y-0'],
      ['track-y-0:col-1', 'track-y-0'],
    ]);
    for (const [i, id] of ['a', 'b'].entries()) {
      const pane = placements.get(id)!;
      const { rect } = seams[i]!;
      expect(rect.y + rect.h / 2).toBeCloseTo(pane.y + pane.h);
    }
  });

  it('inverts a drop against the actual lifted cell rectangle', () => {
    const strategy = warp(gridStrategy, [swell({ reach: 120, lift: 28 })]);
    const items = [
      { id: 'drag', placement: { cell: { col: 0, row: 0 } } },
      { id: 'other', placement: { cell: { col: 1, row: 1 } } },
    ];
    const point = { x: 1, y: 80 };
    const layout = {
      items,
      container: { w: 200, h: 200 },
      options: { cols: 2, cell: { w: 100, h: 100 } },
      pointer: point,
    };
    const rect = strategy.layout({ ...layout, state: undefined }).placements.get('drag')!;
    expect(rect.y).toBeLessThan(0);
    expect(rect.y + rect.h).toBeGreaterThan(80);
    expect(strategy.cellAt?.({ ...layout, point, sourceId: 'drag' })).toEqual({ col: 0, row: 0 });
  });

  it('uses the host’s actual hover input instead of the candidate drop point', () => {
    const zone = asNodeId('zone');
    const occupied = asNodeId('occupied');
    const strategy = warp(gridStrategy, [swell({ lift: 40 })]);
    const store = new Store();
    store.registerNode(
      createNode({
        id: zone,
        kind: 'zone',
        container: { strategyId: 'warped-grid', config: { cols: 1, cell: { w: 100, h: 100 } } },
      }),
    );
    store.registerNode(
      createNode({ id: occupied, parentId: zone, placement: { cell: { col: 0, row: 1 } } }),
    );
    store.showNode(occupied);
    const host = new ContainerHost(store, zone, new Map([['warped-grid', strategy as never]]));
    host.setViewport({ w: 100, h: 200 });
    const point = { x: 50, y: 80 };
    expect(host.cellAt(point)).toEqual({ col: 0, row: 0 });
    host.setPointer(point);
    expect(host.cellAt(point)).toBeUndefined();
    host.destroy();
  });

  it('does not add scrolling to a clipped desktop while swell is inactive', () => {
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [swell({ gain: 2 })]);
    const items = [{ id: 'window', placement: { x: 350, y: 0, size: { w: 100, h: 80 } } }];
    const options = { overflowMode: 'clip' };
    const result = strategy.layout({
      items,
      container: CONTAINER,
      options,
      state: desktop.initialState(items, options),
    });
    expect(result.placements.get('window')).toMatchObject({ x: 350, w: 100 });
    expect(result.overflow).toBeUndefined();
  });

  it('applies a desktop window’s tilt transform to its title and resize handles', () => {
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [tilt({ tilt: 1 })]);
    const items = [{ id: 'window', placement: { x: 0, y: 40, size: { w: 100, h: 100 } } }];
    const options = { drag: true, resizable: true };
    const result = strategy.layout({
      items,
      container: CONTAINER,
      options,
      state: desktop.initialState(items, options),
    });
    const pane = result.placements.get('window')!;
    const title = result.affordances.find((a) => a.id === 'desktop:drag:window')!.rect;
    const east = result.affordances.find((a) => a.id === 'desktop:resize:e:window')!.rect;
    expect(title.x).toBeCloseTo(pane.x);
    expect(title.y).toBeCloseTo(pane.y);
    expect(east.x + east.w).toBeCloseTo(pane.x + pane.w);
  });

  it('preserves desktop layers regardless of a window’s projected depth', () => {
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [tilt({ tilt: 1 })]);
    const items = [
      { id: 'top', placement: { layer: 'top', x: 10, y: 60, size: { w: 200, h: 200 } } },
      { id: 'normal', placement: { x: 0, y: 0, size: { w: 180, h: 100 } } },
    ];
    const viewport = { w: 400, h: 400 };
    const result = strategy.layout({
      items,
      container: viewport,
      options: {},
      state: desktop.initialState(items),
    });
    expect(result.placements.get('top')!.z).toBeGreaterThan(result.placements.get('normal')!.z);
  });

  it('holds the displayed origin of a tilted cascaded window through a depth raise', () => {
    const store = new Store();
    const parentId = asNodeId('desktop');
    const front = asNodeId('front');
    const held = asNodeId('held');
    const options = { cascade: 100, raise: 'focus' };
    const strategy = warp(desktopStrategy(), [tilt({ tilt: 1 })]);
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'warp', config: options } }),
    );
    for (const id of [front, held]) {
      store.registerNode(
        createNode({ id, parentId, focus: true, placement: { size: { w: 100, h: 100 } } }),
      );
      store.showNode(id);
    }
    store.setLock(held, { move: true });
    const host = new ContainerHost(store, parentId, new Map([['warp', strategy as never]]));
    host.setViewport({ w: 400, h: 400 });
    const before = host.layout().placements.get(held)!;
    expect(before.x).toBeCloseTo(133.3333333333);
    expect(before.y).toBeCloseTo(100);
    store.focusNode(front);
    expect(store.truth.getNode(parentId)?.container?.childOrder).toEqual([front, held]);
    const { placements } = host.layout();
    expect(placements.get(front)!.z).toBeGreaterThan(placements.get(held)!.z);
    expect(placements.get(held)).toMatchObject({ x: before.x, y: before.y });
    host.destroy();
  });

  it('keeps a strip seam aligned with its shorter tilted pane', () => {
    const strategy = warp(stripStrategy, [tilt({ tilt: 1 })]);
    const result = strategy.layout({
      items: ['a', 'b'].map((id) => ({
        id,
        hints: { preferredSize: { w: 100, h: 100 }, aspect: 1 },
      })),
      container: CONTAINER,
      options: { crossAlign: 'start' },
      state: undefined,
    });
    const pane = result.placements.get('a')!;
    const seam = result.affordances.find((a) => a.childId === 'a')!.rect;
    expect(seam.x + seam.w / 2).toBeCloseTo(pane.x + pane.w);
  });
});

describe('warp preserves strategy geometry', () => {
  it('exposes tilted bury travel in pointer pixels without changing keyboard bounds', () => {
    const base = fixedStrategy({});
    const bounds = {
      orientation: 'horizontal' as const,
      valueNow: 100,
      valueMin: 40,
      valueMax: 160,
      atMin: false,
      atMax: false,
    };
    base.layout = () => ({
      placements: new Map(),
      affordances: [
        {
          id: 'seam',
          kind: 'resize-x',
          rect: rect(98, 0, 4),
          bounds,
          bury: { atMax: 'a', threshold: 24, action: 'hide' },
        },
      ],
    });
    const aff = warp(base, [tilt({ tilt: 1 })]).layout({
      items: [],
      container: CONTAINER,
      state: undefined,
      options: {},
    }).affordances[0]!;
    expect(aff.bounds).toEqual(bounds);
    expect(aff.buryTravel?.max).toBeCloseTo(30);
    expect(
      trackBury({
        bury: aff.bury!,
        delta: 56,
        overshoot: 0,
        atMin: false,
        atMax: false,
        travelToEnd: aff.buryTravel!.max,
        canDestroy: () => true,
      }),
    ).toMatchObject({ armed: true, candidateId: 'a' });
  });

  it('projects bury travel in the same tilted frame as its owning pane', () => {
    const base = fixedStrategy({ a: rect(0, 0, 100, 100) });
    base.layout = () => ({
      ...resultOf({ a: rect(0, 0, 100, 100) }),
      affordances: [
        {
          id: 'seam',
          childId: 'a',
          kind: 'resize-x',
          rect: rect(98, 0, 4, 400),
          bounds: {
            orientation: 'horizontal',
            valueNow: 100,
            valueMin: 40,
            valueMax: 160,
            atMin: false,
            atMax: false,
          },
          bury: { atMax: 'b', action: 'hide', threshold: 20 },
        },
      ],
    });
    const container = { w: 400, h: 400 };
    const result = warp(base, [tilt({ tilt: 1 })]).layout({
      container,
      items: [],
      state: undefined,
      options: {},
    });
    const pane = result.placements.get('a')!;
    expect(result.affordances[0]?.buryTravel?.max).toBeCloseTo((60 * pane.w) / 100);
  });

  it('measures overshoot from the actual swelled floor of a neighbor divider', () => {
    const strategy = warp(stripStrategy, [swell({ gain: 3, reach: 200 })]);
    const items = [
      { id: 'a', placement: { size: { w: 200 } }, hints: { minSize: { w: 100, h: 0 } } },
      { id: 'b', placement: { size: { w: 200 } } },
    ];
    const seam = strategy
      .layout({
        items,
        container: { w: 400, h: 400 },
        state: undefined,
        options: { axis: 'x', resizeMode: 'neighbor', overshoot: 'hide', gap: 0 },
        pointer: { x: 200, y: 100 },
      })
      .affordances.find(({ id }) => id === 'resize-x-a');
    expect(seam?.bury?.atMin).toBe('a');
    expect(seam?.buryTravel?.min).toBeCloseTo(250);
  });

  it.each([false, true])('projects the tilted divider endpoint (paged: %s)', (paged) => {
    const base = (paged ? pageStrategy(stripStrategy) : stripStrategy) as LayoutStrategy<
      unknown,
      string
    >;
    const strategy = warp(base, [tilt({ tilt: 1, vanishX: 400 })]);
    const items = [
      { id: 'a', placement: { size: { w: 100 } }, hints: { aspect: 1 } },
      { id: 'b', placement: { size: { w: 250 } }, hints: { minSize: { w: 50, h: 0 } } },
    ];
    const stripOptions = {
      axis: 'x',
      crossAlign: 'start',
      resizeMode: 'neighbor',
      overshoot: 'hide',
      gap: 0,
    };
    const options = paged ? { bar: 0, inner: stripOptions } : stripOptions;
    const seam = strategy
      .layout({
        items,
        container: { w: 400, h: 400 },
        state: base.initialState?.(items, options),
        options,
      })
      .affordances.find(({ id }) => id === 'resize-x-a');
    expect(seam?.bury?.atMax).toBe('b');
    expect(seam?.buryTravel?.max).toBeCloseTo(320 - (400 - 300 / 1.75));
  });

  it('projects a tilted strip endpoint through a floating wrapper', () => {
    const base = floatingStrategy(stripStrategy);
    const strategy = warp(base, [tilt({ tilt: 1, vanishX: 400 })]);
    const items = [
      { id: 'a', placement: { size: { w: 100 } }, hints: { aspect: 1 } },
      { id: 'b', placement: { size: { w: 250 } }, hints: { minSize: { w: 50, h: 0 } } },
    ];
    const options = {
      axis: 'x',
      crossAlign: 'start',
      resizeMode: 'neighbor',
      overshoot: 'hide',
      gap: 0,
    };
    const result = strategy.layout({
      items,
      options,
      container: { w: 400, h: 400 },
      state: base.initialState(items, options),
    });
    const seam = result.affordances.find(({ id }) => id.endsWith('resize-x-a'));
    expect(seam?.bury?.atMax).toBe('b');
    expect(seam?.buryTravel?.max).toBeCloseTo(320 - (400 - 300 / 1.75));
  });

  it('measures and dispatches a tilted strip seam through a mirrored desktop', () => {
    const base = desktopStrategy(stripStrategy);
    const strategy = warp(base, [tilt({ tilt: 1, vanishX: 400 })]);
    const store = new Store();
    const parentId = asNodeId('desktop');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const options = {
      iconFrom: 'top-right',
      inner: { axis: 'x', crossAlign: 'start', resizeMode: 'neighbor', overshoot: 'hide', gap: 0 },
    };
    const container = { w: 400, h: 400 };
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
    );
    store.registerNode(
      createNode({
        id: a,
        parentId,
        placement: { icon: true, size: { w: 100 } },
        hints: { aspect: 1 },
      }),
    );
    store.registerNode(
      createNode({
        id: b,
        parentId,
        placement: { icon: true, size: { w: 250 } },
        hints: { minSize: { w: 50, h: 0 } },
      }),
    );
    store.showNode(a);
    store.showNode(b);
    const input = () => {
      const items = [a, b].map((id) => nodeToLayoutItem(store.truth.getNode(id)!));
      return { items, options, container, state: base.initialState(items, options) };
    };
    const seam = () =>
      strategy.layout(input()).affordances.find(({ id }) => id.endsWith('resize-x-a'))!;
    const affordance = seam();
    expect(affordance.buryTravel?.min).toBeCloseTo(400 - 100 / 1.75 - 160);
    const dx = -50;
    const { x, w, y, h } = affordance.rect;
    const point = { x: x + w / 2 + dx, y: y + h / 2 };
    dispatchStrategyAffordance(strategy, {
      ...input(),
      store,
      parentId,
      affordance,
      event: { kind: 'drag', affordanceId: affordance.id, payload: { point, dx, dy: 0 } },
    });
    const moved = seam().rect;
    expect(moved.x + moved.w / 2).toBeCloseTo(point.x, 1);
  });

  it.each(
    (['top', 'left'] as const).flatMap((headerSide) =>
      [swell({ axis: 'x', gain: 2 }), swell({ axis: 'y', gain: 2 }), tilt({ tilt: 1 })].map(
        (pass) => ({ headerSide, pass }),
      ),
    ),
  )(
    'scales a $headerSide band with its collapsed body under $pass.name',
    ({ headerSide, pass }) => {
      const top = headerSide === 'top';
      const container = top ? { w: 200, h: 40 } : { w: 40, h: 200 };
      const pointer = top ? { x: 100, y: 40 } : { x: 40, y: 100 };
      const value = warp(stackStrategy, [pass]).layout({
        container,
        pointer,
        items: [item('a'), item('b')],
        state: undefined,
        options: { headerSize: 40, side: headerSide, tabs: 'stacked' },
      });
      const body = value.placements.get('a')!;
      const across = top ? 'w' : 'h';
      const bandAcross = top ? 'bandW' : 'bandH';
      const thick = top ? 'bandH' : 'bandW';
      const at = top ? 'bandY' : 'bandX';
      const axis = top ? 'y' : 'x';
      expect(body[top ? 'h' : 'w']).toBe(0);
      const scale = value.channels!.get('a')!.scale ?? 2;
      for (const id of ['a', 'b']) {
        const band = value.channels!.get(id)!;
        expect(band[bandAcross]).toBeCloseTo(body[across]);
        expect(band[thick]).toBeCloseTo(40 * scale);
        expect(band[at]! + band[thick]!).toBeCloseTo(body[axis]);
      }
    },
  );

  it('keeps equal header rectangles attached to their declared panes', () => {
    const base = fixedStrategy({ a: rect(0, 0, 100, 100), b: rect(0, 100, 100, 100) });
    const layout = base.layout;
    const header = { headerX: 0, headerY: 0, headerW: 100, headerH: 24 };
    const enclosing = {
      pane: true,
      owners: new Map([
        ['tab-a', 'a'],
        ['tab-b', 'b'],
      ]),
    } as const;
    base.layout = (input) => ({
      ...layout(input),
      channels: new Map(['a', 'b', 'tab-a', 'tab-b'].map((id) => [id, header])),
      channelRects: [{ x: 'headerX', y: 'headerY', w: 'headerW', h: 'headerH', enclosing }],
    });
    const { channels } = warp(base, [tilt({ tilt: 1 }), tilt({ tilt: 0.5 })]).layout({
      items: ['a', 'b', 'tab-a', 'tab-b'].map(item),
      container: { w: 400, h: 400 },
      options: {},
      state: undefined,
    });
    expect(channels!.get('a')!.headerY).not.toBeCloseTo(channels!.get('b')!.headerY!);
    for (const id of ['a', 'b']) {
      const { headerX, headerY, headerW, headerH } = channels!.get(id)!;
      expect(channels!.get(`tab-${id}`)).toMatchObject({ headerX, headerY, headerW, headerH });
    }
  });

  it('keeps the tilted band seated on its tab body', () => {
    const value = warp(stackStrategy, [tilt({ tilt: 1 })]).layout({
      container: { w: 400, h: 400 },
      items: [item('a'), item('b')],
      state: undefined,
      options: { headerSize: 40, tabs: 'stacked' },
    });
    const body = value.placements.get('a')!;
    for (const id of ['a', 'b']) {
      const band = value.channels!.get(id)!;
      expect(band.bandY! + band.bandH!).toBeCloseTo(body.y);
    }
  });

  it('keeps the swelled inactive tab band on the shared body when a window floats', () => {
    const strategy = warp(floatingStrategy(stackStrategy), [swell({ gain: 2 })]);
    const base = [item('a'), item('b')];
    const sampled = (items: LayoutItem[]) =>
      strategy.layout({
        container: { w: 200, h: 200 },
        items,
        pointer: { x: 100, y: 100 },
        state: { at: { float: { x: 30, y: 20, anchor: null } }, inner: undefined },
        options: { headerSize: 40, tabs: 'stacked' },
      });
    const docked = sampled(base);
    const floated = sampled([
      ...base,
      {
        id: 'float',
        placement: { floating: true },
        hints: { preferredSize: { w: 30, h: 30 } },
      },
    ]);
    expect(floated.placements.has('float')).toBe(true);
    expect(floated.channels?.get('b')?.bandY).toBeCloseTo(docked.channels!.get('b')!.bandY!);
    expect(floated.channels?.get('b')?.bandH).toBeCloseTo(floated.channels!.get('a')!.bandH!);
  });

  it('keeps a swelled tab band flush with its body and shared by inactive tabs', () => {
    const result = warp(stackStrategy, [swell({ gain: 2, lift: 0 })]).layout({
      container: { w: 200, h: 200 },
      items: [item('a'), item('b')],
      pointer: { x: 100, y: 100 },
      state: undefined,
      options: { headerSize: 40, tabs: 'stacked', tabSize: 20 },
    });
    const body = result.placements.get('a')!;
    const a = result.channels!.get('a')!;
    const b = result.channels!.get('b')!;
    expect(a.bandY! + a.bandH!).toBeCloseTo(body.y);
    expect(a.bandW).toBeCloseTo(body.w);
    expect(b.bandY).toBeCloseTo(a.bandY!);
    expect(b.tabY! + b.tabH!).toBeCloseTo(body.y);
  });

  it('leaves a custom strategy without a config spec unchecked', () => {
    const { configSpec: _configSpec, ...base } = fixedStrategy({});
    expect(warp(base, [bow(0.4)]).configSpec).toBeUndefined();
    expect(
      warp({ ...base, configSpec: { columns: 'number' } }, [bow(0.4)]).configSpec,
    ).toMatchObject({ columns: 'number', bow: 'number' });
  });
  it('keeps a trailing sticky seam anchored to its grown pane', () => {
    const layout = resultOf({ a: rect(300, 0, 100, 100) });
    layout.sticky = new Map([['a', { x: 0, trailingX: true }]]);
    layout.affordances = [
      {
        id: 'seam',
        kind: 'resize-x',
        childId: 'a',
        rect: rect(298, 0, 4, 100),
        sticky: { x: 98, trailingX: true },
      },
    ];
    const result = swell({ gain: 2, reach: 100 }).apply(
      layout,
      args({ pointer: { x: 300, y: 50 } }),
    );
    const pane = result.placements.get('a')!;
    const seam = result.affordances[0]!;
    expect(seam.sticky?.trailingX).toBe(true);
    expect(seam.sticky!.x! + seam.rect.w / 2).toBeCloseTo(pane.w);
  });

  it('uses one column of growth before the next sticky column and moves its seam', () => {
    const input = {
      items: [
        {
          id: 'heading',
          placement: { cell: { col: 0, row: 0 }, span: { cols: 2 }, sticky: 'x' as const },
        },
        { id: 'left', placement: { cell: { col: 0, row: 1 }, sticky: 'x' as const } },
        { id: 'right', placement: { cell: { col: 1, row: 1 }, sticky: 'x' as const } },
      ],
      options: {
        resizable: true,
        tracks: { cols: [100, 100] },
        cell: { w: 100, h: 100 },
        overflowMode: 'scroll',
      },
      container: { w: 200, h: 200 },
      state: undefined,
      pointer: { x: 100, y: 100 },
    };
    const layout = warp(gridStrategy, [swell({ gain: 2, reach: 100 })]).layout(input);
    expect(layout.sticky?.get('right')?.x).toBeCloseTo(150);
    const seam = layout.affordances.find(({ id }) => id === 'track-x-0')!;
    expect(seam.sticky!.x! + seam.rect.w / 2).toBeCloseTo(150);
  });

  it('deforms a reveal affordance even with no placements', () => {
    const layout = resultOf({});
    layout.affordances = [{ id: 'reveal', kind: 'resize-x', rect: rect(10, 30, 8, 45) }];
    const result = swell({ gain: 2 }).apply(layout, args({ pointer: { x: 10, y: 30 } }));
    expect(result.affordances[0]!.rect.w).toBeGreaterThan(8);
  });

  it('only adds extent created by the passes and matches a flat chain', () => {
    const clipped = fixedStrategy({ a: rect(350, 15, 100, 50) });
    const camera = tilt({ tilt: 1 });
    const bulge = swell({ reach: 40, gain: 2 });
    const input = { ...args(), state: undefined, pointer: { x: 380, y: 20 } };
    const nest = warp(warp(clipped, [camera]), [bulge]).layout(input);
    const flat = warp(clipped, [camera, bulge]).layout(input);
    expect(flat.overflow?.w).toBeCloseTo(20);
    expect(nest.overflow).toEqual(flat.overflow);
    const remote = warp(clipped, [swell({ gain: 2, lift: 20, axis: 'y', reach: 10 })]).layout({
      ...input,
      pointer: { x: 0, y: 200 },
    });
    expect(remote.overflow).toBeUndefined();
  });

  it('measures swelled overflow with the pointer swell ran with, not the one outside a tilt', () => {
    const base = fixedStrategy({ a: rect(0, 0, 600, 600) });
    const container = { w: 600, h: 600 };
    const bulge = swell({ gain: 2, reach: 100 });
    const pointer = { x: 590, y: 150 };
    const input = { items: [], options: {}, container, state: undefined };
    const seen = tilt({ tilt: 1 }).invert!(pointer, args({ container, pointer }));
    const alone = warp(base, [bulge]).layout({ ...input, pointer: seen });
    const tilted = warp(base, [bulge, tilt({ tilt: 1 })]).layout({ ...input, pointer });
    expect(tilted.overflow).toEqual(alone.overflow);
  });

  it.each([false, true])(
    'keeps the overflow a custom pass reports, then adds later reach (tilted: %s)',
    (tilted) => {
      const margin: Pass = {
        name: 'margin',
        moves: true,
        apply: (result) => ({
          ...result,
          placements: new Map([...result.placements].map(([id, r]) => [id, { ...r, x: r.x + 10 }])),
          overflow: { w: 40, h: 0 },
        }),
        invert: (p) => ({ x: p.x - 10, y: p.y }),
      };
      const nudge: Pass = {
        name: 'nudge',
        moves: true,
        apply: (result) => ({
          ...result,
          placements: new Map(
            [...result.placements].map(([id, r]) => [id, { ...r, x: r.x + 100 }]),
          ),
        }),
        invert: (p) => ({ x: p.x - 100, y: p.y }),
      };
      const base = fixedStrategy({ a: rect(250, 0, 100, 100) });
      const outer = tilted ? [tilt({ tilt: 1 })] : [];
      const input = { items: [], options: {}, container: CONTAINER, state: undefined };
      expect(warp(base, [margin, ...outer]).layout(input).overflow).toEqual({ w: 40, h: 0 });
      expect(warp(base, [margin, nudge, ...outer]).layout(input).overflow).toEqual({
        w: 100,
        h: 0,
      });
    },
  );

  it.each([
    ['direct', false],
    ['direct', true],
    ['tilted', false],
    ['tilted', true],
    ['paged', false],
    ['paged', true],
  ] as const)('honors a custom pass’s overflow statement (%s, clear: %s)', (kind, clear) => {
    const base: LayoutStrategy<void, string> = {
      ...fixedStrategy({}),
      layout: () => ({ ...resultOf({ a: rect(340, 0, 100, 100) }), overflow: { w: 40, h: 0 } }),
    };
    const dx = clear ? -40 : 20;
    const move: Pass = {
      name: 'move',
      moves: true,
      apply: () => ({
        ...resultOf({ a: rect(340 + dx, 0, 100, 100) }),
        ...(clear ? {} : { overflow: { w: 40, h: 0 } }),
      }),
      invert: (point) => ({ ...point, x: point.x - dx }),
    };
    const input = { items: [item('a')], container: CONTAINER, options: { bar: 0 } };
    const camera = tilt({ tilt: 1 });
    const run = () => {
      if (kind === 'paged') {
        const page = pageStrategy(warp(base, [move]));
        return warp(page, [camera]).layout({
          ...input,
          state: page.initialState(input.items, input.options),
        });
      }
      return warp(base, kind === 'tilted' ? [move, camera] : [move]).layout({
        ...input,
        state: undefined,
      });
    };
    expect(run().overflow).toEqual(clear ? undefined : { w: 40, h: 0 });
  });

  it.each([undefined, { w: 90, h: 0 }])('ignores viewport-only overflow %j', (overflow) => {
    const base = fixedStrategy({});
    base.layout = () => ({ ...resultOf({}), overflow: { w: 20, h: 0 } });
    const viewport: Pass = {
      name: 'viewport',
      moves: false,
      affectsOverflow: false,
      apply: ({ overflow: _overflow, ...result }) => ({ ...result, ...(overflow && { overflow }) }),
    };
    const content: Pass = {
      name: 'content',
      moves: false,
      apply: (result) => ({ ...result, overflow: { w: 40, h: 0 } }),
    };
    expect(warp(base, [viewport]).layout(layoutArgs).overflow).toEqual({ w: 20, h: 0 });
    expect(warp(base, [viewport, content]).layout(layoutArgs).overflow).toEqual({ w: 40, h: 0 });
    expect(warp(base, [content, viewport]).layout(layoutArgs).overflow).toEqual({ w: 40, h: 0 });
  });

  it('preserves a content overflow statement when a viewport pass restores the original extent', () => {
    const original = { w: 20, h: 0 };
    const base = fixedStrategy({});
    base.layout = () => ({ ...resultOf({}), overflow: original });
    const viewport: Pass = {
      name: 'viewport',
      moves: false,
      affectsOverflow: false,
      apply: (result) => ({ ...result, overflow: original }),
    };
    const content: Pass = {
      name: 'content',
      moves: false,
      apply: ({ overflow: _overflow, ...result }) => result,
    };
    expect(warp(base, [content, viewport]).layout(layoutArgs).overflow).toBeUndefined();
  });

  it.each([0, 20])('keeps paged swell overflow under outer tilt (bar %s)', (bar) => {
    const page = pageStrategy(warp(gridStrategy, [swell()]));
    const items = [item('a'), item('b')];
    const container = { w: 200, h: 220 };
    const options = { bar, inner: { cols: 2, gain: 2, reach: 100 } };
    const camera = tilt({ tilt: 1 });
    const pointer = { x: 100, y: 100 };
    const input = { items, container, options, state: page.initialState(items, options) };
    const paged = page.layout({ ...input, pointer });
    const nested = warp(page, [camera]).layout({
      ...input,
      pointer: forward(camera, pointer, args({ container })),
    });
    expect(paged.overflow).toMatchObject({ w: 50, left: 50 });
    expect(nested.overflow).toEqual(paged.overflow);
  });

  it.each([
    ['tilt', tilt({ tilt: 1 }), 'left', 'idle'],
    ['bow', bow(0.4), 'right', 'right'],
  ] as const)('queries every %s hook in the same pointer frame', (_, pass, drawn, unsized) => {
    const seen: string[][] = [];
    const viewports: LayoutEvent['layoutViewport'][] = [];
    const selected = (pointer?: LayoutPoint) => [
      pointer ? (pointer.x < 100 ? 'left' : 'right') : 'idle',
    ];
    const base: LayoutStrategy<void, string> = {
      ...fixedStrategy({}),
      layout: ({ pointer }) => resultOf({ [selected(pointer)[0]!]: rect(0, 0, 100, 100) }),
      shownChildren: ({ pointer }) => selected(pointer),
      navigate: ({ pointer }) => selected(pointer)[0],
      command: (_, _command, { pointer }) => {
        seen.push(selected(pointer));
      },
      land: ({ pointer }) => {
        seen.push(selected(pointer));
      },
      depart: (_, _state, context) => {
        seen.push(selected(context?.pointer));
        viewports.push(context?.layoutViewport);
      },
    };
    const strategy = warp(base, [pass]);
    const input = { items: [], options: {}, state: undefined, pointer: { x: 120, y: 100 } };
    const sized = { ...input, container: { w: 400, h: 400 } };
    expect([...strategy.layout(sized).placements.keys()]).toEqual([drawn]);
    const navigate = { from: 'a', direction: 'right' } as const;
    const landing = { ids: [], parentId: asNodeId('parent'), store: new Store() };
    strategy.command?.(undefined, { type: 'next' }, sized);
    const layoutViewport = { x: 20, y: 40, w: 250, h: 150 };
    strategy.depart?.('a', undefined, { ...sized, layoutViewport });
    const event: LayoutEvent = {
      kind: 'drag',
      affordanceId: 'drag',
      payload: {},
      layoutViewport,
    };
    expect(viewports).toEqual([invertEvent([pass], event, sized).layoutViewport]);
    for (const [context, expected] of [
      [sized, drawn],
      [input, unsized],
    ] as const) {
      expect(strategy.shownChildren?.(context)).toEqual([expected]);
      expect(strategy.navigate?.({ ...context, ...navigate })).toBe(expected);
      strategy.land?.({
        ...landing,
        ...context,
        container: 'container' in context ? sized.container : null,
      });
    }
    expect(seen).toEqual([[drawn], [drawn], [drawn], [unsized]]);
  });

  it('swells slots a strategy draws through channels alone', () => {
    const layout: LayoutResult<string> = {
      ...resultOf({}),
      channels: new Map([['slot', { x: 10, y: 20, w: 40, h: 30 }]]),
      channelRects: [{ x: 'x', y: 'y', w: 'w', h: 'h' }],
    };
    const bulge = swell({ gain: 2, reach: 100 });
    const at = args({ pointer: { x: 30, y: 30 } });
    const pane = bulge.apply(resultOf({ a: rect(10, 20, 40, 30) }), at).placements.get('a')!;
    expect(bulge.apply(layout, at).channels?.get('slot')).toEqual({
      x: pane.x,
      y: pane.y,
      w: pane.w,
      h: pane.h,
    });
  });

  it.each(['top', 'bottom'])('carries the flat size through a %s page bar', (barSide) => {
    const strip = warp(stripStrategy, [tilt({ tilt: 1 })]);
    const page = pageStrategy(strip);
    const items = ['a', 'b'].map((id) => ({
      id,
      hints: { preferredSize: { w: 100, h: 100 }, aspect: 1 },
    }));
    const options = { bar: 24, barSide, inner: { crossAlign: 'start' } };
    const input = {
      items,
      options,
      container: { w: 200, h: 400 },
      state: page.initialState(items, options),
    };
    for (const strategy of [page, warp(page, [tilt({ tilt: 1 })])]) {
      const result = strategy.layout(input);
      expect(result.placements.get('b')!.w).toBeLessThan(100);
      expect(unwarpedPlacement(result, 'b')).toMatchObject({ w: 100, h: 100 });
    }
  });

  it('has no unwarped rect for a pane a pass withholds', () => {
    const hide: Pass = {
      name: 'hide',
      moves: true,
      apply: (result) => ({
        ...result,
        placements: new Map([...result.placements].filter(([id]) => id !== 'a')),
        unplaced: ['a'],
      }),
      invert: (p) => p,
    };
    const base = fixedStrategy({ a: rect(0, 0, 100, 100), b: rect(100, 0, 100, 100) });
    const result = warp(base, [hide, tilt({ tilt: 1 })]).layout({
      items: [],
      options: {},
      container: CONTAINER,
      state: undefined,
    });
    expect(unwarpedPlacement(result, 'a')).toBeUndefined();
    expect(unwarpedPlacement(result, 'b')).toEqual(rect(100, 0, 100, 100));
  });

  it('keeps the pass list it validated', () => {
    const passes = [bow(0.4)];
    const composed = warp(fixedStrategy({ a: rect(100, 0, 50, 30) }), passes);
    passes.push(swell({ gain: 2 }));
    const layout = composed.layout({ ...args(), state: undefined, pointer: { x: 120, y: 40 } });
    expect(layout.placements.get('a')).toEqual(rect(100, 0, 50, 30));
  });

  it('uses perspective along the depth axis for a vertical resize', () => {
    const base = fixedStrategy({});
    const camera = tilt({ tilt: 1 });
    const affordance = { id: 'seam', kind: 'resize-y', rect: rect(0, 98, 400, 4) };
    const strategy = warp(
      { ...base, layout: () => ({ ...resultOf({}), affordances: [affordance] }) },
      [camera],
    );
    const layout = strategy.layout({
      items: [],
      container: CONTAINER,
      options: {},
      state: undefined,
    });
    const warped = layout.affordances[0]!;
    const at = warped.rect.y + warped.rect.h / 2;
    strategy.reduce?.(
      undefined,
      {
        affordanceId: warped.id,
        kind: 'drag',
        payload: { point: { x: 200, y: at + 10 }, dy: 10 },
      },
      { ...args(), affordance: warped },
    );
    const point = base.seen[0]!.payload.point!;
    const moved = camera.apply(
      {
        ...resultOf({}),
        affordances: [{ ...affordance, rect: { ...affordance.rect, y: point.y - 2 } }],
      },
      args(),
    ).affordances[0]!.rect;
    expect(moved.y + moved.h / 2).toBeCloseTo(at + 10);
  });

  it('maps stacked tabs in the same perspective frame as their band', () => {
    const value = warp(stackStrategy, [tilt({ tilt: 1, horizon: 0.5 })]).layout({
      container: CONTAINER,
      items: [item('a'), item('b')],
      state: undefined,
      options: { tabs: 'stacked', headerSize: 120, tabSize: 60 },
    });
    const a = value.channels!.get('a')!;
    const b = value.channels!.get('b')!;
    expect(a.tabY! + a.tabH!).toBeCloseTo(b.tabY!);
    expect(a.tabX).toBeCloseTo(b.tabX!);
    expect(a.tabW).toBeCloseTo(a.bandW!);
    expect(b.tabY! + b.tabH!).toBeCloseTo(b.bandY! + b.bandH!);
  });

  it('preserves shared desktop and grid field validation through warp', () => {
    const base = desktopStrategy(gridStrategy);
    const warped = warp(base, [bow(0.4)]);
    const options = { overflowMode: 'clip' };
    expect(checkStrategyConfig(warped.name, options, warped.configSpec!)).toEqual(
      checkStrategyConfig(base.name, options, base.configSpec!),
    );
    expect(checkStrategyConfig(warped.name, options, warped.configSpec!)).not.toEqual([]);
  });

  it('keeps flat options for an untyped desktop icon strategy through warp', () => {
    const { configSpec: _configSpec, ...icons } = fixedStrategy({});
    const strategy = warp(desktopStrategy(icons), [bow(0.4)]);
    expect(checkStrategyConfig(strategy.name, { iconSpacing: 16 }, strategy.configSpec!)).toEqual(
      [],
    );
  });

  it('keeps a fractional last tab in its swelled band', () => {
    const strategy = warp(stackStrategy, [swell({ axis: 'y', gain: 2, lift: 0 })]);
    const items = Array.from({ length: 7 }, (_, i) => item(String(i)));
    const result = strategy.layout({
      container: { w: 200, h: 240 },
      items,
      pointer: { x: 100, y: 70 },
      state: undefined,
      options: { tabs: 'stacked', headerSize: 100, tabSize: 100 / 7 },
    });
    const last = result.channels!.get('6')!;
    expect(last.tabW).toBeCloseTo(last.bandW!);
    expect(last.tabY! + last.tabH!).toBeCloseTo(last.bandY! + last.bandH!);
  });

  it('keeps the window overflow added around a warped icon grid', () => {
    const iconGrid = warp(gridStrategy, [tilt({ tilt: 1 })]);
    const desktop = desktopStrategy(iconGrid);
    const strategy = warp(desktop, [bow(0.4)]);
    const items: LayoutItem[] = [
      { id: 'icon', placement: { icon: true } },
      { id: 'window', placement: { x: 350, y: 100, size: { w: 100, h: 100 } } },
    ];
    const options = { clamp: false };
    const result = strategy.layout({
      items,
      options,
      container: { w: 400, h: 400 },
      state: desktop.initialState(items, options),
    });
    expect(result.overflow?.w).toBe(50);
  });

  it('uses the same scroll extent for nested and flat decorations', () => {
    const desktop = desktopStrategy();
    const bulge = swell({ gain: 2, reach: 40 });
    const camera = tilt({ tilt: 1 });
    const items = [{ id: 'window', placement: { x: 350, y: 100, size: { w: 50, h: 100 } } }];
    const options = { clamp: false };
    const container = { w: 400, h: 400 };
    const input = {
      items,
      options,
      container,
      pointer: forward(camera, { x: 300, y: 50 }, args({ container })),
      state: desktop.initialState(items, options),
    };
    const flat = warp(desktop, [bulge, camera]).layout(input);
    const nested = warp(warp(desktop, [bulge]), [camera]).layout(input);
    expect(nested.placements).toEqual(flat.placements);
    expect(flat.overflow?.w).toBeCloseTo(20);
    expect(nested.overflow).toEqual(flat.overflow);
  });

  it.each(['direct', 'nested', 'paged'])(
    'finds the empty column alongside a tilted occupied row (%s)',
    (kind) => {
      const base =
        kind === 'paged'
          ? pageStrategy(gridStrategy)
          : kind === 'nested'
            ? warp(gridStrategy, [bow(0)])
            : gridStrategy;
      const strategy = warp(base as LayoutStrategy<unknown, string>, [tilt({ tilt: 1 })]);
      const frame = { w: 400, h: 400 };
      const grid = { cols: 4, cell: { w: 100, h: 100 } };
      const options = kind === 'paged' ? { bar: 0, inner: grid } : grid;
      expect(
        strategy.cellAt?.({
          items: [{ id: 'pane' }],
          container: frame,
          options,
          point: { x: 175, y: 45 },
          sourceId: 'incoming',
        }),
      ).toEqual({ col: 1, row: 0 });
    },
  );

  it.each([
    { override: false, tilts: 1, zoomed: false },
    { override: true, tilts: 1, zoomed: false },
    { override: true, tilts: 2, zoomed: false },
    { override: false, tilts: 1, zoomed: true },
  ])(
    'puts a sized tear at the top-left corner under $tilts tilt passes (size override: $override, zoomed: $zoomed)',
    ({ override, tilts, zoomed }) => {
      const store = new Store();
      const parent = asNodeId('desktop');
      const source = asNodeId('stack');
      const pane = asNodeId('window');
      const desktop = desktopStrategy();
      const strategy = warp(
        desktop,
        Array.from({ length: tilts }, () => tilt({ tilt: 1 })),
      );
      const options = { clamp: false };
      const container = { w: 400, h: 400 };
      store.registerNode(
        createNode({ id: parent, container: { strategyId: 'desktop', config: options } }),
      );
      store.registerNode(
        createNode({ id: source, container: { strategyId: 'stack', config: {} } }),
      );
      const size = { w: 100, h: 100 };
      store.registerNode(
        createNode({
          id: pane,
          parentId: source,
          ...(override ? {} : { hints: { preferredSize: size } }),
          ...(zoomed
            ? {
                placement: {
                  x: 0,
                  y: 0,
                  size: container,
                  [ZOOM_RECORD_KEY]: {
                    wrote: { x: 0, y: 0, size: container },
                    prior: { x: 20, y: 30, size },
                  },
                },
              }
            : {}),
        }),
      );
      store.showNode(pane);

      floatNode(store, strategy as never, pane, parent, {
        at: { x: 200, y: 150 },
        ...(override ? { size } : {}),
        ...(zoomed ? { from: desktop } : {}),
        container,
      });

      const items = [nodeToLayoutItem(store.truth.getNode(pane)!)];
      const result = strategy.layout({
        items,
        container,
        options,
        state: desktop.initialState(items, options),
      });
      expect(result.placements.get(pane)?.x).toBeCloseTo(200);
      expect(result.placements.get(pane)?.y).toBeCloseTo(150);
    },
  );

  it.each([false, true])(
    'inverts float placement using the destination pointer (paged: %s)',
    (paged) => {
      const desktop = desktopStrategy();
      const options = { clamp: false };
      const base = paged
        ? pageStrategy(warp(desktop, [swell({ gain: 2, reach: 100 })]))
        : warp(desktop, [swell({ gain: 2, reach: 100 })]);
      const strategy = base as LayoutStrategy<unknown, string>;
      const config = paged ? { bar: 24, barSide: 'top', inner: options } : options;
      const incoming = { id: 'a', hints: { preferredSize: { w: 60, h: 80 } } };
      const state = strategy.initialState?.([], config);
      const container = { w: 400, h: 400 };
      const pointer = { x: 100, y: 110 };
      const at = { x: 120, y: 140 };
      const input = { options: config, state, container, pointer };
      const placed = strategy.float!.place({ ...input, at, id: incoming.id, incoming });
      const shown = strategy
        .layout({
          ...input,
          items: [{ ...incoming, placement: placed.placement }],
          state: placed.state ?? state,
        })
        .placements.get(incoming.id)!;
      expect(shown.x).toBeCloseTo(at.x);
      expect(shown.y).toBeCloseTo(at.y);
    },
  );

  it.each([false, true])('places a shaded window by its drawn height (paged: %s)', (paged) => {
    const desktop = desktopStrategy();
    const base = (paged ? pageStrategy(desktop) : desktop) as LayoutStrategy<unknown, string>;
    const strategy = warp(base, [tilt({ tilt: 1 })]);
    const config = { minimize: 'shade', shadeHeight: 24, clamp: false };
    const options = paged ? { bar: 24, barSide: 'top', inner: config } : config;
    const incumbent = {
      id: 'a',
      hints: { preferredSize: { w: 100, h: 200 } },
      placement: { minimized: true },
    };
    const state = strategy.initialState?.([incumbent], options);
    const input = { options, state, container: { w: 400, h: 400 } };
    const at = { x: 160, y: 150 };
    const placed = strategy.float!.place({ ...input, at, id: incumbent.id, incumbent });
    const shown = strategy
      .layout({
        ...input,
        items: [{ ...incumbent, placement: { ...incumbent.placement, ...placed.placement } }],
      })
      .placements.get(incumbent.id)!;
    expect(shown.x).toBeCloseTo(at.x);
    expect(shown.y).toBeCloseTo(at.y);
    expect(shown.h / shown.w).toBeCloseTo(0.24);
  });

  it.each(['floating', 'paged floating', 'desktop'] as const)(
    'lands a torn-out tab on its drop point at the size %s draws it',
    (kind) => {
      const desktop = kind === 'desktop';
      const floating = floatingStrategy(stripStrategy);
      const base = desktop
        ? desktopStrategy()
        : kind === 'floating'
          ? floating
          : pageStrategy(floating);
      const strategy = warp(base as LayoutStrategy<unknown, string>, [tilt({ tilt: 1 })]);
      const tab: LayoutItem = {
        id: 'tab',
        hints: { preferredSize: { w: 100, h: 80 } },
        placement: { size: { h: 160 } },
      };
      const container = { w: 400, h: 400 };
      const options = {};
      const at = { x: 200, y: 150 };
      const state = base.initialState?.([], options);
      const placed = strategy.float!.place({
        id: 'tab',
        at,
        state,
        options,
        container,
        items: [],
        incumbent: tab,
      });
      const item = { ...tab, placement: { ...tab.placement, ...placed.placement } };
      const shown = strategy
        .layout({ items: [item], container, options, state: placed.state ?? state })
        .placements.get('tab')!;
      expect(shown.x).toBeCloseTo(at.x);
      expect(shown.y).toBeCloseTo(at.y);
      expect(shown.h / shown.w).toBeCloseTo(desktop ? 1.6 : 0.8);
    },
  );

  it.each(['x', 'y'] as const)('inverts empty cells through their own swell lift (%s)', (axis) => {
    const transpose = ({ x, y }: LayoutPoint) => (axis === 'x' ? { x, y } : { x: y, y: x });
    const strategy = warp(gridStrategy, [swell({ axis, gain: 1, reach: 100, lift: 40 })]);
    const point = transpose({ x: 101, y: 175 });
    expect(
      strategy.cellAt?.({
        items: [{ id: 'a', placement: { cell: { col: 0, row: 1 } } }],
        container: { w: 200, h: 200 },
        options: { cols: 2, rows: 2, cell: { w: 100, h: 100 } },
        pointer: point,
        point,
      }),
    ).toEqual({ col: 1, row: 1 });
  });

  it('projects a band of a sparse tilted grid on an empty-cell hit', () => {
    let projected = 0;
    const grid = {
      ...gridStrategy,
      [GRID_CELLS](input: Parameters<NonNullable<(typeof gridStrategy)[typeof GRID_CELLS]>>[0]) {
        const cells = gridStrategy[GRID_CELLS]?.(input);
        return (
          cells && {
            ...cells,
            at(col: number, row: number) {
              projected++;
              return cells.at(col, row);
            },
          }
        );
      },
    };
    const strategy = warp(grid, [tilt({ tilt: 1 })]);
    const container = { w: 400, h: 400 };
    const point = forward(tilt({ tilt: 1 }), { x: 50, y: 50 }, args({ container }));
    expect(
      strategy.cellAt?.({
        items: [{ id: 'far', placement: { cell: { col: 199, row: 199 } } }],
        container,
        options: {
          cols: 200,
          rows: 200,
          cell: { w: 20, h: 20 },
          fill: false,
          overflowMode: 'scroll',
        },
        point,
      }),
    ).toBeDefined();
    expect(projected).toBeGreaterThan(0);
    expect(projected).toBeLessThan(2_000);
  });

  it.each(['tilt', 'swell-x', 'swell-y', 'tilt-then-swell', 'swell-then-tilt'] as const)(
    'matches the full grid projection for %s',
    (variant) => {
      const lens = tilt({ tilt: 1 });
      const lift = swell({ axis: variant === 'swell-x' ? 'x' : 'y', gain: 1.7, lift: 35 });
      const passes =
        variant === 'tilt'
          ? [lens]
          : variant === 'tilt-then-swell'
            ? [lens, lift]
            : variant === 'swell-then-tilt'
              ? [lift, lens]
              : [lift];
      const unrelated: Pass = {
        name: 'custom',
        moves: true,
        apply: (result) => result,
        invert: (p) => p,
      };
      const fast = warp(gridStrategy, passes);
      const full = warp(gridStrategy, [...passes, unrelated]);
      for (const gap of [-15, 0, 20]) {
        const input = {
          items: [{ id: 'far', placement: { cell: { col: 2, row: 2 } } }],
          container: { w: 400, h: 400 },
          options: { cols: 3, rows: 3, gap, tracks: { cols: [75, 100, 85], rows: [80, 120, 65] } },
          pointer: { x: 120, y: 100 },
        };
        for (let y = -10; y < 310; y += 37) {
          for (let x = -10; x < 310; x += 39) {
            const hit = { ...input, point: { x, y } };
            expect(fast.cellAt?.(hit), `gap ${gap} at ${x},${y}`).toEqual(full.cellAt?.(hit));
          }
        }
      }
    },
  );

  it('uses the later empty row where tilted cells overlap', () => {
    const strategy = warp(gridStrategy, [tilt({ tilt: 1 })]);
    expect(
      strategy.cellAt?.({
        items: [
          { id: 'a', placement: { cell: { col: 0, row: 0 } } },
          { id: 'b', placement: { cell: { col: 0, row: 1 } } },
        ],
        container: { w: 400, h: 400 },
        options: { cols: 4, cell: { w: 100, h: 100 }, gap: -20 },
        point: { x: 200, y: 88 },
      }),
    ).toEqual({ col: 2, row: 1 });
  });

  it('inverts an empty tilted cell through its own swell lift', () => {
    const camera = tilt({ tilt: 1 });
    const strategy = warp(gridStrategy, [swell({ reach: 200, lift: 100 }), camera]);
    const container = { w: 400, h: 400 };
    const input = {
      items: [item('a')],
      container,
      options: { cols: 4, cell: { w: 100, h: 100 } },
      pointer: forward(camera, { x: 50, y: 50 }, args({ container })),
    };
    expect(strategy.cellAt?.({ ...input, point: { x: 173, y: 24 } })).toEqual({ col: 1, row: 0 });
  });

  it.each([0, 20])('gives the space drawn between tilted rows to the row above (gap %s)', (gap) => {
    const strategy = warp(gridStrategy, [tilt({ tilt: 1 })]);
    const input = {
      items: [{ id: 'a', placement: { cell: { col: 0, row: 0 } } }],
      container: { w: 200 + gap, h: 200 + gap },
      options: { cols: 2, maxRows: 2, fill: false, gap },
    };
    const top = strategy.layout({ ...input, state: undefined }).placements.get('a')!;
    const point = { x: 130, y: top.y + top.h + 7 };
    expect(strategy.cellAt?.({ ...input, point })).toEqual({ col: 1, row: 0 });
    expect(strategy.cellAt?.({ ...input, point: { x: 130, y: 150 } })).toEqual({ col: 1, row: 1 });
    expect(strategy.cellAt?.({ ...input, point: { ...point, x: 60 }, sourceId: 'a' })).toEqual({
      col: 0,
      row: 0,
    });
  });

  it('inverts the preview and drop in the pane drawn beside a hidden child', () => {
    let hit: LayoutPoint | undefined;
    let cursor: LayoutPoint | undefined;
    const base: LayoutStrategy<void, string> = {
      ...fixedStrategy({}),
      layout: ({ hidden, preview }) => {
        if (preview) cursor = preview.cursor;
        return resultOf({ a: rect(0, hidden?.length ? 100 : 0, 400, 100) });
      },
      cellAt: ({ point }) => {
        hit = point;
        return { col: 0, row: 0 };
      },
    };
    const strategy = warp(base, [tilt({ tilt: 1 })]);
    const input = {
      items: [item('a')],
      container: { w: 400, h: 400 },
      options: {},
      state: undefined,
      hidden: [{ id: 'hidden', before: 0 }],
    };
    const pane = strategy.layout(input).placements.get('a')!;
    const point = { x: pane.x + pane.w / 2, y: pane.y + pane.h / 2 };
    strategy.cellAt?.({ ...input, point });
    strategy.layout({ ...input, preview: { reorder: true, insertId: 'a', cursor: point } });
    expect(hit!.y).toBeCloseTo(150);
    expect(cursor).toEqual(hit);
  });

  it('gives a preview cursor the point that a cell hit test gets', () => {
    let hit: LayoutPoint | undefined;
    let cursor: LayoutPoint | undefined;
    const base: LayoutStrategy<void, string> = {
      ...fixedStrategy({}),
      layout: ({ preview }) => {
        if (preview) cursor = preview.cursor;
        return resultOf({ a: rect(0, 0, 400, 100) });
      },
      cellAt: ({ point }) => {
        hit = point;
        return { col: 0, row: 0 };
      },
    };
    const strategy = warp(base, [tilt({ tilt: 1 })]);
    const input = { items: [item('a')], container: { w: 400, h: 400 }, options: {} };
    const point = { x: 200, y: 45 };
    strategy.cellAt?.({ ...input, point });
    strategy.layout({
      ...input,
      state: undefined,
      preview: { reorder: true, insertId: 'a', cursor: point },
    });
    expect(hit!.y).toBeGreaterThan(0);
    expect(cursor).toEqual(hit);
  });

  it('rejects dropping through a higher fractional grid pane', () => {
    const strategy = warp(gridStrategy, [tilt({ tilt: 1 })]);
    const items = [
      { id: 'left', placement: { cell: { col: 0, row: 0 }, span: { rows: 3 } } },
      { id: 'right', placement: { cell: { col: 1, row: 0 }, span: { rows: 4 } } },
    ];
    expect(
      strategy.cellAt?.({
        items,
        container: { w: 400, h: 400 },
        options: { cols: 4, cell: { w: 100, h: 100 } },
        sourceId: 'right',
        point: { x: 110, y: 100 },
      }),
    ).toBeUndefined();
  });

  it('prefers the visible empty cell over the global inverse of a lifted pane', () => {
    const strategy = warp(gridStrategy, [swell({ reach: 120, lift: 40 })]);
    const point = { x: 1, y: 65 };
    expect(
      strategy.cellAt?.({
        items: [{ id: 'drag', placement: { cell: { col: 0, row: 1 } } }],
        container: { w: 100, h: 200 },
        options: { cols: 1, cell: { w: 100, h: 100 } },
        sourceId: 'drag',
        point,
        pointer: point,
      }),
    ).toEqual({ col: 0, row: 0 });
  });

  it.each([false, true])(
    'keeps warped row bands attached through a nested tilt with sticky=%s',
    (sticky) => {
      const inner = swell(
        sticky ? { gain: 2, axis: 'y', reach: 100 } : { lift: 40, axis: 'y', reach: 100 },
      );
      const outer = tilt({ tilt: 1 });
      const strategy = warp(warp(gridStrategy, [inner]), [outer]);
      const items: LayoutItem[] = ['a', 'b', 'c', 'd'].map((id, index) => ({
        id,
        ...(sticky && index % 2 === 0 ? { placement: { sticky: 'x' } } : {}),
      }));
      const container = { w: 400, h: 400 };
      const pointer = forward(outer, { x: 50, y: sticky ? 100 : 50 }, args({ container }));
      const result = strategy.layout({
        items,
        container,
        pointer,
        state: undefined,
        options: { resizable: true, tracks: { cols: [100, 100] }, cell: { w: 100, h: 100 } },
      });
      const segments = result.affordances.filter(({ id }) => id.startsWith('track-x-0:row-'));
      expect(segments.map(({ keyboardGroup }) => keyboardGroup)).toEqual([
        'track-x-0',
        'track-x-0',
      ]);
      for (const [row, id] of ['a', 'c'].entries()) {
        const pane = result.placements.get(id)!;
        const seam = segments[row]!;
        expect(seam.rect.x + seam.rect.w / 2).toBeCloseTo(pane.x + pane.w);
        expect(seam.rect.y).toBeCloseTo(pane.y);
        expect(seam.rect.h).toBeCloseTo(pane.h);
        if (sticky) expect(seam.sticky!.x! + seam.rect.w / 2).toBeCloseTo(pane.w);
      }
    },
  );

  it('projects a tilted divider at the depth of its spanning cells', () => {
    const strategy = warp(gridStrategy, [tilt({ tilt: 1 })]);
    const items = ['left', 'right'].map((id) => ({ id, placement: { span: { rows: 2 } } }));
    const result = strategy.layout({
      items,
      container: { w: 400, h: 400 },
      state: undefined,
      options: { resizable: true, tracks: { cols: [100, 100] }, cell: { w: 100, h: 100 } },
    });
    const edge = result.placements.get('left')!.x + result.placements.get('left')!.w;
    const segments = result.affordances.filter(({ id }) => id.startsWith('track-x-0:row-'));
    expect(segments).toHaveLength(2);
    for (const { rect } of segments) expect(rect.x + rect.w / 2).toBeCloseTo(edge);
  });

  it('aligns each tilted track seam with its row divider', () => {
    const dispatched: string[] = [];
    const strategy = warp(
      {
        ...gridStrategy,
        dispatchAffordance({ event, affordance }) {
          dispatched.push(event.affordanceId, affordance.id);
        },
      },
      [tilt({ tilt: 1 })],
    );
    const input = {
      items: ['a', 'b', 'c', 'd'].map(item),
      container: { w: 400, h: 400 },
      state: undefined,
      options: { resizable: true, tracks: { cols: [100, 100] }, cell: { w: 100, h: 100 } },
    };
    const result = strategy.layout(input);
    const segments = result.affordances.filter((seam) => seam.id.startsWith('track-x-0:row-'));
    expect(segments).toHaveLength(2);
    for (const [index, id] of ['a', 'c'].entries()) {
      const seam = segments[index]!.rect;
      const pane = result.placements.get(id)!;
      expect(seam.x + seam.w / 2).toBeCloseTo(pane.x + pane.w);
    }
    const affordance = segments[1]!;
    strategy.dispatchAffordance?.({
      ...input,
      parentId: asNodeId('grid'),
      store: new Store(),
      affordance,
      event: { affordanceId: affordance.id, kind: 'drag', payload: { dx: 8 } },
    });
    expect(dispatched).toEqual(['track-x-0', 'track-x-0']);
  });
});

describe('warp inverts the motion of an affordance', () => {
  it('keeps a title-band grip at its press fraction after the scale changes', () => {
    const pane = rect(40, 80, 100, 100);
    const band = rect(40, 80, 100, 24);
    const base = fixedStrategy({ a: pane });
    base.layout = () => ({
      ...resultOf({ a: pane }),
      affordances: [{ id: 'desktop:drag:a', kind: 'drag-xy', childId: 'a', rect: band }],
    });
    const strategy = warp(base, [tilt({ tilt: 1 })]);
    const input = { items: [item('a')], container: CONTAINER, state: undefined, options: {} };
    const affordance = strategy.layout(input).affordances[0]!;
    const shown = affordance.rect;
    const point = { x: shown.x + shown.w / 2, y: shown.y + shown.h * 0.8 };
    strategy.reduce?.(
      undefined,
      {
        kind: 'drag',
        affordanceId: affordance.id,
        payload: { point, grabOffset: { x: 0, y: 7.2 }, handleGrabRatioY: 0.8 },
      },
      { ...input, affordance },
    );
    expect(base.seen[0]?.payload.grabOffset?.y).toBeCloseTo(7.2);
    expect(base.seen[0]?.payload.dy ?? 0).toBeCloseTo(0);
  });

  it('inverts a desktop edge grip in the field of its drawn rect', () => {
    const pane = rect(0, 0, 100, 100);
    const base = fixedStrategy({ a: pane });
    base.layout = () => ({
      ...resultOf({ a: pane }),
      affordances: [
        { id: 'desktop:resize:e:a', kind: 'resize-x', childId: 'a', rect: rect(96, 0, 4, 100) },
      ],
    });
    const strategy = warp(base, [swell({ gain: 2, reach: 100 })]);
    const point = { x: 120, y: 50 };
    const input = {
      items: [item('a')],
      container: CONTAINER,
      state: undefined,
      options: {},
      pointer: point,
    };
    const affordance = strategy.layout(input).affordances[0]!;
    strategy.reduce?.(
      undefined,
      {
        kind: 'drag',
        affordanceId: affordance.id,
        layoutPointer: point,
        payload: { point, dx: 20, edgeGrabOffset: { x: 0, y: 0 } },
      },
      { ...input, affordance },
    );
    expect(base.seen[0]?.payload.edgeGrabOffset?.x).toBeCloseTo(0);
  });

  it('keeps a tilted window recoverable across the far vanishing line', () => {
    const store = new Store();
    const parentId = asNodeId('desktop');
    const id = asNodeId('window');
    const options = { drag: true, clamp: false };
    const container = { w: 400, h: 200 };
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [tilt({ tilt: 2 })]);
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
    );
    store.registerNode(
      createNode({ id, parentId, placement: { x: 70, y: 40, size: { w: 100, h: 100 } } }),
    );
    store.showNode(id);
    const input = () => {
      const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
      return { items, container, options, state: desktop.initialState(items, options) };
    };
    const handle = () =>
      strategy.layout(input()).affordances.find((aff) => aff.kind === 'drag-xy')!;
    const grab = ({ x, y, w, h }: Rect) => ({ x: x + 0.5 * w, y: y + 0.8 * h });
    const start = grab(handle().rect);
    for (const y of [-45, -49, -50, -51, -60, start.y]) {
      const affordance = handle();
      const prior = grab(affordance.rect);
      const point = { x: start.x, y };
      dispatchStrategyAffordance(strategy, {
        ...input(),
        store,
        parentId,
        affordance,
        event: {
          kind: 'drag',
          affordanceId: affordance.id,
          payload: {
            point,
            dx: point.x - prior.x,
            dy: point.y - prior.y,
          },
        },
      });

      const after = grab(handle().rect);
      expect(after.x).toBeCloseTo(point.x, 5);
      expect(after.y).toBeCloseTo(point.y, 5);
      expect(store.getPlacement(id)?.y).toBeGreaterThan(-800);
    }
  });

  it.each([
    { h: 300, exact: false },
    { h: 60, exact: true },
  ])('moves a $h px tilted window steadily with small title drags', ({ h, exact }) => {
    const store = new Store();
    const parentId = asNodeId('desktop');
    const id = asNodeId('window');
    const options = { drag: true, clamp: false };
    const container = { w: 400, h: 200 };
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [tilt({ tilt: 2 })]);
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
    );
    store.registerNode(
      createNode({ id, parentId, placement: { x: 100, y: 190 - h, size: { w: 100, h } } }),
    );
    store.showNode(id);
    const input = () => {
      const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
      return { items, container, options, state: desktop.initialState(items, options) };
    };
    const handle = () =>
      strategy.layout(input()).affordances.find((aff) => aff.kind === 'drag-xy')!;
    const grab = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    for (const dy of [4, 4, -4, -4, -4, 4]) {
      const affordance = handle();
      const from = grab(affordance.rect);
      const before = Number(store.getPlacement(id)?.y);
      const point = { x: from.x, y: from.y + dy };
      dispatchStrategyAffordance(strategy, {
        ...input(),
        store,
        parentId,
        affordance,
        event: { kind: 'drag', affordanceId: affordance.id, payload: { point, dx: 0, dy } },
      });
      const moved = Number(store.getPlacement(id)?.y) - before;
      expect(moved * Math.sign(dy)).toBeGreaterThan(0);
      expect(Math.abs(moved)).toBeLessThan(10);
      if (exact) expect(grab(handle().rect).y).toBeCloseTo(point.y);
    }
  });

  it.each(['tilt', 'swell'] as const)(
    'tests floating fill against drawn panes under %s',
    (mode) => {
      const tilted = mode === 'tilt';
      const floating = floatingStrategy(gridStrategy);
      const strategy = warp(floating, [
        tilted ? tilt({ tilt: 1 }) : swell({ gain: 1, lift: 40, reach: 100 }),
      ]);
      const items: LayoutItem[] = [
        {
          id: 'tile',
          ...(tilted ? {} : { placement: { cell: { col: 0, row: 1 }, span: { cols: 2 } } }),
        },
        { id: 'window', placement: { floating: true }, hints: { preferredSize: { w: 20, h: 40 } } },
      ];
      const options = { snap: 'fill', cols: 2, cell: { w: 100, h: 100 }, handleSize: 0 };
      const container = { w: 400, h: 400 };
      const state = {
        ...floating.initialState(items, options),
        at: { window: { x: 0, y: 360, anchor: null } },
      };
      const point = tilted ? { x: 110, y: 45 } : { x: 10, y: 80 };
      const before = strategy.layout({ items, state, options, container, pointer: point });
      const affordance = before.affordances.find(({ id }) => id === 'floating:drag:window')!;
      const tile = before.placements.get('tile')!;
      expect(point.y >= tile.y && point.y < tile.y + tile.h).toBe(tilted);
      const next = strategy.reduce?.(
        state,
        {
          kind: 'drag',
          affordanceId: affordance.id,
          layoutPointer: point,
          payload: {
            point,
            dx: point.x - affordance.rect.x - 10,
            dy: point.y - affordance.rect.y - 10,
          },
        },
        { items, container, options, affordance },
      );
      expect(next?.at.window?.fill).toBe(tilted ? 'tile' : undefined);
    },
  );

  it.each([0, 10])(
    'keeps a tall tilted floating grab on its current depth branch (dy=%s)',
    (dy) => {
      const floating = floatingStrategy(gridStrategy);
      const strategy = warp(floating, [tilt({ tilt: 2, horizon: 0.75 })]);
      const items: LayoutItem[] = [
        {
          id: 'window',
          placement: { floating: true },
          hints: { preferredSize: { w: 100, h: 350 } },
        },
      ];
      const options = { snap: 'fill', handleSize: 0 };
      const container = { w: 400, h: 400 };
      const state = {
        ...floating.initialState(items, options),
        at: { window: { x: 100, y: 25, anchor: null } },
      };
      const input = { items, state, options, container };
      const result = strategy.layout(input);
      const pane = result.placements.get('window')!;
      const affordance = result.affordances.find(({ id }) => id === 'floating:drag:window')!;
      const grabRatio = { x: 0.5, y: 0.1 };
      const point = {
        x: pane.x + pane.w * grabRatio.x + 20,
        y: pane.y + pane.h * grabRatio.y + dy,
      };
      const next = strategy.reduce?.(
        state,
        {
          kind: 'drag',
          affordanceId: affordance.id,
          payload: { point, rawPoint: point, dx: 20, dy, grabRatio },
        },
        { items, container, options, affordance },
      );
      const scale = pane.w / 100;
      expect(next?.at.window?.y).toBeCloseTo(25 + dy / scale);
      expect(next?.at.window?.x).toBeCloseTo(100 + 20 / scale);
    },
  );

  it('selects the free tilt root nearest the window’s former fill edge', () => {
    const lens = tilt({ tilt: 2, horizon: 0.75 }) as TiltPass;
    const input = args({ container: { w: 400, h: 400 } });
    const filled = rect(90, 5, 120, 370);
    const free = rect(100, 25, 100, 350);
    const result = lens.apply(resultOf({ filled, free }), input);
    const shown = result.placements.get('free')!;
    const ratio = { x: 0.5, y: 0.1 };
    const point = { x: shown.x + shown.w * ratio.x, y: shown.y + shown.h * ratio.y };
    const grab = lens[INVERT_FLOAT_GRAB](
      point,
      free,
      ratio,
      input,
      filled,
      result.placements.get('filled'),
    );
    expect(grab.x).toBeCloseTo(free.x + free.w * ratio.x);
    expect(grab.y).toBeCloseTo(free.y + free.h * ratio.y);
  });

  it('fills an icon tile even when a desktop window covers it', () => {
    const floating = floatingStrategy(gridStrategy);
    const desktop = desktopStrategy(floating);
    const strategy = warp(desktop, [tilt({ tilt: 1 })]);
    const items: LayoutItem[] = [
      { id: 'tile', placement: { icon: true, cell: { col: 0, row: 0 } } },
      {
        id: 'float',
        placement: { icon: true, floating: true },
        hints: { preferredSize: { w: 40, h: 40 } },
      },
      { id: 'window', placement: { x: 0, y: 0, size: { w: 100, h: 100 } } },
    ];
    const options = { inner: { snap: 'fill', cols: 2, cell: { w: 100, h: 100 } } };
    const container = { w: 400, h: 400 };
    const state = desktop.initialState(items, options);
    const input = { items, options, state, container };
    const result = strategy.layout(input);
    const tile = result.placements.get('tile')!;
    const point = { x: tile.x + tile.w / 2, y: tile.y + tile.h / 2 };
    expect(result.placements.get('window')).toMatchObject({
      x: tile.x,
      y: tile.y,
      w: tile.w,
      h: tile.h,
    });
    const affordance = result.affordances.find(({ id }) => id === 'floating:drag:float')!;
    const next = strategy.reduce?.(
      state,
      {
        affordanceId: affordance.id,
        kind: 'drag',
        payload: { point, dx: 1, dy: 1 },
      },
      { ...input, affordance },
    );
    expect(next?.inner?.at.float?.fill).toBe('tile');
  });

  it.each(['plain', 'paged', 'nested'] as const)(
    'keeps the grab point when leaving a larger tilt fill (%s)',
    (variant) => {
      const paged = variant !== 'plain';
      const floating = floatingStrategy(gridStrategy);
      const page = pageStrategy(
        variant === 'nested' ? warp(floating, [tilt({ tilt: 1 })]) : floating,
      );
      const base = (paged ? page : floating) as LayoutStrategy<unknown, string>;
      const pan: Pass = {
        name: 'pan',
        moves: true,
        apply: (result) => mapResult(result, (rect) => ({ rect: { ...rect, x: rect.x + 20 } })),
        invert: (point) => ({ ...point, x: point.x - 20 }),
      };
      const strategy = warp(base, [variant === 'nested' ? pan : tilt({ tilt: 1 })]);
      const items: LayoutItem[] = [
        { id: 'tile', placement: { cell: { col: 0, row: 0 }, span: { rows: 2 } } },
        { id: 'window', placement: { floating: true }, hints: { preferredSize: { w: 40, h: 40 } } },
      ];
      const inner = { snap: 'fill', cols: 2, cell: { w: 100, h: 100 }, handleSize: 0 };
      const options = paged ? { bar: 0, inner } : inner;
      const container = { w: 400, h: 400 };
      const local = {
        ...floating.initialState(items, inner),
        at: { window: { x: 0, y: 0, anchor: null, fill: 'tile' } },
      };
      const state = paged ? { ...page.initialState(items, options), inner: local } : local;
      const input = { items, state, options, container };
      const laid = strategy.layout(input);
      const affordance = laid.affordances.find(({ id }) => id === 'floating:drag:window')!;
      const filled = laid.placements.get('window')!;
      const point = { x: 295, y: 220 };
      const grabRatio = { x: 0.5, y: 0.5 };
      const next = strategy.reduce?.(
        state,
        {
          kind: 'drag',
          affordanceId: affordance.id,
          payload: {
            point,
            rawPoint: point,
            dx: point.x - (filled.x + filled.w * grabRatio.x),
            dy: point.y - (filled.y + filled.h * grabRatio.y),
            grabRatio,
          },
        },
        { items, container, options, affordance },
      );

      expect(next).toBeDefined();
      const free = strategy.layout({ ...input, state: next! }).placements.get('window')!;
      expect(free.x + free.w / 2).toBeCloseTo(point.x);
      expect(free.y + free.h / 2).toBeCloseTo(point.y);
    },
  );

  it.each([
    { mode: 'tilt', from: 'free' },
    { mode: 'swell', from: 'free' },
    { mode: 'swell', from: 'fill' },
  ])('keeps the grab point on a $from window dragged over empty space under $mode', (c) => {
    const floating = floatingStrategy(gridStrategy);
    const strategy = warp(floating, [
      c.mode === 'tilt' ? tilt({ tilt: 1 }) : swell({ reach: 100, lift: 40 }),
    ]);
    const items: LayoutItem[] = [
      { id: 'tile', placement: { cell: { col: 0, row: 0 } } },
      { id: 'window', placement: { floating: true }, hints: { preferredSize: { w: 100, h: 100 } } },
    ];
    const options = { snap: 'fill', cols: 2, cell: { w: 150, h: 100 }, handleSize: 0 };
    const container = { w: 600, h: 600 };
    const fill = c.from === 'fill' ? { fill: 'tile' } : {};
    const state = {
      ...floating.initialState(items, options),
      at: { window: { x: 300, y: 200, anchor: null, ...fill } },
    };
    const point = { x: 400, y: 300 };
    const input = { items, options, container, pointer: point };
    const laid = strategy.layout({ ...input, state });
    const affordance = laid.affordances.find(({ id }) => id === 'floating:drag:window')!;
    const drawn = laid.placements.get('window')!;
    const ratio = { x: 0.25, y: 0.5 };
    const at = (r: Rect) => ({ x: r.x + r.w * ratio.x, y: r.y + r.h * ratio.y });
    const next = strategy.reduce?.(
      state,
      {
        kind: 'drag',
        affordanceId: affordance.id,
        layoutPointer: point,
        payload: {
          point,
          rawPoint: point,
          dx: point.x - at(drawn).x,
          dy: point.y - at(drawn).y,
          grabRatio: ratio,
        },
      },
      { items, container, options, affordance },
    );
    expect(next?.at.window?.fill).toBeUndefined();
    const moved = at(strategy.layout({ ...input, state: next! }).placements.get('window')!);
    expect(moved.x).toBeCloseTo(point.x);
    expect(moved.y).toBeCloseTo(point.y);
  });

  it('keeps a warped floating pane filled when its sticky target has scrolled', () => {
    const floating = floatingStrategy(gridStrategy);
    const strategy = warp(floating, [tilt({ tilt: 1 })]);
    const items: LayoutItem[] = [
      { id: 'frozen', placement: { sticky: 'y' } },
      { id: 'window', placement: { floating: true }, hints: { preferredSize: { w: 40, h: 40 } } },
    ];
    const options = { snap: 'fill', cols: 1, cell: { w: 100, h: 100 } };
    const container = { w: 400, h: 400 };
    const state = {
      ...floating.initialState(items, options),
      at: { window: { x: 0, y: 0, anchor: null, fill: 'frozen' } },
    };
    const laid = strategy.layout({ items, state, options, container });
    const affordance = laid.affordances.find(({ id }) => id === 'floating:drag:window')!;
    const pane = laid.placements.get('frozen')!;
    expect(affordance.sticky?.y).toBeDefined();
    const point = { x: pane.x + pane.w / 2, y: pane.y + pane.h / 2 };
    const rawPoint = { ...point, y: point.y + 120 };

    const next = strategy.reduce?.(
      state,
      {
        kind: 'drag',
        affordanceId: affordance.id,
        payload: { point, rawPoint, dx: 1, dy: 1 },
      },
      { items, container, options, affordance },
    );

    expect(next?.at.window?.fill).toBe('frozen');
  });

  it('hits a separate sticky fill target under the scrolled pointer', () => {
    const floating = floatingStrategy(gridStrategy);
    const strategy = warp(floating, [tilt({ tilt: 1 })]);
    const items: LayoutItem[] = [
      { id: 'frozen', placement: { sticky: 'y' } },
      { id: 'window', placement: { floating: true }, hints: { preferredSize: { w: 40, h: 40 } } },
    ];
    const options = { snap: 'fill', cols: 1, cell: { w: 100, h: 100 } };
    const container = { w: 400, h: 400 };
    const state = {
      ...floating.initialState(items, options),
      at: { window: { x: 280, y: 170, anchor: null } },
    };
    const laid = strategy.layout({ items, state, options, container });
    const affordance = laid.affordances.find(({ id }) => id === 'floating:drag:window')!;
    const pane = laid.placements.get('frozen')!;
    const viewport = { x: 0, y: 240, w: 400, h: 300 };
    const point = {
      x: pane.x + pane.w / 2,
      y: viewport.y + (laid.sticky?.get('frozen')?.y ?? 0) + pane.h / 2,
    };
    const next = strategy.reduce?.(
      state,
      {
        kind: 'drag',
        affordanceId: affordance.id,
        layoutViewport: viewport,
        payload: { point, rawPoint: point, dx: -100, dy: 20 },
      },
      { items, container, options, affordance },
    );
    expect(next?.at.window?.fill).toBe('frozen');
  });

  it.each(['row', 'column'] as const)('matches the drawn grid %s divider under swell', (seam) => {
    let forwarded: LayoutEvent | undefined;
    const grid = {
      ...gridStrategy,
      dispatchAffordance(
        input: Parameters<NonNullable<typeof gridStrategy.dispatchAffordance>>[0],
      ) {
        forwarded = input.event;
      },
    };
    const passes =
      seam === 'column'
        ? [tilt({ tilt: 1 }), swell({ gain: 2, reach: 100 })]
        : [swell({ gain: 2, reach: 100 })];
    const strategy = warp(grid, passes);
    const input = {
      items: ['a', 'b', 'c', 'd'].map(item),
      container: { w: 400, h: 400 },
      options: {
        resizable: true,
        tracks: { cols: [100, 100], rows: [100, 100] },
        cell: { w: 100, h: 100 },
        gap: 20,
      },
      pointer: { x: 120, y: 35 },
      state: undefined,
    };
    const id = seam === 'column' ? 'track-x-0:row-0' : 'track-y-0:col-0';
    const affordance = strategy.layout(input).affordances.find((a) => a.id === id)!;
    const { x, y, w, h } = affordance.rect;
    const point = { x: x + w / 2, y: y + h / 2 };
    strategy.dispatchAffordance?.({
      ...input,
      parentId: asNodeId('grid'),
      store: new Store(),
      affordance,
      event: {
        kind: 'drag',
        affordanceId: id,
        layoutPointer: input.pointer,
        payload: { point, dx: 0, dy: 15 },
      },
    });
    // The first column draws at 1.3 times its size, so its edge travels 1.15 per flat pixel.
    if (seam === 'row') expect(forwarded?.payload.dy).toBeCloseTo(15 / 1.15);
    else {
      const flat = gridStrategy.layout(input).affordances.find((a) => a.id === 'track-x-0')!.rect;
      expect(forwarded?.payload.point?.x).toBeCloseTo(flat.x + flat.w / 2);
      expect(forwarded?.payload.dx).toBe(0);
    }
  });

  it('draws a row divider along each column’s own edge when swell only magnifies', () => {
    const { affordances, placements } = warp(gridStrategy, [swell({ gain: 2, reach: 100 })]).layout(
      {
        items: ['a', 'b', 'c', 'd'].map(item),
        container: { w: 200, h: 200 },
        options: { resizable: true, tracks: { cols: [100, 100], rows: [100, 100] } },
        state: undefined,
        pointer: { x: 50, y: 50 },
      },
    );
    for (const [col, id] of ['a', 'b'].entries()) {
      const { rect } = affordances.find((a) => a.id === `track-y-0:col-${col}`)!;
      const pane = placements.get(id)!;
      expect(rect.y + rect.h / 2).toBeCloseTo(pane.y + pane.h);
      expect(rect.w).toBeCloseTo(pane.w);
    }
  });

  it.each(['grid span', 'desktop edge'] as const)(
    'keeps a magnified %s handle under a drag across the swell',
    (base) => {
      const grid = base === 'grid span';
      const flat = grid ? gridStrategy : desktopStrategy();
      const strategy = warp(flat as LayoutStrategy<unknown, string>, [
        swell({ gain: 2, reach: 100 }),
      ]);
      const at = (h: number) =>
        ({
          items: [
            {
              id: 'a',
              placement: grid
                ? { cell: { col: 0, row: 0 }, span: { rows: h / 100 } }
                : { x: 0, y: 0, size: { w: 100, h } },
            },
            ...(grid ? [{ id: 'b', placement: { cell: { col: 3, row: 0 } } }] : []),
          ],
          container: { w: 400, h: 400 },
          options: grid
            ? { resizable: true, cols: 4, cell: { w: 100, h: 100 } }
            : { resizable: true, clamp: false },
          state: flat.initialState?.([], {}),
          pointer: { x: 50, y: 50 },
        }) as Parameters<typeof strategy.layout>[0];
      const id = grid ? 'resize-y-a' : 'desktop:resize:s:a';
      const affordance = strategy.layout(at(100)).affordances.find((a) => a.id === id)!;
      const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
      const from = center(affordance.rect);
      const point = center(strategy.layout(at(200)).affordances.find((a) => a.id === id)!.rect);
      let dy: number | undefined;
      const spy = warp(
        {
          ...flat,
          dispatchAffordance: ({ event }) => {
            dy = event.payload.dy;
          },
        } as LayoutStrategy<unknown, string>,
        [swell({ gain: 2, reach: 100 })],
      );
      spy.dispatchAffordance?.({
        ...at(100),
        parentId: asNodeId('parent'),
        store: new Store(),
        affordance,
        event: {
          kind: 'drag',
          affordanceId: id,
          layoutPointer: { x: 50, y: 50 },
          payload: { point, dx: 0, dy: point.y - from.y },
        },
      });
      expect(dy).toBeCloseTo(100);
    },
  );

  it('keeps each resize sample in its own moving swell field', () => {
    const base = fixedStrategy({});
    base.layout = () => ({
      ...resultOf({}),
      affordances: [{ id: 'span', kind: 'resize-y', rect: rect(0, 98, 200, 4) }],
    });
    const strategy = warp(base, [swell({ axis: 'y', gain: 3, reach: 100 })]);
    const press = { x: 40, y: 100 };
    const point = { x: 40, y: 200 };
    const input = {
      items: [],
      container: CONTAINER,
      state: undefined,
      options: {},
      pointer: point,
    };
    const affordance = strategy.layout(input).affordances[0]!;
    strategy.reduce?.(
      undefined,
      {
        kind: 'drag',
        affordanceId: affordance.id,
        layoutPointer: point,
        payload: { point, dy: 100, press: { point: press } },
      },
      { ...input, affordance },
    );
    expect(base.seen[0]?.payload.press?.point.y).toBeCloseTo(100);
    expect(base.seen[0]?.payload.point?.y).toBeCloseTo(200);
  });

  it('uses the same stationary swell field for both endpoints of a resize', () => {
    const base = fixedStrategy({});
    base.layout = () => ({
      ...resultOf({}),
      affordances: [{ id: 'seam', kind: 'resize-x', rect: rect(98, 0, 4, 200) }],
    });
    const strategy = warp(base, [swell({ gain: 2, reach: 100 })]);
    const pointer = { x: 100, y: 40 };
    const laid = strategy.layout({
      items: [],
      container: CONTAINER,
      options: {},
      state: undefined,
      pointer,
    });
    const affordance = laid.affordances[0]!;
    strategy.reduce?.(
      undefined,
      {
        kind: 'drag',
        affordanceId: affordance.id,
        layoutPointer: pointer,
        payload: { dx: 20, point: { x: 120, y: 40 } },
      },
      { items: [], container: CONTAINER, options: {}, affordance },
    );
    expect(base.seen[0]?.payload.dx).toBeCloseTo(200 - Math.sqrt(36000));
  });

  it('holds a north desktop resize at the pane’s fixed near-edge depth', () => {
    const store = new Store();
    const parentId = asNodeId('desktop');
    const id = asNodeId('window');
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [tilt({ tilt: 1 })]);
    const container = { w: 400, h: 400 };
    const options = { resizable: true };
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
    );
    store.registerNode(
      createNode({ id, parentId, placement: { x: 100, y: 100, size: { w: 100, h: 100 } } }),
    );
    store.showNode(id);
    const input = () => {
      const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
      return { items, container, options, state: desktop.initialState(items, options) };
    };
    const layout = strategy.layout(input());
    const affordance = layout.affordances.find(({ id }) => id === 'desktop:resize:n:window')!;
    const { x, y, w, h } = affordance.rect;
    const point = { x: x + w / 2, y: y + h / 2 - 20 };
    dispatchStrategyAffordance(strategy, {
      ...input(),
      store,
      parentId,
      affordance,
      event: { kind: 'drag', affordanceId: affordance.id, payload: { point, dx: 0, dy: -20 } },
    });

    expect(store.getPlacement(id)).toMatchObject({ y: 70, size: { h: 130 } });
    const after = strategy.layout(input()).affordances.find(({ id }) => id === affordance.id)!.rect;
    expect(after.y + after.h / 2).toBeCloseTo(point.y);
  });

  it('keeps the south desktop edge grab under the pointer as its depth changes', () => {
    const store = new Store();
    const parentId = asNodeId('desktop');
    const id = asNodeId('window');
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [tilt({ tilt: 1 })]);
    const container = { w: 400, h: 400 };
    const options = { resizable: true, clamp: false };
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
    );
    store.registerNode(
      createNode({ id, parentId, placement: { x: 100, y: 100, size: { w: 100, h: 100 } } }),
    );
    store.showNode(id);
    const input = () => {
      const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
      return { items, container, options, state: desktop.initialState(items, options) };
    };
    const find = () =>
      strategy.layout(input()).affordances.find(({ id }) => id === 'desktop:resize:s:window')!;
    const affordance = find();
    const pane = () => strategy.layout(input()).placements.get(id)!;
    const { x, w } = affordance.rect;
    const edgeGrabOffset = { x: 0, y: -2 };
    const point = { x: x + w / 2, y: pane().y + pane().h + edgeGrabOffset.y + 30 };
    dispatchStrategyAffordance(strategy, {
      ...input(),
      store,
      parentId,
      affordance,
      event: {
        kind: 'drag',
        affordanceId: affordance.id,
        payload: { point, dx: 0, dy: 30, edgeGrabOffset },
      },
    });
    const after = pane();
    expect(after.y + after.h + edgeGrabOffset.y).toBeCloseTo(point.y);
    dispatchStrategyAffordance(strategy, {
      ...input(),
      store,
      parentId,
      affordance: find(),
      event: {
        kind: 'drag',
        affordanceId: affordance.id,
        payload: { point, dx: 0, dy: 0, edgeGrabOffset },
      },
    });
    expect(pane()).toEqual(after);
    expect(store.getPlacement(id)?.y).toBe(100);
  });

  it.each(['tilt', 'paged tilt', 'cross swell'] as const)(
    'follows the pointer in a strip under %s',
    (deformation) => {
      const store = new Store();
      const parentId = asNodeId('strip');
      const a = asNodeId('a');
      const b = asNodeId('b');
      const tilted = deformation !== 'cross swell';
      const paged = deformation === 'paged tilt';
      const axis = tilted ? 'x' : 'y';
      const extent = tilted ? 'w' : 'h';
      const strip = { axis, crossAlign: 'start' };
      const options = paged ? { bar: 24, barSide: 'top', inner: strip } : strip;
      const container = { w: 400, h: tilted ? 400 : 300 };
      const pointer = { x: 200, y: 120 };
      const base = (paged ? pageStrategy(stripStrategy) : stripStrategy) as LayoutStrategy<
        unknown,
        string
      >;
      const strategy = warp(base, tilted ? [tilt({ tilt: 1 })] : [swell({ gain: 2 })]);
      store.registerNode(
        createNode({ id: parentId, container: { strategyId: 'strip', config: options } }),
      );
      for (const id of [a, b]) {
        store.registerNode(
          createNode({
            id,
            parentId,
            hints: { preferredSize: { w: 100, h: 100 }, ...(tilted ? { aspect: 1 } : {}) },
          }),
        );
        store.showNode(id);
      }
      const input = () => {
        const items = [a, b].map((id) => nodeToLayoutItem(store.truth.getNode(id)!));
        return {
          items,
          container,
          options,
          state: base.initialState?.(items, options),
          ...(tilted ? {} : { pointer }),
        };
      };
      const handle = () =>
        strategy.layout(input()).affordances.find(({ childId }) => childId === a)!;
      const affordance = handle();
      const step = tilted ? 10 : 20;
      const { x, y, w, h } = affordance.rect;
      const point = { x: x + w / 2 + (tilted ? step : 0), y: y + h / 2 + (tilted ? 0 : step) };
      dispatchStrategyAffordance(strategy, {
        ...input(),
        store,
        parentId,
        affordance,
        event: {
          kind: 'drag',
          affordanceId: affordance.id,
          ...(tilted ? {} : { layoutPointer: pointer }),
          payload: { point, dx: tilted ? step : 0, dy: tilted ? 0 : step },
        },
      });
      const shown = handle().rect;
      expect(shown[axis] + shown[extent] / 2).toBeCloseTo(point[axis], 3);
    },
  );

  it.each([
    { axis: 'x', origin: 100, step: 1, follows: false, tilted: false },
    { axis: 'x', origin: 0, step: 10, follows: false, tilted: false },
    { axis: 'y', origin: 100, step: 1, follows: false, tilted: true },
    { axis: 'x', origin: 100, step: 1, follows: true, tilted: true },
    { axis: 'y', origin: 100, step: 1, follows: true, tilted: false },
  ] as const)(
    'infers a desktop grab in the old $axis swell field ($origin, follows=$follows, tilted=$tilted)',
    ({ axis, origin, step, follows, tilted }) => {
      const store = new Store();
      const parentId = asNodeId('desktop');
      const id = asNodeId('window');
      const desktop = desktopStrategy();
      const pass = swell({ axis, gain: 2, reach: 100 });
      const strategy = warp(desktop, tilted ? [pass, tilt({ tilt: 0.5 })] : [pass]);
      const options = { drag: true, handleSize: 100 };
      const container = { w: 400, h: 400 };
      store.registerNode(
        createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
      );
      store.registerNode(
        createNode({ id, parentId, placement: { x: origin, y: origin, size: { w: 100, h: 100 } } }),
      );
      store.showNode(id);
      const input = (pointer: LayoutPoint) => {
        const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
        return { items, options, container, pointer, state: desktop.initialState(items, options) };
      };
      const center = ({ x, y, w, h }: Rect) => ({ x: x + w / 2, y: y + h / 2 });
      const fixed = { x: 0, y: 0 };
      let previous = fixed;
      if (follows) {
        // A following field can draw the pane's center under the old pointer.
        for (let i = 0; i < 20; i++)
          previous = center(strategy.layout(input(previous)).placements.get(id)!);
      }
      previous = center(strategy.layout(input(previous)).placements.get(id)!);
      const point = { ...previous, [axis]: previous[axis] + step };
      const pointer = follows ? point : fixed;
      const affordance = strategy
        .layout(input(pointer))
        .affordances.find(({ id }) => id.startsWith('desktop:drag:'))!;
      dispatchStrategyAffordance(strategy, {
        ...input(pointer),
        store,
        parentId,
        affordance,
        event: {
          kind: 'drag',
          affordanceId: affordance.id,
          layoutPointer: pointer,
          payload: { point, rawPoint: point, dx: point.x - previous.x, dy: point.y - previous.y },
        },
      });
      const moved = center(strategy.layout(input(pointer)).placements.get(id)!);
      expect(moved.x).toBeCloseTo(point.x, 2);
      expect(moved.y).toBeCloseTo(point.y, 2);
    },
  );

  it('moves an unstepped strip divider under the cursor in a moving swell field', () => {
    const store = new Store();
    const parentId = asNodeId('strip');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const options = {};
    const container = { w: 300, h: 100 };
    const strategy = warp(stripStrategy, [swell({ gain: 2, reach: 100 })]);
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'strip', config: options } }),
    );
    for (const id of [a, b]) {
      store.registerNode(createNode({ id, parentId, placement: { size: { w: 100 } } }));
      store.showNode(id);
    }
    const input = (pointer: LayoutPoint) => ({
      items: [a, b].map((id) => nodeToLayoutItem(store.truth.getNode(id)!)),
      container,
      options,
      pointer,
      state: undefined,
    });

    const previous = { x: 100, y: 50 };
    const point = { x: 120, y: 50 };
    const before = strategy.layout(input(previous)).affordances[0]!.rect;
    expect(before.x + before.w / 2).toBeCloseTo(previous.x);
    const affordance = strategy.layout(input(point)).affordances[0]!;
    dispatchStrategyAffordance(strategy, {
      ...input(point),
      store,
      parentId,
      affordance,
      event: {
        kind: 'drag',
        affordanceId: affordance.id,
        layoutPointer: point,
        payload: { point, dx: point.x - previous.x, dy: 0 },
      },
    });

    expect(strategy.layout(input(point)).placements.get(a)?.x).toBeLessThan(point.x);
    const updated = strategy.layout(input(point)).affordances[0]!.rect;
    expect(updated.x + updated.w / 2).toBeCloseTo(point.x, 5);
  });

  it('forwards the flat strip’s focus visibility with zoom and capacity', () => {
    const strategy = warp(stripStrategy, [tilt({ tilt: 1 })]);
    const items = [item('a'), item('b'), item('c')];
    const options = { zoom: 'b', maxItems: 1 };
    expect(strategy.shownChildren?.({ items, state: undefined, options })).toEqual(['b']);
    expect(
      strategy.shownChildren?.({
        items: items.filter(({ id }) => id !== 'b'),
        state: undefined,
        options,
      }),
    ).toEqual(['a']);
  });

  it('keeps a vertically dragged tilted title bar under a stationary screen x', () => {
    const store = new Store();
    const parentId = asNodeId('desktop');
    const pane = asNodeId('window');
    const options = { drag: true };
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [tilt({ tilt: 1 })]);
    const container = { w: 400, h: 400 };
    store.registerNode(
      createNode({
        id: parentId,
        kind: 'zone',
        container: { strategyId: 'desktop', config: options },
      }),
    );
    store.registerNode(
      createNode({
        id: pane,
        parentId,
        kind: 'window',
        placement: { x: 0, y: 100, size: { w: 100, h: 100 } },
      }),
    );
    store.showNode(pane);
    const input = () => {
      const items = [nodeToLayoutItem(store.truth.getNode(pane)!)];
      return { items, container, options, state: desktop.initialState(items, options) };
    };
    const band = () => strategy.layout(input()).affordances.find(({ kind }) => kind === 'drag-xy')!;
    const atGrab = (r: Rect) => ({ x: r.x + r.w * 0.63, y: r.y + r.h * 0.4 });
    const start = atGrab(band().rect);
    for (const dy of [40, 40, -20]) {
      const affordance = band();
      const from = atGrab(affordance.rect);
      const point = { x: start.x, y: from.y + dy };
      dispatchStrategyAffordance(strategy, {
        ...input(),
        store,
        parentId,
        affordance,
        event: { kind: 'drag', affordanceId: affordance.id, payload: { point, dx: 0, dy } },
      });
      const next = atGrab(band().rect);
      expect(next.x).toBeCloseTo(start.x);
      expect(next.y).toBeCloseTo(point.y);
    }
  });

  it.each([
    { edge: 'e', dx: -60 },
    { edge: 'se', dx: 30 },
    { edge: 'ne', dx: 30 },
    { edge: 'nw', dx: 30 },
  ])('keeps a swelled desktop $edge edge on a horizontal pointer path', ({ edge, dx }) => {
    const store = new Store();
    const parentId = asNodeId('desktop');
    const id = asNodeId('window');
    const desktop = desktopStrategy();
    const strategy = warp(desktop, [swell({ gain: 2, reach: 100 })]);
    const options = { resizable: true, clamp: false };
    const container = { w: 400, h: 400 };
    const pointer = { x: 50, y: 130 };
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
    );
    store.registerNode(
      createNode({ id, parentId, placement: { x: 0, y: 100, size: { w: 100, h: 100 } } }),
    );
    store.showNode(id);
    const input = () => {
      const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
      return { items, container, options, pointer, state: desktop.initialState(items, options) };
    };
    const affordanceId = `desktop:resize:${edge}:window`;
    const corner = () =>
      strategy.layout(input()).affordances.find(({ id }) => id === affordanceId)!;
    const affordance = corner();
    const { x, y, w, h } = affordance.rect;
    const edgeGrabOffset = edge === 'e' ? { x: -10.5, y: 0 } : undefined;
    const pane = () => strategy.layout(input()).placements.get(id)!;
    const anchor = edgeGrabOffset
      ? desktopResizeAnchor(edge, affordance.rect, pane())
      : { x: x + w / 2, y: y + h / 2 };
    const point = { x: anchor.x + dx + (edgeGrabOffset?.x ?? 0), y: anchor.y };
    dispatchStrategyAffordance(strategy, {
      ...input(),
      store,
      parentId,
      affordance,
      event: {
        kind: 'drag',
        affordanceId,
        payload: { point, dx, dy: 0, ...(edgeGrabOffset ? { edgeGrabOffset } : {}) },
        layoutPointer: pointer,
      },
    });
    const after = corner().rect;
    const afterX = edgeGrabOffset
      ? desktopResizeAnchor(edge, after, pane()).x
      : after.x + after.w / 2;
    expect(Math.abs(afterX + (edgeGrabOffset?.x ?? 0) - point.x)).toBeLessThan(1);
    if (edge !== 'e') expect(Math.abs(after.y + after.h / 2 - point.y)).toBeLessThan(1);
  });

  it.each([
    {
      edge: 'ne',
      lock: true,
      passes: [swell({ axis: 'y', gain: 2 })],
      dx: 10,
      dy: -30,
      free: 'x',
      hints: {},
    },
    { edge: 'sw', lock: true, passes: [swell({ gain: 2 })], dx: -30, dy: 10, free: 'y', hints: {} },
    {
      edge: 'se',
      lock: false,
      passes: [swell({ gain: 1, lift: 40, reach: 100 })],
      dx: -80,
      dy: 10,
      free: 'y',
      hints: { minSize: { w: 80, h: 1 } },
    },
    {
      edge: 'se',
      lock: false,
      passes: [tilt({ tilt: 1 })],
      dx: 0,
      dy: 50,
      free: 'x',
      hints: { maxSize: { w: 400, h: 120 } },
    },
    {
      edge: 'se',
      lock: false,
      passes: [swell({ gain: 2 }), tilt({ tilt: 1 })],
      dx: 10,
      dy: 80,
      free: 'x',
      hints: { maxSize: { w: 400, h: 120 } },
    },
    {
      edge: 'se',
      lock: false,
      passes: [tilt({ tilt: 1 }), swell({ gain: 2 })],
      dx: 10,
      dy: 80,
      free: 'x',
      hints: { maxSize: { w: 400, h: 120 } },
    },
  ] as const)(
    'keeps the free $free edge at the pointer after limiting a $edge corner ($passes.0.name)',
    ({ edge, lock, passes, dx, dy, free, hints }) => {
      const store = new Store();
      const parentId = asNodeId('desktop');
      const id = asNodeId('window');
      const desktop = desktopStrategy();
      const strategy = warp(desktop, passes);
      const options = { resizable: true, clamp: true };
      const container = { w: 400, h: 400 };
      const pointer = { x: 50, y: 200 };
      store.registerNode(
        createNode({ id: parentId, container: { strategyId: 'desktop', config: options } }),
      );
      store.registerNode(
        createNode({
          id,
          parentId,
          hints,
          lock: { move: lock },
          placement: { x: 0, y: 100, size: { w: 100, h: 100 } },
        }),
      );
      store.showNode(id);
      const input = () => {
        const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
        return { items, container, options, pointer, state: desktop.initialState(items, options) };
      };
      const before = strategy.layout(input());
      const affordance = before.affordances.find(
        ({ id }) => id === `desktop:resize:${edge}:window`,
      )!;
      const anchor = desktopResizeAnchor(edge, affordance.rect, before.placements.get(id));
      const point = { x: anchor.x + dx, y: anchor.y + dy };
      dispatchStrategyAffordance(strategy, {
        ...input(),
        store,
        parentId,
        affordance,
        event: {
          kind: 'drag',
          affordanceId: affordance.id,
          layoutPointer: pointer,
          payload: { point, dx, dy, edgeGrabOffset: { x: 0, y: 0 } },
        },
      });
      const after = strategy.layout(input());
      const handle = after.affordances.find(({ id }) => id === affordance.id)!;
      expect(desktopResizeAnchor(edge, handle.rect, after.placements.get(id))[free]).toBeCloseTo(
        point[free],
      );
      const stored = nodeToLayoutItem(store.truth.getNode(id)!).placement?.size;
      if ('minSize' in hints && hints.minSize) expect(stored?.w).toBe(hints.minSize.w);
      if ('maxSize' in hints && hints.maxSize) expect(stored?.h).toBe(hints.maxSize.h);
    },
  );

  it('settles a mirrored corner against the displayed resize limits', () => {
    const desktop = desktopStrategy();
    const container = { w: 400, h: 400 };
    const options = { resizable: true };
    const items = [
      {
        id: 'window',
        placement: { x: 0, y: 100, size: { w: 100, h: 100 } },
        hints: { maxSize: { w: 400, h: 120 } },
      },
    ];
    const input = { items, options, container, state: desktop.initialState(items, options) };
    const flat = desktop.layout(input);
    const id = 'desktop:resize:se:window';
    const frame = outward({ inner: container, flipX: true });
    const original = carryAffordance(flat.affordances.find((a) => a.id === id)!, frame);
    const mirrored = carryRect(flat.placements.get('window')!, frame);
    const pass = tilt({ tilt: 1 });
    const show = (pane: Rect) =>
      pass.apply({ ...resultOf({ window: pane }), affordances: [original] }, input);
    const shown = show(mirrored);
    const pane = shown.placements.get('window')!;
    const handle = shown.affordances[0]!;
    expect(handle.hitEdge).toBe('sw');
    const anchor = desktopResizeAnchor('sw', handle.rect, pane);
    const point = { x: anchor.x, y: anchor.y + 50 };
    const { payload } = invertEvent(
      [pass],
      {
        kind: 'drag',
        affordanceId: id,
        payload: { point, dx: 0, dy: 50, edgeGrabOffset: { x: 0, y: 0 } },
      },
      input,
      { original, frames: [original.rect, handle.rect], panes: [mirrored, pane] },
      handle,
    );
    const dx = payload.dx!;
    const dy = payload.dy!;
    expect(dy).toBeCloseTo(20);
    const settled = show({
      ...mirrored,
      x: mirrored.x + dx,
      w: mirrored.w - dx,
      h: mirrored.h + dy,
    });
    expect(settled.placements.get('window')!.x).toBeCloseTo(point.x);
  });

  it.each(['corner resize', 'title drag'] as const)(
    'keeps a warped desktop %s at the pointer',
    (gesture) => {
      const store = new Store();
      const parentId = asNodeId('desktop');
      const id = asNodeId('window');
      const container = { w: 400, h: 400 };
      const options = { drag: true, resizable: true };
      const desktop = desktopStrategy();
      const resize = gesture === 'corner resize';
      const strategy = warp(desktop, [resize ? tilt({ tilt: 1 }) : swell({ gain: 2, reach: 100 })]);
      store.registerNode(
        createNode({
          id: parentId,
          container: { strategyId: 'desktop', config: options },
        }),
      );
      store.registerNode(
        createNode({
          id,
          parentId,
          placement: { x: 0, y: 100, size: { w: 100, h: 100 } },
        }),
      );
      store.showNode(id);
      const frame = (pointer?: LayoutPoint) => {
        const items = [nodeToLayoutItem(store.truth.getNode(id)!)];
        return {
          items,
          container,
          options,
          state: desktop.initialState(items, options),
          ...(pointer ? { pointer } : {}),
        };
      };
      const before = strategy.layout(frame(resize ? undefined : { x: 50, y: 110 }));
      const original = before.placements.get(id)!;
      const affordanceId = resize ? 'desktop:resize:se:window' : 'desktop:drag:window';
      const grab = before.affordances.find(({ id }) => id === affordanceId)!.rect;
      const dx = resize ? 0 : 50;
      const dy = resize ? 30 : 0;
      const anchor = resize
        ? desktopResizeAnchor('se', grab, original)
        : { x: grab.x + grab.w / 2, y: grab.y + grab.h / 2 };
      const point = { x: anchor.x + dx, y: anchor.y + dy };
      const input = frame(resize ? undefined : point);
      const affordance = strategy.layout(input).affordances.find(({ id }) => id === affordanceId)!;
      dispatchStrategyAffordance(strategy, {
        ...input,
        store,
        parentId,
        affordance,
        event: {
          kind: 'drag',
          affordanceId,
          payload: { point, dx, dy, ...(resize ? { edgeGrabOffset: { x: 0, y: 0 } } : {}) },
          ...(resize ? {} : { layoutPointer: point }),
        },
      });
      const moved = strategy.layout(frame(resize ? undefined : point)).placements.get(id)!;
      if (resize) {
        expect(Math.abs(moved.y + moved.h - original.y - original.h - dy)).toBeLessThan(1);
        const corner = strategy
          .layout(frame())
          .affordances.find(({ id }) => id === affordanceId)!.rect;
        expect(desktopResizeAnchor('se', corner, moved).x).toBeCloseTo(point.x);
        expect(desktopResizeAnchor('se', corner, moved).y).toBeCloseTo(point.y);
      } else {
        expect(moved.x + moved.w / 2).toBeCloseTo(point.x);
      }
    },
  );

  it.each([
    'column gap',
    'shared columns',
    'centered rows',
    'end aligned rows',
    'tilted row gap',
    'paged rows',
  ] as const)('keeps a warped grid divider under its cursor for %s', (variant) => {
    const shared = variant === 'shared columns';
    const column = variant === 'column gap' || shared;
    const tilted = variant === 'tilted row gap';
    const paged = variant === 'paged rows';
    const axis = column ? 'x' : 'y';
    const track = column ? 'cols' : 'rows';
    const page = pageStrategy(gridStrategy);
    const base = (paged ? page : gridStrategy) as LayoutStrategy<unknown, string>;
    const passes = column
      ? [tilt({ tilt: 1 }), swell({ gain: 2, reach: 100 })]
      : tilted
        ? [tilt({ tilt: 2 }), swell({ lift: 30, reach: 10 })]
        : [swell({ gain: 2 })];
    const strategy = warp(base, passes);
    const items = (column || tilted ? ['a', 'b'] : ['a', 'b', 'c', 'd']).map(item);
    const container = { w: 400, h: column ? 100 : 400 };
    const pointer = { x: tilted ? 500 : column ? 100 : 50, y: 30 };
    const grid = {
      cols: variant === 'tilted row gap' ? 1 : 2,
      resizable: true,
      gap: variant === 'column gap' || tilted ? 80 : 0,
      align: variant === 'end aligned rows' ? 'end' : column || tilted ? 'start' : 'center',
      tracks: {
        cols: shared ? [{ share: 0.5 }, { share: 0.5 }] : tilted ? [100] : [100, 100],
        rows: column ? [100] : [100, 100],
      },
    };
    const options = paged ? { bar: 0, inner: grid } : grid;
    const state = base.initialState?.(items, options);
    const input = { items, container, options, state, pointer };
    const id = column ? 'track-x-0:row-0' : 'track-y-0:col-0';
    const affordance = strategy.layout(input).affordances.find((handle) => handle.id === id)!;
    const store = new Store();
    const parentId = asNodeId('grid');
    store.registerNode(
      createNode({ id: parentId, container: { strategyId: base.name, config: options } }),
    );
    const extent = axis === 'x' ? 'w' : 'h';
    const center = (rect: Rect) => rect[axis] + rect[extent] / 2;
    const changedTrack = shared ? [{ share: 0.4 }, { share: 0.6 }] : [140, 100];
    const changedGrid = { ...grid, tracks: { ...grid.tracks, [track]: changedTrack } };
    const changedOptions = paged ? { bar: 0, inner: changedGrid } : changedGrid;
    const target = strategy
      .layout({ ...input, options: changedOptions })
      .affordances.find((handle) => handle.id === id)!;
    const point = {
      x: affordance.rect.x + affordance.rect.w / 2,
      y: affordance.rect.y + affordance.rect.h / 2,
      [axis]: center(target.rect),
    };
    dispatchStrategyAffordance(strategy, {
      ...input,
      store,
      parentId,
      affordance,
      event: {
        kind: 'drag',
        affordanceId: id,
        layoutPointer: pointer,
        payload: {
          point,
          [axis === 'x' ? 'dx' : 'dy']: center(target.rect) - center(affordance.rect),
        },
      },
    });
    const actualOptions = store.truth.getNode(parentId)!.container!.config as Record<
      string,
      unknown
    >;
    const actual = strategy
      .layout({ ...input, options: actualOptions })
      .affordances.find((handle) => handle.id === id)!;
    expect(Math.abs(center(actual.rect) - center(target.rect))).toBeLessThan(1);
  });

  it.each([false, true])(
    'keeps a swelled grid track divider under its cursor (tilt=%s)',
    (tilted) => {
      const parentId = asNodeId('grid');
      const store = new Store();
      const options = { resizable: true, tracks: { cols: [100, 100] }, cell: { w: 100, h: 100 } };
      store.registerNode(
        createNode({
          id: parentId,
          kind: 'zone',
          container: { strategyId: 'grid', config: options },
        }),
      );
      const strategy = warp(
        gridStrategy,
        tilted
          ? [tilt({ tilt: 1 }), swell({ gain: 2, reach: 100 })]
          : [swell({ gain: 2, reach: 100 })],
      );
      const pointer = { x: 150, y: 25 };
      const input = {
        items: [item('a'), item('b')],
        container: { w: 400, h: 100 },
        state: undefined,
        options,
        pointer,
      };
      const affordance = strategy
        .layout(input)
        .affordances.find(({ id }) => id.startsWith('track-x-0'))!;
      dispatchStrategyAffordance(strategy, {
        ...input,
        store,
        parentId,
        affordance,
        event: {
          affordanceId: affordance.id,
          kind: 'drag',
          payload: { point: pointer, dx: 50, grabOffset: { x: 0, y: 0 } },
          layoutPointer: pointer,
        },
      });
      const nextOptions = store.truth.getNode(parentId)?.container?.config;
      expect(nextOptions).toMatchObject({ tracks: { cols: [150, 100] } });
      const next = strategy.layout({ ...input, options: nextOptions as Record<string, unknown> });
      const seam = next.affordances.find(({ id }) => id.startsWith('track-x-0'))!.rect;
      expect(seam.x + seam.w / 2).toBeCloseTo(pointer.x);
    },
  );

  it('inverts an empty swelled grid band at one flat pixel per drawn pixel', () => {
    const lens = swell({ gain: 2, reach: 100 });
    const options = { resizable: true, tracks: { cols: [100, 100, 100], rows: [50, 50] } };
    const items = [
      { id: 'upper', placement: { cell: { col: 0, row: 0 } } },
      { id: 'lower', placement: { cell: { col: 0, row: 1 } } },
      { id: 'right', placement: { cell: { col: 2, row: 0 } } },
    ];
    const input = args({ items, options, pointer: { x: 125, y: 50 } });
    const flat = splitGridSeams(
      gridStrategy.layout({ items, options, container: input.container, state: undefined }),
      'y',
    );
    const drawn = lens.apply(flat, input);
    const empty = flat.affordances.find((a) => a.id.startsWith('track-y-0') && a.rect.x === 100)!;
    const shown = drawn.affordances.find((a) => a.id === empty.id)!;
    const point = { x: shown.rect.x + shown.rect.w / 2, y: shown.rect.y + shown.rect.h / 2 + 10 };
    const inverted = lens.invertAffordance!(point, empty.rect, shown.rect, input, shown);
    expect(inverted.y).toBeCloseTo(empty.rect.y + empty.rect.h / 2 + 10);
  });

  it('stacks frozen columns using each tilted row’s own widths', () => {
    const items: LayoutItem[] = Array.from({ length: 6 }, (_, slot) => ({
      id: String(slot),
      placement: {
        cell: { col: slot % 3, row: Math.floor(slot / 3) },
        ...(slot % 3 < 2 ? { sticky: 'x' } : {}),
      },
    }));
    const result = warp(gridStrategy, [tilt({ tilt: 1 })]).layout({
      items,
      container: { w: 250, h: 400 },
      state: undefined,
      options: { cols: 3, cell: { w: 100, h: 100 }, gap: 0 },
    });
    const far = result.placements.get('0')!;
    const near = result.placements.get('3')!;
    expect(near.w).toBeGreaterThan(far.w);
    expect(result.sticky?.get('1')?.x).toBeCloseTo((result.sticky?.get('0')?.x ?? 0) + far.w);
    expect(result.sticky?.get('4')?.x).toBeCloseTo((result.sticky?.get('3')?.x ?? 0) + near.w);
  });

  it('stacks a frozen cell past the widest frozen neighbor in any row it spans', () => {
    const result = warp(gridStrategy, [tilt({ tilt: 1 })]).layout({
      items: [
        { id: 'far', placement: { cell: { col: 0, row: 0 }, sticky: 'x' } },
        { id: 'near', placement: { cell: { col: 0, row: 1 }, sticky: 'x' } },
        { id: 'tall', placement: { cell: { col: 1, row: 0 }, span: { rows: 2 }, sticky: 'x' } },
      ],
      container: { w: 250, h: 400 },
      state: undefined,
      options: { cols: 3, cell: { w: 100, h: 100 }, gap: 0 },
    });
    const near = result.placements.get('near')!;
    expect(near.w).toBeGreaterThan(result.placements.get('far')!.w);
    expect(result.sticky?.get('tall')?.x).toBeCloseTo(
      (result.sticky?.get('near')?.x ?? 0) + near.w,
    );
  });

  it.each(['x', 'y'] as const)(
    'stacks staggered frozen %s tracks by the drawn size of the track before',
    (axis) => {
      const strategy = warp(gridStrategy, [tilt({ tilt: 1 })]);
      const result = strategy.layout({
        items: [
          { id: 'first', placement: { cell: { col: 0, row: 0 }, sticky: axis } },
          { id: 'second', placement: { cell: { col: 1, row: 1 }, sticky: axis } },
        ],
        container: { w: 400, h: 400 },
        state: undefined,
        options: { resizable: true, tracks: { cols: [100, 100], rows: [100, 100] }, gap: 0 },
      });
      const extent = axis === 'x' ? 'w' : 'h';
      const first = result.placements.get('first')!;
      const second = result.placements.get('second')!;
      expect(first[extent]).toBeLessThan(90);
      const held = result.sticky?.get('second')?.[axis];
      expect(held).toBeCloseTo((result.sticky?.get('first')?.[axis] ?? 0) + first[extent]);
      const seam = result.affordances.find(({ id }) =>
        axis === 'x' ? id === 'track-x-1:row-1' : id === 'track-y-1',
      )!;
      expect(seam.sticky![axis]! + seam.rect[extent] / 2).toBeCloseTo(held! + second[extent]);
    },
  );

  it('projects the warped row bands of a grid divider through an outer tilt', () => {
    const swelled = warp(gridStrategy, [swell({ axis: 'y', gain: 2, reach: 100 })]);
    const result = warp(swelled, [tilt({ tilt: 1 })]).layout({
      items: ['a', 'b', 'c', 'd'].map(item),
      container: { w: 400, h: 400 },
      state: undefined,
      options: { resizable: true, tracks: { cols: [100, 100], rows: [100, 100] } },
      pointer: { x: 100, y: 100 },
    });
    for (const [row, id] of ['a', 'c'].entries()) {
      const pane = result.placements.get(id)!;
      const seam = result.affordances.find((a) => a.id === `track-x-0:row-${row}`)!.rect;
      expect(seam.y).toBeCloseTo(pane.y);
      expect(seam.h).toBeCloseTo(pane.h);
    }
  });

  it('keeps a lifted grid divider aligned with its bordering cells', () => {
    const result = warp(gridStrategy, [swell({ reach: 100, lift: 40 })]).layout({
      items: [item('a'), item('b')],
      container: { w: 400, h: 100 },
      state: undefined,
      options: { resizable: true, tracks: { cols: [100, 100], rows: [100] } },
      pointer: { x: 100, y: 50 },
    });
    const seam = result.affordances.find((a) => a.id === 'track-x-0')!.rect;
    expect(result.placements.get('a')).toMatchObject({ y: -20, h: 100 });
    expect(result.placements.get('b')).toMatchObject({ y: -20, h: 100 });
    expect(seam).toMatchObject({ x: 98, w: 4, y: -20, h: 100 });
  });
});
