import type {
  Affordance,
  LayoutEvent,
  LayoutResult,
  Overflow,
  PlacedRect,
  Rect,
  Size,
  StickyInset,
  VisibleRect,
} from '../layout-types.js';
import type { LayoutPoint } from '../space.js';
import { mapChannelRects } from './channel-rects.js';
import {
  DESKTOP_RESIZE_PLAN,
  type DesktopResizeAffordance,
  type ResizeAxis,
} from './desktop/resize.js';
import { desktopResizeEdge } from './desktop/resize-edge.js';
import { DESKTOP_SHADES, type DesktopShades } from './desktop/shades.js';
import { GRID_SEAM_BANDS, GRID_SEAM_NEIGHBORS, type GridSeam } from './grid/seams.js';
import { copyStickyTracks } from './sticky-track.js';
import { REVEAL_ANCHOR, type RevealAffordance } from './strip/handles.js';

/**
 * How each field a strategy returns, or is handed, relates to the frame it is
 * measured in. `free` means a wrapper can pass it through untouched.
 *
 * The tables below are complete by type: a field added to `Affordance`,
 * `LayoutResult`, or `LayoutEvent` does not compile until it has a kind here,
 * and a kind does not compile until every wrapper's handlers carry it.
 */
type Table<T, Kind extends string> = Record<keyof T, Kind | 'free'>;
type KindOf<T> = Exclude<Extract<T[keyof T], string>, 'free'>;

export const AFFORDANCE_FIELDS = {
  id: 'free',
  kind: 'free',
  rect: 'rect',
  sharedPaint: 'free',
  paintDepth: 'free',
  seamSlice: 'slice',
  hitEdge: 'edge',
  keyboardGroup: 'free',
  cursor: 'cursor',
  label: 'free',
  action: 'free',
  name: 'free',
  current: 'free',
  meta: 'free',
  childId: 'free',
  affects: 'free',
  resizeParticipants: 'free',
  bounds: 'bounds',
  travel: 'free',
  sticky: 'inset',
  bury: 'ends',
  buryTravel: 'reach',
  reveal: 'direction',
  [REVEAL_ANCHOR]: 'free',
  [DESKTOP_RESIZE_PLAN]: 'resizePlan',
  [GRID_SEAM_BANDS]: 'bands',
  [GRID_SEAM_NEIGHBORS]: 'free',
} as const satisfies Table<
  GridSeam & RevealAffordance & DesktopResizeAffordance,
  | 'rect'
  | 'slice'
  | 'edge'
  | 'cursor'
  | 'bounds'
  | 'inset'
  | 'ends'
  | 'reach'
  | 'direction'
  | 'bands'
  | 'resizePlan'
>;

const FLAT_PLACEMENT = Symbol('flatPlacement');
interface ResultWithFlatPlacement extends LayoutResult<string> {
  [FLAT_PLACEMENT]?: (id: string, shown: PlacedRect) => PlacedRect | undefined;
}

/** The placement before deformation, provided the shown rect still belongs to that frame. */
export function unwarpedPlacement<TId extends string>(
  result: LayoutResult<TId>,
  id: TId,
): PlacedRect | undefined {
  const shown = result.placements.get(id);
  return shown && ((result as ResultWithFlatPlacement)[FLAT_PLACEMENT]?.(id, shown) ?? shown);
}

export function recordFlatPlacements(
  result: LayoutResult<string>,
  base: LayoutResult<string>,
): LayoutResult<string> {
  const { placements } = result;
  const recorded: ResultWithFlatPlacement = {
    ...result,
    [FLAT_PLACEMENT]: (id, shown) =>
      placements.get(id) === shown ? unwarpedPlacement(base, id) : undefined,
  };
  return recorded;
}

export const RESULT_FIELDS = {
  placements: 'rects',
  affordances: 'affordances',
  unplaced: 'free',
  withheld: 'free',
  pageMembers: 'free',
  gridFlow: 'free',
  unplacedMeasureWidths: 'free',
  overflow: 'overflow',
  channels: 'channels',
  channelRects: 'free',
  sticky: 'insets',
  isPreview: 'free',
  [FLAT_PLACEMENT]: 'free',
  [DESKTOP_SHADES]: 'free',
} as const satisfies Table<
  ResultWithFlatPlacement & DesktopShades,
  'rects' | 'affordances' | 'overflow' | 'channels' | 'insets'
>;

const PAYLOAD_FIELDS = {
  dx: 'travel-x',
  dy: 'travel-y',
  point: 'point',
  press: 'press',
  rawPoint: 'point',
  grabOffset: 'offset',
  edgeGrabOffset: 'offset',
  grabRatio: 'ratio',
  handleGrabRatioY: 'ratio-y',
} as const satisfies Table<
  LayoutEvent['payload'],
  'travel-x' | 'travel-y' | 'point' | 'press' | 'offset' | 'ratio' | 'ratio-y'
>;

const EVENT_FIELDS = {
  affordanceId: 'free',
  kind: 'free',
  payload: 'payload',
  layoutPointer: 'point',
  layoutViewport: 'area',
} as const satisfies Table<LayoutEvent, 'payload' | 'point' | 'area'>;

/** A handler per kind. It sees the field's value, present or not, and the object holding it. */
export type Handlers<TTable, TOwner, TContext> = Record<
  KindOf<TTable>,
  (value: never, owner: TOwner, context: TContext) => unknown
>;

const geometric = new WeakMap<object, [PropertyKey, string][]>();

/** Copy enumerable fields without evaluating an affordance's deferred bounds. */
export function copyWithLazyBounds<T extends object>(
  owner: T,
  transform?: (value: unknown) => unknown,
  omit?: PropertyKey,
): T {
  const lazy = Object.getOwnPropertyDescriptor(owner, 'bounds')?.get;
  if (!lazy && omit === undefined) return { ...owner };
  const source = owner as Record<PropertyKey, unknown>;
  const copy = {} as Record<PropertyKey, unknown>;
  for (const key of Reflect.ownKeys(owner)) {
    if (key === omit || (key === 'bounds' && lazy)) continue;
    if (Object.prototype.propertyIsEnumerable.call(owner, key)) {
      Object.defineProperty(copy, key, {
        value: source[key],
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
  }
  if (lazy) {
    Object.defineProperty(copy, 'bounds', {
      enumerable: true,
      configurable: true,
      get() {
        const bounds = source.bounds;
        const value = transform ? transform(bounds) : bounds;
        Object.defineProperty(copy, 'bounds', {
          value,
          enumerable: true,
          configurable: true,
          writable: true,
        });
        return value;
      },
    });
  }
  return copy as T;
}

/** `owner` with every geometric field run through its kind's handler. */
export function carryFields<TOwner extends object, TTable extends object, TContext>(
  owner: TOwner,
  table: TTable,
  handlers: Handlers<TTable, TOwner, TContext>,
  context: TContext,
): TOwner {
  let fields = geometric.get(table);
  if (!fields) {
    fields = Reflect.ownKeys(table).flatMap((key): [PropertyKey, string][] => {
      const kind = (table as Record<PropertyKey, string>)[key];
      return kind === undefined || kind === 'free' ? [] : [[key, kind]];
    });
    geometric.set(table, fields);
  }
  const byKind = handlers as unknown as Record<
    string,
    (v: unknown, o: TOwner, c: TContext) => unknown
  >;
  const bounds = byKind.bounds;
  const out = (
    bounds ? copyWithLazyBounds(owner, (value) => bounds(value, owner, context)) : { ...owner }
  ) as Record<PropertyKey, unknown>;
  const deferred = bounds && Object.getOwnPropertyDescriptor(out, 'bounds')?.get;
  for (const [key, kind] of fields) {
    if (key === 'bounds' && deferred) continue;
    const next = byKind[kind]?.((owner as Record<PropertyKey, unknown>)[key], owner, context);
    if (next === undefined) delete out[key];
    else out[key] = next;
  }
  return out as TOwner;
}

/** One axis of a {@link Frame}. `from` is the length of the frame being left. */
interface AxisFrame {
  flip: boolean;
  from: number;
  /** Added to a start once any flip is done. */
  shift: number;
  /** What the frame being entered adds at each end, or, going in, takes away. */
  lead: number;
  trail: number;
}

/** A wrapper's frame around its inner strategy's: each axis flipped or not, with a margin at
 *  each end. A mirror has no margins, and a pager's bar is a margin with no flip. */
export interface Frame {
  x: AxisFrame;
  y: AxisFrame;
}

/** What a wrapper puts around an inner area of `inner`. */
export interface FrameSpec {
  inner: Size;
  flipX?: boolean;
  flipY?: boolean;
  top?: number;
  bottom?: number;
}

/** Carries the inner strategy's geometry out to the wrapper's frame. */
export function outward({ inner, flipX, flipY, top = 0, bottom = 0 }: FrameSpec): Frame {
  return {
    x: { flip: flipX === true, from: inner.w, shift: 0, lead: 0, trail: 0 },
    y: { flip: flipY === true, from: inner.h, shift: top, lead: top, trail: bottom },
  };
}

/** Carries the wrapper's geometry in to the inner strategy's frame. */
export function inward(spec: FrameSpec): Frame {
  const { x, y } = outward(spec);
  const reverse = ({ flip, from, lead, trail }: AxisFrame): AxisFrame => ({
    flip,
    // A flipped start is measured from the far end, past the margin there.
    from: from + lead + trail,
    shift: flip ? -trail : -lead,
    lead: flip ? -trail : -lead,
    trail: flip ? -lead : -trail,
  });
  return { x: reverse(x), y: reverse(y) };
}

const still = ({ flip, lead, trail }: AxisFrame) => !flip && lead === 0 && trail === 0;
const isIdentity = (frame: Frame) => still(frame.x) && still(frame.y);

const along = ({ flip, from, shift }: AxisFrame, start: number, extent = 0) =>
  (flip ? from - start - extent : start) + shift;
const turn = ({ flip }: AxisFrame, distance: number) => (flip ? -distance : distance);

export function carryRect<T extends Rect>(rect: T, { x, y }: Frame): T {
  return { ...rect, x: along(x, rect.x, rect.w), y: along(y, rect.y, rect.h) };
}

export function carryPoint(p: LayoutPoint, { x, y }: Frame): LayoutPoint {
  return { x: along(x, p.x), y: along(y, p.y) };
}

function carryInset(inset: StickyInset, { x, y }: Frame): StickyInset {
  const out = { ...inset };
  const margin = ({ flip, lead, trail }: AxisFrame, trailing: boolean | undefined) =>
    (trailing === true) !== flip ? trail : lead;
  if (inset.x !== undefined) {
    out.x = inset.x + margin(x, inset.trailingX);
    if (x.flip) out.trailingX = !inset.trailingX;
  }
  if (inset.y !== undefined) {
    out.y = inset.y + margin(y, inset.trailingY);
    if (y.flip) out.trailingY = !inset.trailingY;
  }
  return copyStickyTracks(inset, out);
}

function carryOverflow(
  { w, h, left = 0, top = 0 }: Overflow,
  { x, y }: Frame,
): Overflow | undefined {
  // A margin gives content room to reach into before it passes the frame's edge.
  const ends = ({ flip, lead, trail }: AxisFrame, near: number, far: number) => ({
    near: Math.max(0, (flip ? far : near) - lead),
    far: Math.max(0, (flip ? near : far) - trail),
  });
  const across = ends(x, left, w);
  const down = ends(y, top, h);
  if (!across.near && !across.far && !down.near && !down.far) return undefined;
  return {
    w: across.far,
    h: down.far,
    ...(across.near > 0 ? { left: across.near } : {}),
    ...(down.near > 0 ? { top: down.near } : {}),
  };
}

/** Whether the frame reverses the axis an affordance moves along. */
const reverses = (a: Affordance, { x, y }: Frame) =>
  a.kind === 'resize-x' || a.kind === 'drag-x' ? x.flip : y.flip;
const reversesBounds = (a: Affordance, { x, y }: Frame) =>
  a.bounds !== undefined && (a.bounds.orientation === 'horizontal' ? x.flip : y.flip);

const MIRRORED_EDGE = { w: 'e', e: 'w', n: 's', s: 'n' } as const;

const affordanceHandlers = {
  rect: (rect: Rect, _a, frame) => carryRect(rect, frame),
  bands: (bands: GridSeam[typeof GRID_SEAM_BANDS], _a, frame) =>
    bands?.map((band) => ({
      ...carryRect(band, frame),
      ...(band.sticky ? { sticky: carryInset(band.sticky, frame) } : {}),
    })),
  inset: (inset: StickyInset | undefined, _a, frame) => inset && carryInset(inset, frame),
  slice: (slice: Affordance['seamSlice'], a, frame) =>
    slice && reverses(a, frame)
      ? { index: slice.count - 1 - slice.index, count: slice.count }
      : slice,
  resizePlan(plan: DesktopResizeAffordance[typeof DESKTOP_RESIZE_PLAN], _a, frame) {
    if (!plan) return undefined;
    const carry = (range: ResizeAxis | undefined, axis: AxisFrame): ResizeAxis | undefined => {
      if (!range) return undefined;
      return {
        side: axis.flip ? MIRRORED_EDGE[range.side] : range.side,
        now: along(axis, range.now),
        min: along(axis, axis.flip ? range.max : range.min),
        max: along(axis, axis.flip ? range.min : range.max),
      };
    };
    return { x: carry(plan.x, frame.x), y: carry(plan.y, frame.y) };
  },
  edge(hitEdge: string | undefined, a, { x, y }) {
    // An edge the id encodes is stated only where the frame shows another.
    const encoded = desktopResizeEdge(a.id);
    const shown = (hitEdge ?? encoded)?.replace(/[wesn]/g, (side) => {
      const flips = side === 'w' || side === 'e' ? x.flip : y.flip;
      return flips ? MIRRORED_EDGE[side as keyof typeof MIRRORED_EDGE] : side;
    });
    return shown === encoded ? undefined : shown;
  },
  cursor(cursor: string | undefined, _a, { x, y }) {
    if (!cursor || (!x.flip && !y.flip)) return cursor;
    if (cursor === 'nwse-resize' || cursor === 'nesw-resize') {
      if (x.flip === y.flip) return cursor;
      return cursor === 'nwse-resize' ? 'nesw-resize' : 'nwse-resize';
    }
    return cursor.replace(
      /^([ns]?)([ew]?)(?=-resize$)/,
      (_match, vertical, horizontal) =>
        (y.flip ? (vertical === 'n' ? 's' : vertical === 's' ? 'n' : '') : vertical) +
        (x.flip ? (horizontal === 'e' ? 'w' : horizontal === 'w' ? 'e' : '') : horizontal),
    );
  },
  // Reflected within its range, so a seam's value grows the way it moves on
  // screen, and Home and End reach the ends they name.
  bounds: (b: Affordance['bounds'], a, frame) =>
    b && reversesBounds(a, frame)
      ? { ...b, valueNow: b.valueMin + b.valueMax - b.valueNow, atMin: b.atMax, atMax: b.atMin }
      : b,
  ends(bury: Affordance['bury'], a, frame) {
    if (!bury || !reversesBounds(a, frame)) return bury;
    const { atMin, atMax, ...rest } = bury;
    return {
      ...rest,
      ...(atMax !== undefined ? { atMin: atMax } : {}),
      ...(atMin !== undefined ? { atMax: atMin } : {}),
    };
  },
  reach: (travel: Affordance['buryTravel'], a, frame) =>
    travel && reverses(a, frame) ? { min: travel.max, max: travel.min } : travel,
  direction: (reveal: Affordance['reveal'], a, frame) =>
    reveal && reverses(a, frame)
      ? { ...reveal, direction: reveal.direction === 1 ? -1 : 1 }
      : reveal,
} satisfies Handlers<typeof AFFORDANCE_FIELDS, GridSeam, Frame>;

export function carryAffordance(a: Affordance, frame: Frame): Affordance {
  return isIdentity(frame) ? a : carryFields(a, AFFORDANCE_FIELDS, affordanceHandlers, frame);
}

const mapValues = <V, W>(map: ReadonlyMap<string, V> | undefined, fn: (value: V) => W) =>
  map && new Map(Array.from(map, ([id, value]) => [id, fn(value)]));

const resultHandlers = {
  rects: (rects: Map<string, PlacedRect>, _r, frame) =>
    mapValues(rects, (rect) => carryRect(rect, frame)),
  affordances: (affordances: Affordance[], _r, frame) =>
    affordances.map((a) => carryAffordance(a, frame)),
  insets: (insets: LayoutResult['sticky'], _r, frame) =>
    mapValues(insets, (inset) => carryInset(inset, frame)),
  overflow: (overflow: Overflow | undefined, _r, frame) =>
    overflow && carryOverflow(overflow, frame),
  channels: (_channels: LayoutResult['channels'], result, frame) =>
    mapChannelRects(result, (rect) => carryRect(rect, frame)),
} satisfies Handlers<typeof RESULT_FIELDS, LayoutResult<string>, Frame>;

/** The inner strategy's result in the wrapper's frame. */
export function carryResult(result: LayoutResult<string>, frame: Frame): LayoutResult<string> {
  if (isIdentity(frame)) return result;
  const carried = carryFields(result, RESULT_FIELDS, resultHandlers, frame);
  const flat = (result as ResultWithFlatPlacement)[FLAT_PLACEMENT];
  if (!flat) return carried;
  const { placements } = carried;
  const recorded: ResultWithFlatPlacement = {
    ...carried,
    [FLAT_PLACEMENT](id, shown) {
      if (placements.get(id) !== shown) return undefined;
      const original = result.placements.get(id);
      const rect = original && flat(id, original);
      return rect && carryRect(rect, frame);
    },
  };
  return recorded;
}

const payloadHandlers = {
  'travel-x': (dx: number | undefined, _p, { x }) => (dx !== undefined ? turn(x, dx) : undefined),
  'travel-y': (dy: number | undefined, _p, { y }) => (dy !== undefined ? turn(y, dy) : undefined),
  point: (point: LayoutPoint | undefined, _p, frame) => point && carryPoint(point, frame),
  press(press: LayoutEvent['payload']['press'], _p, frame) {
    if (!press) return undefined;
    const snap = press.snap;
    const bounds = snap?.bounds;
    const flips = bounds && (bounds.orientation === 'horizontal' ? frame.x.flip : frame.y.flip);
    return {
      ...press,
      point: carryPoint(press.point, frame),
      ...(snap && bounds && flips
        ? { snap: { ...snap, value: bounds.valueMin + bounds.valueMax - snap.value } }
        : {}),
    };
  },
  offset: (offset: LayoutPoint | undefined, _p, { x, y }) =>
    offset && { x: turn(x, offset.x), y: turn(y, offset.y) },
  ratio: (ratio: LayoutPoint | undefined, _p, { x, y }) =>
    ratio && { x: x.flip ? 1 - ratio.x : ratio.x, y: y.flip ? 1 - ratio.y : ratio.y },
  'ratio-y': (ratio: number | undefined, _p, { y }) =>
    ratio === undefined || !y.flip ? ratio : 1 - ratio,
} satisfies Handlers<typeof PAYLOAD_FIELDS, LayoutEvent['payload'], Frame>;

const eventHandlers = {
  payload: (payload: LayoutEvent['payload'], _e, frame) =>
    carryFields(payload, PAYLOAD_FIELDS, payloadHandlers, frame),
  point: (point: LayoutPoint | undefined, _e, frame) => point && carryPoint(point, frame),
  area: (view: LayoutEvent['layoutViewport'], _e, frame) => view && carryViewport(view, frame),
} satisfies Handlers<typeof EVENT_FIELDS, LayoutEvent, Frame>;

/** The margins stay in view over the inner area, so they cover part of it. */
export function carryViewport(view: VisibleRect, frame: Frame): VisibleRect {
  if (isIdentity(frame)) return view;
  const { x, y } = frame;
  return {
    ...view,
    x: along(x, view.x, view.w) - x.lead,
    y: along(y, view.y, view.h) - y.lead,
    w: Math.max(0, view.w + x.lead + x.trail),
    h: Math.max(0, view.h + y.lead + y.trail),
  };
}

/** A gesture in the wrapper's frame, in the inner strategy's. */
export function carryEvent(e: LayoutEvent, frame: Frame): LayoutEvent {
  return isIdentity(frame) ? e : carryFields(e, EVENT_FIELDS, eventHandlers, frame);
}
