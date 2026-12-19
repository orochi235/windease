/**
 * Deformation passes: a layout is computed flat, then bent.
 *
 * A pass is a pure function from a `LayoutResult` (plus the arguments the
 * strategy got) to another `LayoutResult`. `warp` composes a strategy with a
 * list of them and hands back a `LayoutStrategy`, so `strategyId` resolution,
 * config checking and the affordance paths keep working.
 *
 * The rule for where a pass writes: to the rect when it changes where a child
 * is or how big it is, to a channel when it only changes how the child looks.
 * A consumer that ignores every channel still gets a correct, operable layout.
 */

import { WindeaseError } from '../errors.js';
import type {
  Affordance,
  LayoutEvent,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  LayoutStrategyHooks,
  Overflow,
  PlacedRect,
  Rect,
  Size,
  StickyInset,
} from '../layout-types.js';
import type { LayoutPoint } from '../space.js';
import { trace } from '../trace.js';
import { mapChannelRects, readChannelRect } from './channel-rects.js';
import { type ConfigSpec, inheritSharedFlatFields } from './config-check.js';
import { DESKTOP_DRAG_PREFIX, DESKTOP_RESIZE_PREFIX } from './desktop/config.js';
import {
  FLOAT_DRAWN_SIZE,
  FLOAT_FILL_TARGET,
  FLOATING_DRAG_PREFIX,
  sizeOf as floatingSize,
  isFloating,
  type SizedFloatHook,
} from './floating.js';
import {
  forwardInner,
  type LayoutInput,
  mapLayoutViewport,
  unscopedAffordanceId,
} from './forward.js';
import { AFFORDANCE_FIELDS, carryFields, type Handlers, RESULT_FIELDS } from './frame-fields.js';
import type { GridConfig } from './grid/config.js';
import { gridGeometry } from './grid/geometry.js';
import {
  GRID_SEAM_BANDS,
  GRID_SEAM_NEIGHBORS,
  type GridSeam,
  type GridSeamBand,
} from './grid/seams.js';
import { gridStrategy } from './grid/strategy.js';
import { withInnerStrategy } from './inner-config.js';
import { itemSize } from './item-place.js';
import { withPlacement } from './placement-of.js';
import { stuckRect } from './sticky.js';
import { dispatchStrip } from './strip/drag/dispatch.js';

/**
 * What a pass sees: exactly the arguments the base strategy was called with.
 *
 * `pointer` is the transient hover position `layout()` takes, already carried
 * back into *this* pass's input space by `warp` — a pass reads it without
 * knowing how many passes run after it.
 */
export interface PassArgs {
  items: LayoutItem[];
  container: Size;
  state: unknown;
  options: Record<string, unknown>;
  pointer?: LayoutPoint | undefined;
}

/**
 * One deformation. `apply` maps a result into this pass's output space;
 * `invert` maps a point in that output space back to its input space, which is
 * what gestures run so a screen-space drag reaches the base strategy in table
 * space.
 *
 * `moves` says whether the pass changes any rect. A pass that moves nothing
 * (`bow`) inverts as the identity and may omit `invert`; one that claims a
 * deformation without supplying its inverse is refused by `warp`, at
 * composition time rather than at gesture time.
 */
export interface Pass {
  name: string;
  /** Config keys this pass reads, merged into the composed strategy's spec. */
  configSpec?: ConfigSpec;
  moves: boolean;
  /** A viewport-only transform leaves the scrollable content extent alone. */
  affectsOverflow?: false;
  /** Invert a point on a drawn rect using the rect's input and output frames. */
  invertAffordance?(
    point: LayoutPoint,
    original: Rect,
    shown: Rect,
    args?: PassArgs,
    affordance?: Affordance,
  ): LayoutPoint;
  apply(result: LayoutResult<string>, args: PassArgs): LayoutResult<string>;
  invert?(point: LayoutPoint, args: PassArgs): LayoutPoint;
}

// ---------------------------------------------------------------------------
// Option readers. House style: anything but a usable number reads as absent.
// ---------------------------------------------------------------------------

/** A finite number, else `fallback`. */
function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A finite number at or above zero, else `fallback`. */
function atLeastZero(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** A positive finite number, else `fallback`. */
function positiveOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** A finite number strictly inside 0..1, else `fallback`. */
function fractionOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 1
    ? value
    : fallback;
}

function clamp01(n: number): number {
  return Math.min(Math.max(n, 0), 1);
}

// ---------------------------------------------------------------------------
// Result plumbing.
// ---------------------------------------------------------------------------

/** `base` with `extra` merged in per id, key by key. Neither map is mutated,
 *  so two passes emitting channels for the same child both survive. */
export function mergeChannels(
  base: ReadonlyMap<string, Record<string, number>> | undefined,
  extra: ReadonlyMap<string, Record<string, number>>,
): Map<string, Record<string, number>> {
  const out = new Map<string, Record<string, number>>();
  for (const [id, values] of base ?? []) out.set(id, { ...values });
  for (const [id, values] of extra) out.set(id, { ...out.get(id), ...values });
  return out;
}

function frameScale(from: number, to: number): number {
  return from > 0 ? to / from : 1;
}

/** Carry a point by the same relative coordinates between two drawn frames. */
function pointInFrame(point: LayoutPoint, from: Rect, to: Rect): LayoutPoint {
  return {
    x: to.x + (point.x - from.x) * frameScale(from.w, to.w),
    y: to.y + (point.y - from.y) * frameScale(from.h, to.h),
  };
}

type RectMapping = (
  rect: PlacedRect,
  id: string,
) => {
  rect: PlacedRect;
  channels?: Record<string, number>;
};

function mapBuryTravel(affordance: Affordance, map: RectMapping): Affordance['buryTravel'] {
  const { bounds, rect, id } = affordance;
  if (!bounds || !affordance.bury) return undefined;
  const axis = bounds.orientation === 'horizontal' ? 'x' : 'y';
  const extent = axis === 'x' ? 'w' : 'h';
  const center = (mapped: Rect) => mapped[axis] + mapped[extent] / 2;
  const origin = center(map(rect, id).rect);
  const travel = (offset: number) =>
    Number.isFinite(offset)
      ? Math.abs(center(map({ ...rect, [axis]: rect[axis] + offset }, id).rect) - origin)
      : Math.abs(offset);
  return {
    min: travel(-(affordance.buryTravel?.min ?? bounds.valueNow - bounds.valueMin)),
    max: travel(affordance.buryTravel?.max ?? bounds.valueMax - bounds.valueNow),
  };
}

function invertInFrame(point: LayoutPoint, original: Rect, shown: Rect): LayoutPoint {
  return pointInFrame(point, shown, original);
}

interface WarpedSeam {
  rect: PlacedRect;
  inset: StickyInset | undefined;
  bands: GridSeamBand[] | undefined;
  reach: Affordance['buryTravel'];
}

/** A pass bends a frame without reversing an axis, so what only a reversal changes stays. */
const kept = <T>(value: T): T => value;

const warpedSeam = {
  rect: (rect: Rect, _a, to) => ({ ...to.rect, z: to.inset ? rect.z : to.rect.z }),
  inset: (_inset, _a, to) => to.inset,
  bands: (_bands, _a, to) => to.bands,
  reach: (_reach, _a, to) => to.reach,
  slice: kept,
  edge: kept,
  cursor: kept,
  bounds: kept,
  ends: kept,
  direction: kept,
} satisfies Handlers<typeof AFFORDANCE_FIELDS, GridSeam, WarpedSeam>;

const warpSeam = (seam: GridSeam, to: WarpedSeam): GridSeam =>
  carryFields(seam, AFFORDANCE_FIELDS, warpedSeam, to);

const warpedResult = {
  rects: (_rects, _r, to) => to.placements,
  affordances: (_affordances, _r, to) => to.affordances,
  insets: (_insets, _r, to) => to.insets,
  channels: (_channels, _r, to) => to.channels,
  // Reach past the container is measured once, after the last pass.
  overflow: kept,
} satisfies Handlers<
  typeof RESULT_FIELDS,
  LayoutResult<string>,
  {
    placements: LayoutResult<string>['placements'];
    affordances: Affordance[];
    insets: LayoutResult<string>['sticky'];
    channels: LayoutResult<string>['channels'];
  }
>;

/**
 * `result` with every placement and affordance rect run through `map`, and
 * `channels` merged with whatever `map` emitted for that id. Affordance rects
 * go through the same map as placements, so a strip's seams stay under the
 * seams as drawn.
 */
function mapResult(
  result: LayoutResult<string>,
  map: RectMapping,
  attachChannelsToPanes = false,
): LayoutResult<string> {
  const placements = new Map<string, PlacedRect>();
  const emitted = new Map<string, Record<string, number>>();
  for (const [id, rect] of result.placements) {
    const next = map(rect, id);
    placements.set(id, result.sticky?.has(id) ? { ...next.rect, z: rect.z } : next.rect);
    if (next.channels) emitted.set(id, next.channels);
  }
  const sticky = result.sticky && mappedSticky(result.sticky, result.placements, placements);
  const paneMap = (rect: PlacedRect, original: Rect, shown: Rect): PlacedRect => ({
    ...rect,
    ...pointInFrame(rect, original, shown),
    w: rect.w * frameScale(original.w, shown.w),
    h: rect.h * frameScale(original.h, shown.h),
    z: shown.z + (rect.z - original.z),
  });
  const affordances: Affordance<unknown>[] = result.affordances.map((affordance: GridSeam) => {
    const { childId: child, rect: at, id } = affordance;
    const oldPane = child === undefined ? undefined : result.placements.get(child);
    const pane = child === undefined ? undefined : placements.get(child);
    const project: RectMapping = (rect, id) =>
      oldPane && pane ? { rect: paneMap(rect, oldPane, pane) } : map(rect, id);
    const reach = mapBuryTravel(affordance, project) ?? affordance.buryTravel;
    const neighbors = affordance[GRID_SEAM_NEIGHBORS];
    const insetFor = (
      from: Rect,
      to: Rect,
      inset: StickyInset | undefined,
      owner: string | undefined,
    ) => {
      if (!inset) return undefined;
      const next = { ...inset };
      const old = owner === undefined ? undefined : result.placements.get(owner);
      const pane = owner === undefined ? undefined : placements.get(owner);
      const paneInset = owner === undefined ? undefined : sticky?.insets.get(owner);
      for (const axis of ['x', 'y'] as const) {
        const start = inset[axis];
        if (start === undefined) continue;
        const trailing = inset[axis === 'x' ? 'trailingX' : 'trailingY'] === true;
        const extent = axis === 'x' ? 'w' : 'h';
        const held = paneInset?.[axis];
        if (old && pane && held !== undefined) {
          next[axis] =
            held +
            (trailing ? pane[axis] + pane[extent] - to[axis] - to[extent] : to[axis] - pane[axis]);
          continue;
        }
        const group = stickyGroupAt(sticky?.groups[axis] ?? [], start, from, axis, trailing);
        if (group) {
          const center = start - group.start + from[extent] / 2;
          next[axis] = group.mappedStart + center * group.scale - to[extent] / 2;
        }
      }
      return next;
    };
    const axis = affordance.kind === 'resize-y' ? 'y' : 'x';
    const cross = axis === 'x' ? 'y' : 'x';
    const size = cross === 'x' ? 'w' : 'h';
    const bandAt = (from: GridSeamBand): GridSeamBand => {
      const inset = from.sticky ?? affordance.sticky;
      const neighbor = gridBandOwner(from, neighbors, result, inset, axis);
      const old = neighbor === undefined ? undefined : result.placements.get(neighbor);
      const pane = neighbor === undefined ? undefined : placements.get(neighbor);
      const moved = project(from, id).rect;
      const edge = old && pane ? paneMap(from, old, pane) : moved;
      const span = seamSpan(from, moved, cross, neighbors, result.placements, placements);
      const shown = { ...edge, [cross]: span.start, [size]: span.size, z: moved.z };
      const next = insetFor(from, shown, inset, neighbor);
      return { ...shown, ...(next ? { sticky: next } : {}) };
    };
    const bands = affordance[GRID_SEAM_BANDS]?.map(bandAt);
    const split = (affordance as Partial<TrackBand>)[FLAT_TRACK_SEAM] !== undefined;
    if (split) {
      const { sticky: inset, ...rect } = bandAt(at);
      return warpSeam(affordance, { rect, inset, bands, reach });
    }
    let rect = project(at, id).rect;
    if (bands?.length) {
      const start = Math.min(...bands.map((band) => band[cross]));
      const end = Math.max(...bands.map((band) => band[cross] + band[size]));
      rect = { ...rect, [cross]: start, [size]: end - start };
    } else if (neighbors?.length) {
      const span = seamSpan(at, rect, cross, neighbors, result.placements, placements);
      rect =
        cross === 'y'
          ? { ...rect, y: span.start, h: span.size }
          : { ...rect, x: span.start, w: span.size };
    }
    const inset = insetFor(at, rect, affordance.sticky, child);
    return warpSeam(affordance, { rect, inset, bands, reach });
  });
  const rectKey = ({ x, y, w, h }: Pick<Rect, 'x' | 'y' | 'w' | 'h'>) => `${x},${y},${w},${h}`;
  const enclosingKeys = new Set(
    result.channelRects?.flatMap(({ x, enclosing }) =>
      enclosing === undefined ? [] : [typeof enclosing === 'string' ? enclosing : x],
    ),
  );
  const channelOwners = new Map<string, string>();
  if (attachChannelsToPanes && result.channelRects) {
    for (const id of result.placements.keys()) {
      const values = result.channels?.get(id);
      if (!values) continue;
      for (const keys of result.channelRects) {
        if (!enclosingKeys.has(keys.x)) continue;
        const frame = readChannelRect(values, keys);
        if (frame) channelOwners.set(rectKey(frame), id);
      }
    }
  }
  const channels = mapChannelRects(result, (rect, id, frame, keys) => {
    const attached = frame ?? (enclosingKeys.has(keys.x) ? rect : undefined);
    const paneId =
      attached && (result.placements.has(id) ? id : channelOwners.get(rectKey(attached)));
    const pane =
      attachChannelsToPanes && paneId !== undefined ? result.placements.get(paneId) : undefined;
    const basis = pane ?? frame;
    if (!basis) return map(rect, id).rect;
    const shown = pane && paneId !== undefined ? placements.get(paneId)! : map(basis, id).rect;
    return {
      ...pointInFrame(rect, basis, shown),
      w: rect.w * frameScale(basis.w, shown.w),
      h: rect.h * frameScale(basis.h, shown.h),
      z: shown.z,
    };
  });
  return carryFields(result, RESULT_FIELDS, warpedResult, {
    placements,
    affordances,
    insets: sticky?.insets,
    channels: emitted.size > 0 ? mergeChannels(channels, emitted) : channels,
  });
}

/** The pane bordering this band, preferring a frozen cell when the seam sticks. */
function gridBandOwner(
  band: Rect,
  neighbors: readonly string[] | undefined,
  result: LayoutResult<string>,
  sticky: StickyInset | undefined,
  axis: 'x' | 'y',
): string | undefined {
  let best: { id: string; distance: number; overlap: number } | undefined;
  const cross = axis === 'x' ? 'y' : 'x';
  const mainSize = axis === 'x' ? 'w' : 'h';
  const crossSize = axis === 'x' ? 'h' : 'w';
  const center = band[axis] + band[mainSize] / 2;
  for (const id of neighbors ?? []) {
    const pane = result.placements.get(id);
    if (!pane || (sticky?.[axis] !== undefined && result.sticky?.get(id)?.[axis] === undefined))
      continue;
    const overlap =
      Math.min(band[cross] + band[crossSize], pane[cross] + pane[crossSize]) -
      Math.max(band[cross], pane[cross]);
    if (overlap <= 0) continue;
    const distance = Math.min(
      Math.abs(center - pane[axis]),
      Math.abs(center - pane[axis] - pane[mainSize]),
    );
    if (
      !best ||
      distance < best.distance ||
      (distance === best.distance && overlap > best.overlap)
    ) {
      best = { id, distance, overlap };
    }
  }
  return best?.id;
}

function seamSpan(
  from: Rect,
  mapped: Rect,
  cross: 'x' | 'y',
  neighbors: readonly string[] | undefined,
  before: ReadonlyMap<string, Rect>,
  after: ReadonlyMap<string, Rect>,
) {
  const extent = cross === 'x' ? 'w' : 'h';
  let start = Infinity;
  let end = -Infinity;
  for (const id of neighbors ?? []) {
    const old = before.get(id);
    const next = after.get(id);
    if (!old || !next) continue;
    const lo = Math.max(from[cross], old[cross]);
    const hi = Math.min(from[cross] + from[extent], old[cross] + old[extent]);
    if (lo >= hi) continue;
    const scale = frameScale(old[extent], next[extent]);
    start = Math.min(start, next[cross] + (lo - old[cross]) * scale);
    end = Math.max(end, next[cross] + (hi - old[cross]) * scale);
  }
  return start <= end
    ? { start, size: end - start }
    : { start: mapped[cross], size: mapped[extent] };
}

interface StickyGroup {
  start: number;
  mappedStart: number;
  scale: number;
  extent: number;
  trailing: boolean;
  /** Taken from the nearest lane, for a lane with no cell of its own in this track. */
  borrowed: boolean;
  crossStart: number;
  crossEnd: number;
}

/** The latest sticky track in the same cross-axis lane as a pane or seam. */
function stickyGroupAt(
  groups: readonly StickyGroup[],
  start: number,
  rect: Rect,
  axis: 'x' | 'y',
  trailing: boolean,
): StickyGroup | undefined {
  const cross = axis === 'x' ? 'y' : 'x';
  const extent = cross === 'x' ? 'w' : 'h';
  let best: StickyGroup | undefined;
  let bestOverlap = 0;
  for (const group of groups) {
    if (group.trailing !== trailing || group.start > start || (best && group.start < best.start))
      continue;
    const overlap =
      Math.min(rect[cross] + rect[extent], group.crossEnd) -
      Math.max(rect[cross], group.crossStart);
    if (overlap <= 0) continue;
    if (
      !best ||
      group.start > best.start ||
      (group.borrowed === best.borrowed ? overlap > bestOverlap : best.borrowed)
    ) {
      best = group;
      bestOverlap = overlap;
    }
  }
  return best;
}

/** Whether a cell `extent` long at `start` lies over `group` rather than in a later track.
 *  Overlapping tracks share less than half the smaller one. */
function overGroup(group: StickyGroup, start: number, extent: number): boolean {
  const shared = group.start + group.extent - start;
  return shared > 0 && shared >= Math.min(extent, group.extent) / 2;
}

/** How far the tracks up to `group` move a cell `extent` long that sticks at `start`. */
function stickyShift(group: StickyGroup | undefined, start: number, extent: number): number {
  if (!group) return 0;
  const passed = overGroup(group, start, extent) ? start - group.start : group.extent;
  return group.mappedStart - group.start + passed * (group.scale - 1);
}

/**
 * Sticky insets restacked around the resized panes. Each cross-axis lane stacks
 * the widths drawn in it. A lane with no cell in a track takes that track's width
 * from the nearest lane that has one, since the tracks stack across the whole grid.
 */
function mappedSticky(
  original: ReadonlyMap<string, StickyInset>,
  before: ReadonlyMap<string, Rect>,
  after: ReadonlyMap<string, Rect>,
): { insets: Map<string, StickyInset>; groups: Record<'x' | 'y', StickyGroup[]> } {
  const insets = new Map(Array.from(original, ([id, inset]) => [id, { ...inset }]));
  const groups: Record<'x' | 'y', StickyGroup[]> = { x: [], y: [] };
  for (const axis of ['x', 'y'] as const) {
    const extent = axis === 'x' ? 'w' : 'h';
    const cross = axis === 'x' ? 'y' : 'x';
    const crossExtent = cross === 'x' ? 'w' : 'h';
    const edge = axis === 'x' ? 'trailingX' : 'trailingY';
    for (const trailing of [false, true]) {
      const byStart = new Map<number, string[]>();
      for (const [id, inset] of original) {
        const start = inset[axis];
        if (start === undefined || !!inset[edge] !== trailing || !before.has(id) || !after.has(id))
          continue;
        const ids = byStart.get(start) ?? [];
        ids.push(id);
        byStart.set(start, ids);
      }
      if (byStart.size === 0) continue;
      const marks = new Set<number>([-Infinity, Infinity]);
      for (const ids of byStart.values()) {
        for (const id of ids) {
          const rect = before.get(id)!;
          marks.add(rect[cross]);
          marks.add(rect[cross] + rect[crossExtent]);
        }
      }
      const edges = [...marks].sort((a, b) => a - b);
      const lanes = new Map(edges.map((edge, index) => [edge, index]));
      const latest: (StickyGroup | undefined)[] = new Array(edges.length - 1).fill(undefined);
      for (const [start, ids] of [...byStart].sort(([a], [b]) => a - b)) {
        const own: (StickyGroup | undefined)[] = new Array(latest.length).fill(undefined);
        for (const id of ids) {
          const rect = before.get(id)!;
          const first = lanes.get(rect[cross])!;
          const end = lanes.get(rect[cross] + rect[crossExtent])!;
          let shift = -Infinity;
          for (let lane = first; lane < end; lane++) {
            shift = Math.max(shift, stickyShift(latest[lane], start, rect[extent]));
          }
          const group: StickyGroup = {
            start,
            mappedStart: start + (end > first ? shift : 0),
            scale: frameScale(rect[extent], after.get(id)![extent]),
            extent: rect[extent],
            trailing,
            borrowed: false,
            crossStart: rect[cross],
            crossEnd: rect[cross] + rect[crossExtent],
          };
          insets.get(id)![axis] = group.mappedStart;
          groups[axis].push(group);
          for (let lane = first; lane < end; lane++) own[lane] = group;
        }
        const ahead: number[] = new Array(latest.length);
        for (let lane = latest.length - 1, next = -1; lane >= 0; lane--) {
          if (own[lane]) next = lane;
          ahead[lane] = next;
        }
        let behind = -1;
        let run: { source: StickyGroup; group: StickyGroup } | undefined;
        for (let lane = 0; lane < latest.length; lane++) {
          const mine = own[lane];
          const last = latest[lane];
          if (mine) {
            latest[lane] = mine;
            behind = lane;
            run = undefined;
            continue;
          }
          const next = ahead[lane]!;
          const nearer =
            behind < 0 ||
            (next >= 0 && edges[next]! - edges[lane + 1]! < edges[lane]! - edges[behind + 1]!)
              ? next
              : behind;
          const source = own[nearer];
          if (!source || (last && overGroup(last, start, source.extent))) {
            run = undefined;
            continue;
          }
          const mappedStart = start + stickyShift(last, start, source.extent);
          if (run?.source === source && run.group.mappedStart === mappedStart) {
            run.group.crossEnd = edges[lane + 1]!;
          } else {
            const group: StickyGroup = {
              ...source,
              mappedStart,
              borrowed: true,
              crossStart: edges[lane]!,
              crossEnd: edges[lane + 1]!,
            };
            groups[axis].push(group);
            run = { source, group };
          }
          latest[lane] = run.group;
        }
      }
    }
  }
  return { insets, groups };
}

// ---------------------------------------------------------------------------
// tilt
// ---------------------------------------------------------------------------

/**
 * Where the eye is. `tilt` 0 is top-down and leaves every rect untouched;
 * larger values push the far edge further toward the horizon. `horizon` is
 * where the far edge converges, as a fraction of container height, and
 * `vanishX` defaults to the container's midline.
 *
 * Every key is also a config key of the composed strategy, so a container can
 * override what the camera was constructed with.
 */
export interface Camera {
  tilt?: number;
  horizon?: number;
  vanishX?: number;
}

const SPLIT_GRID_SEAMS = Symbol('splitGridSeams');
const FLAT_TRACK_SEAM = Symbol('flatTrackSeam');
const INVERT_TRANSLATION = Symbol('invertTranslation');
const SWELL_AXIS = Symbol('swellAxis');
const SWELL_SPLIT_AXIS = Symbol('swellSplitAxis');
interface TranslatingPass extends Pass {
  [INVERT_TRANSLATION](
    point: LayoutPoint,
    previous: LayoutPoint,
    pane: Rect,
    args: PassArgs,
    grab: {
      screen: LayoutPoint;
      ratio?: LayoutPoint | undefined;
      affordance?: Affordance | undefined;
    },
  ): LayoutPoint;
}
const INVERT_PANE_EDGE = Symbol('invertPaneEdge');
const INVERT_FLOAT_GRAB = Symbol('invertFloatGrab');
/** Invert the point at `ratio` across a pane of known size, by that pane's own deformation. */
interface FloatGrabPass extends Pass {
  [INVERT_FLOAT_GRAB](
    point: LayoutPoint,
    size: Size,
    ratio: LayoutPoint,
    args: PassArgs,
  ): LayoutPoint;
}
/** The inverse for a resize edge whose drag changes the pane's own scale, or undefined
 *  for an edge the pass inverts through the handle's frame. */
type InvertPaneEdge = (
  ...input: Parameters<TranslatingPass[typeof INVERT_TRANSLATION]>
) => LayoutPoint | undefined;
interface SwellPass extends TranslatingPass, FloatGrabPass {
  [SWELL_AXIS](args: PassArgs): 'x' | 'y' | undefined;
  [SWELL_SPLIT_AXIS](args: PassArgs): 'x' | 'y' | undefined;
  [INVERT_PANE_EDGE]: InvertPaneEdge;
}
interface TiltPass extends TranslatingPass, FloatGrabPass {
  [INVERT_PANE_EDGE]: InvertPaneEdge;
  [SPLIT_GRID_SEAMS](args: PassArgs): boolean;
}
interface TrackBand extends Affordance {
  [FLAT_TRACK_SEAM]: Affordance;
}

function splitGridSeams(result: LayoutResult<string>, axis: 'x' | 'y' = 'x'): LayoutResult<string> {
  if (
    !result.affordances.some(
      (a: GridSeam) => a.kind === `resize-${axis}` && a[GRID_SEAM_BANDS]?.length,
    )
  )
    return result;
  return {
    ...result,
    affordances: result.affordances.flatMap((affordance: GridSeam): Affordance[] => {
      const { [GRID_SEAM_BANDS]: bands, ...seam } = affordance;
      if (!bands?.length || affordance.kind !== `resize-${axis}`) return [affordance];
      return bands.map(
        ({ sticky, ...rect }, row): TrackBand => ({
          ...seam,
          id: `${seam.id}:${axis === 'x' ? 'row' : 'col'}-${row}`,
          rect: { ...rect, z: seam.rect.z },
          keyboardGroup: seam.keyboardGroup ?? seam.id,
          ...(sticky ? { sticky } : {}),
          [FLAT_TRACK_SEAM]: affordance,
        }),
      );
    }),
  };
}

/** Where the far edge converges when `horizon` is absent or out of range. */
export const DEFAULT_HORIZON = 0.25;

interface Lens {
  /** Perspective strength: 0 is top-down. */
  c: number;
  /** Vanishing point. */
  vx: number;
  vy: number;
  /** Container height; the near edge is `y = h`. */
  h: number;
}

function lensOf(camera: Camera, args: PassArgs): Lens {
  const c = atLeastZero(args.options.tilt, atLeastZero(camera.tilt, 0));
  const horizon = fractionOr(args.options.horizon, fractionOr(camera.horizon, DEFAULT_HORIZON));
  const vx = finiteOr(args.options.vanishX, finiteOr(camera.vanishX, args.container.w / 2));
  return { c, vx, vy: horizon * args.container.h, h: args.container.h };
}

/** Depth of table-space `y`: 0 at the near edge, 1 at the far one. Unclamped,
 *  so the map stays invertible outside the container. */
function depthOf(y: number, lens: Lens): number {
  return lens.h > 0 ? (lens.h - y) / lens.h : 0;
}

// Past a viewport beyond the far edge, extend the projection at fixed scale.
const MAX_PERSPECTIVE_DEPTH = 2;

/** How much a table-space point at depth `d` shrinks. `s(0) = 1`, so nothing
 *  at the near edge moves. */
function scaleAt(d: number, lens: Lens): number {
  return 1 / (1 + lens.c * Math.min(d, MAX_PERSPECTIVE_DEPTH));
}

/** A table-space point in screen space. */
function project(point: LayoutPoint, lens: Lens): LayoutPoint & { s: number; d: number } {
  if (point.y >= lens.h) return { ...point, s: 1, d: 0 };
  const d = depthOf(point.y, lens);
  const s = scaleAt(d, lens);
  return {
    x: lens.vx + s * (point.x - lens.vx),
    y: lens.vy + s * (point.y - lens.vy),
    s,
    d,
  };
}

/**
 * A screen-space point back in table space — closed form, no numeric solve.
 *
 * Inverting `y' = vy + s(y)·(y − vy)` with `s(y) = H / (H + c·(H − y))` gives
 * `y = (H(1+c)(y' − vy) + H·vy) / (H + c(y' − vy))`, and `x` follows from the
 * scale at the recovered depth. A dragged point above the pane's near edge
 * uses that edge's depth, offset by its unscaled distance `below`.
 */
function unproject(point: LayoutPoint, lens: Lens, below = 0): LayoutPoint {
  const { h, c, vx, vy } = lens;
  if (h <= 0 || c === 0 || point.y + below >= h) return { x: point.x, y: point.y };
  const farScale = scaleAt(MAX_PERSPECTIVE_DEPTH, lens);
  const farY = h * (1 - MAX_PERSPECTIVE_DEPTH) - below;
  const farScreen = vy + farScale * (farY - vy);
  const aboveHorizon = point.y - vy;
  const denominator = h + c * aboveHorizon;
  if (point.y <= farScreen || denominator <= 1e-9) {
    return { x: vx + (point.x - vx) / farScale, y: vy + aboveHorizon / farScale };
  }
  const y = ((h * (1 + c) - c * below) * aboveHorizon + h * vy) / denominator;
  const s = scaleAt(depthOf(y + below, lens), lens);
  return { x: vx + (point.x - vx) / s, y };
}

function desktopResizeEdge(affordance: Affordance | undefined): string | undefined {
  if (!affordance?.kind.startsWith('resize-')) return undefined;
  const id = unscopedAffordanceId(affordance.id);
  if (!id.startsWith(DESKTOP_RESIZE_PREFIX)) return undefined;
  return id.slice(DESKTOP_RESIZE_PREFIX.length).split(':', 1)[0];
}

/**
 * Draws the layout in one-point perspective: table space in, screen space out.
 *
 * The near edge (`y = container.h`) is fixed, scale falls monotonically with
 * depth, and `z` carries the depth in 0..1 with far = 1. Each rect keeps its
 * own near edge, so a child sitting on the near edge is untouched.
 *
 * Channels: `scale`, the child's own shrink factor, and `keystone`, the
 * far-edge-to-near-edge width ratio of its quad — a host that wants true
 * trapezoid fidelity builds a `matrix3d` from the two, and one that does not
 * uses `scale` alone.
 *
 * @group Layout
 */
export function tilt(camera: Camera = {}): Pass {
  const invertPaneGrab: TranslatingPass[typeof INVERT_TRANSLATION] = (
    point,
    previous,
    pane,
    args,
    grab,
  ) => {
    const lens = lensOf(camera, args);
    const near = pane.y + pane.h;
    const below = near - previous.y;
    // Far enough above the near edge, the grab draws lower as the pane moves up, so a
    // screen point has several inverses. Follow the pointer at the pane's scale instead.
    if (lens.c > 0 && lens.h > 0 && lens.h + lens.c * (lens.h - lens.vy - below) <= 0) {
      const { s } = project({ x: 0, y: near }, lens);
      return {
        x: previous.x + (point.x - grab.screen.x) / s,
        y: previous.y + (point.y - grab.screen.y) / s,
      };
    }
    return unproject(point, lens, below);
  };
  const pass: TiltPass = {
    name: 'tilt',
    moves: true,
    affectsOverflow: false,
    [SPLIT_GRID_SEAMS](args) {
      return lensOf(camera, args).c > 0 && args.container.h > 0;
    },
    configSpec: { tilt: 'number', horizon: 'number', vanishX: 'number' },
    apply(result, args) {
      const lens = lensOf(camera, args);
      if (lens.c === 0 || lens.h <= 0) {
        trace('layout', `tilt: 0, ${result.placements.size} rects unchanged`);
        return result;
      }
      // A desktop or custom strategy can already rank its panes. Keep that
      // order rather than sorting its windows by their projected depth.
      const ranked = [...result.placements.values()].some((rect) => rect.z !== 0);
      const next = mapResult(
        splitGridSeams(result),
        (rect) => {
          const near = project({ x: rect.x, y: rect.y + rect.h }, lens);
          const far = project({ x: rect.x, y: rect.y }, lens).s;
          const w = rect.w * near.s;
          const h = rect.h * near.s;
          return {
            rect: {
              ...rect,
              x: near.x,
              y: near.y - h,
              z: ranked ? rect.z : clamp01(near.d),
              w,
              h,
              ...(rect.turn
                ? { turn: { ...rect.turn, w: rect.turn.w * near.s, h: rect.turn.h * near.s } }
                : {}),
            },
            channels: { scale: near.s, keystone: near.s > 0 ? far / near.s : 1 },
          };
        },
        true,
      );
      trace(
        'layout',
        `tilt: ${result.placements.size} rects at tilt ${lens.c}, horizon ${lens.vy}/${lens.h}, vanish x ${lens.vx}`,
      );
      return next;
    },
    invert(point, args) {
      return unproject(point, lensOf(camera, args));
    },
    // A grab that moves with the near edge keeps its distance from that edge.
    [INVERT_TRANSLATION]: invertPaneGrab,
    // A north edge leaves the near edge, and so the pane's depth, where it is.
    [INVERT_PANE_EDGE]: (...input) =>
      desktopResizeEdge(input[4].affordance)?.startsWith('s')
        ? invertPaneGrab(...input)
        : undefined,
    [INVERT_FLOAT_GRAB]: (point, size, ratio, args) =>
      unproject(point, lensOf(camera, args), size.h * (1 - ratio.y)),
    invertAffordance(point, original, shown, args, affordance) {
      const affine = invertInFrame(point, original, shown);
      if (
        !args ||
        desktopResizeEdge(affordance) !== undefined ||
        (affordance?.kind !== 'resize-y' && affordance?.kind !== 'resize-xy')
      ) {
        return affine;
      }
      const lens = lensOf(camera, args);
      const projectedCenter = project({ x: original.x, y: original.y + original.h / 2 }, lens).y;
      const y = point.y - (shown.y + shown.h / 2) + projectedCenter;
      return { ...affine, y: unproject({ x: point.x, y }, lens).y };
    },
  };
  return pass;
}

// ---------------------------------------------------------------------------
// swell
// ---------------------------------------------------------------------------

/**
 * How a run parts and magnifies under the cursor. `reach` is the falloff
 * radius in px along the main axis, `gain` the peak scale multiplier, `lift`
 * the peak displacement along the cross axis (toward the leading edge — up,
 * for a horizontal run).
 *
 * Dock magnification is `gain` with no `lift`; a card hand parting around the
 * pointer is `lift` with a small `gain`.
 */
export interface SwellOptions {
  reach?: number;
  gain?: number;
  lift?: number;
  axis?: 'x' | 'y';
}

/** Falloff radius when `reach` is absent or unusable. */
export const DEFAULT_REACH = 120;

interface Field {
  axis: 'x' | 'y';
  cursor: number;
  reach: number;
  /** Peak growth: `gain − 1`, so 0 is no magnification. */
  k: number;
  lift: number;
}

function fieldOf(options: SwellOptions, args: PassArgs): Field | null {
  const pointer = args.pointer;
  if (!pointer) return null;
  const axis = (args.options.swellAxis ?? options.axis) === 'y' ? 'y' : 'x';
  const reach = positiveOr(args.options.reach, positiveOr(options.reach, DEFAULT_REACH));
  const gain = positiveOr(args.options.gain, positiveOr(options.gain, 1));
  const lift = finiteOr(args.options.lift, finiteOr(options.lift, 0));
  if (gain === 1 && lift === 0) return null;
  return { axis, cursor: axis === 'x' ? pointer.x : pointer.y, reach, k: gain - 1, lift };
}

/** The falloff at distance `r` from the cursor: 1 under it, 0 at `reach`. */
function focusAt(r: number, field: Field): number {
  return r >= field.reach ? 0 : 1 - r / field.reach;
}

/**
 * The main-axis map: a coordinate is carried away from the cursor by the
 * growth of everything between it and the cursor. Its derivative is the local
 * scale `1 + k·focus`, so the cursor is a fixed point and a symmetric run's
 * displacements cancel.
 */
function swellMain(u: number, field: Field): number {
  const { cursor, reach, k } = field;
  const sign = u < cursor ? -1 : 1;
  const r = Math.abs(u - cursor);
  const grown = r >= reach ? r + (k * reach) / 2 : r * (1 + k) - (k * r * r) / (2 * reach);
  return cursor + sign * grown;
}

/** `swellMain` inverted — the quadratic's near root, in closed form. */
function swellMainInverse(u: number, field: Field): number {
  const { cursor, reach, k } = field;
  const sign = u < cursor ? -1 : 1;
  const grown = Math.abs(u - cursor);
  if (grown >= reach * (1 + k / 2)) return cursor + sign * (grown - (k * reach) / 2);
  if (Math.abs(k) < 1e-12) return cursor + sign * (grown / (1 + k));
  const disc = Math.max(0, (1 + k) * (1 + k) - (2 * k * grown) / reach);
  return cursor + (sign * (reach * (1 + k - Math.sqrt(disc)))) / k;
}

/** The flat top-left of a pane of `size` whose drawn point at `ratio` across it is `point`. */
function swelledOrigin(
  point: LayoutPoint,
  size: Size,
  ratio: LayoutPoint,
  field: Field,
): LayoutPoint {
  const mainAxis = field.axis;
  const crossAxis = mainAxis === 'x' ? 'y' : 'x';
  const mainExtent = mainAxis === 'x' ? size.w : size.h;
  const crossExtent = mainAxis === 'x' ? size.h : size.w;
  const mainRatio = clamp01(ratio[mainAxis]);
  // The grabbed fraction lies between the two projected edges. The
  // wanted origin therefore falls within one pane extent of the inverse.
  let hi = swellMainInverse(point[mainAxis], field);
  let lo = hi - mainExtent;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const start = swellMain(mid, field);
    const end = swellMain(mid + mainExtent, field);
    if (start + (end - start) * mainRatio < point[mainAxis]) lo = mid;
    else hi = mid;
  }
  const main = (lo + hi) / 2;
  const focus = focusAt(Math.abs(main + mainExtent / 2 - field.cursor), field);
  const cross =
    point[crossAxis] -
    crossExtent / 2 +
    field.lift * focus -
    (ratio[crossAxis] - 0.5) * crossExtent * (1 + field.k * focus);
  return mainAxis === 'x' ? { x: main, y: cross } : { x: cross, y: main };
}

/**
 * Magnifies and parts a run around the cursor.
 *
 * With no `pointer` — or with neither `gain` nor `lift` set — it returns the
 * result untouched, so the static layout is the no-cursor case and needs no
 * separate path. A pointer outside the container is not special-cased: the
 * falloff handles it.
 *
 * Channels: `focus`, the falloff's own value for that child (0 at the edge of
 * `reach`, 1 under the cursor), and `lift`, the cross-axis displacement it was
 * given in px.
 *
 * @group Layout
 */
export function swell(options: SwellOptions = {}): Pass {
  const at = (point: LayoutPoint, field: Field) => (field.axis === 'x' ? point.x : point.y);
  const pass: SwellPass = {
    name: 'swell',
    moves: true,
    [SWELL_AXIS]: (args) => fieldOf(options, args)?.axis,
    [SWELL_SPLIT_AXIS]: (args) => {
      const field = fieldOf(options, args);
      return field ? (field.axis === 'x' ? 'y' : 'x') : undefined;
    },
    configSpec: { reach: 'number', gain: 'number', lift: 'number', swellAxis: ['x', 'y'] },
    apply(result, args) {
      const field = fieldOf(options, args);
      const empty =
        result.placements.size === 0 &&
        result.affordances.length === 0 &&
        !(result.channelRects?.length && result.channels?.size);
      if (!field || empty) {
        const why = field ? 'nothing placed' : args.pointer ? 'no gain or lift' : 'no pointer';
        trace('layout', `swell: identity (${why})`);
        return result;
      }
      const next = mapResult(
        splitGridSeams(result, field.axis === 'x' ? 'y' : 'x'),
        (rect) => {
          const main = field.axis === 'x' ? rect.x + rect.w / 2 : rect.y + rect.h / 2;
          const cross = field.axis === 'x' ? rect.y + rect.h / 2 : rect.x + rect.w / 2;
          const focus = focusAt(Math.abs(main - field.cursor), field);
          const scale = 1 + field.k * focus;
          const w = rect.w * scale;
          const h = rect.h * scale;
          const extent = field.axis === 'x' ? rect.w : rect.h;
          const start = swellMain(main - extent / 2, field);
          const end = swellMain(main + extent / 2, field);
          const nextCross = cross - field.lift * focus;
          const shown =
            field.axis === 'x'
              ? { x: start, y: nextCross - h / 2, w: end - start, h }
              : { x: nextCross - w / 2, y: start, w, h: end - start };
          const drawingScale = Math.min(frameScale(rect.w, shown.w), frameScale(rect.h, shown.h));
          return {
            rect: {
              ...rect,
              ...shown,
              ...(rect.turn
                ? {
                    turn: {
                      ...rect.turn,
                      w: rect.turn.w * drawingScale,
                      h: rect.turn.h * drawingScale,
                    },
                  }
                : {}),
            },
            channels: { focus, lift: field.lift * focus },
          };
        },
        true,
      );
      trace(
        'layout',
        `swell: ${result.placements.size} rects around ${field.axis}=${field.cursor} (reach ${field.reach}, gain ${1 + field.k}, lift ${field.lift})`,
      );
      return next;
    },
    invert(point, args) {
      const field = fieldOf(options, args);
      if (!field) return point;
      const main = swellMainInverse(at(point, field), field);
      const focus = focusAt(Math.abs(main - field.cursor), field);
      const cross = (field.axis === 'x' ? point.y : point.x) + field.lift * focus;
      return field.axis === 'x' ? { x: main, y: cross } : { x: cross, y: main };
    },
    [INVERT_TRANSLATION](point, previous, pane, args, grab) {
      const field = fieldOf(options, args);
      if (!field) return point;
      const mainAxis = field.axis;
      const crossAxis = mainAxis === 'x' ? 'y' : 'x';
      const mainExtent = mainAxis === 'x' ? pane.w : pane.h;
      const crossExtent = mainAxis === 'x' ? pane.h : pane.w;
      if (mainExtent <= 0 || crossExtent <= 0) return point;

      const oldField = fieldOf(options, { ...args, pointer: grab.screen }) ?? field;
      const oldStart = swellMain(pane[mainAxis], oldField);
      const oldLength = swellMain(pane[mainAxis] + mainExtent, oldField) - oldStart;
      const mainRatio = clamp01(
        grab.ratio?.[mainAxis] ?? (grab.screen[mainAxis] - oldStart) / oldLength,
      );
      const oldFocus = focusAt(
        Math.abs(pane[mainAxis] + mainExtent / 2 - oldField.cursor),
        oldField,
      );
      const oldCrossLength = crossExtent * (1 + oldField.k * oldFocus);
      const oldCrossCenter = pane[crossAxis] + crossExtent / 2 - oldField.lift * oldFocus;
      const crossRatio =
        grab.ratio?.[crossAxis] ?? (grab.screen[crossAxis] - oldCrossCenter) / oldCrossLength + 0.5;

      const ratio =
        mainAxis === 'x' ? { x: mainRatio, y: crossRatio } : { x: crossRatio, y: mainRatio };
      const origin = swelledOrigin(point, pane, ratio, field);
      return {
        x: previous.x + origin.x - pane.x,
        y: previous.y + origin.y - pane.y,
      };
    },
    [INVERT_FLOAT_GRAB](point, size, ratio, args) {
      const field = fieldOf(options, args);
      if (!field) return point;
      const origin = swelledOrigin(point, size, ratio, field);
      return { x: origin.x + size.w * ratio.x, y: origin.y + size.h * ratio.y };
    },
    [INVERT_PANE_EDGE](point, previous, pane, args, grab) {
      const field = fieldOf(options, args);
      const edge = desktopResizeEdge(grab.affordance);
      if (!field || edge?.length !== 2) return undefined;
      const main = field.axis;
      const cross = main === 'x' ? 'y' : 'x';
      const mainSpan = main === 'x' ? pane.w : pane.h;
      const crossSpan = cross === 'x' ? pane.w : pane.h;
      const mainSign = edge.includes(main === 'x' ? 'w' : 'n') ? -1 : 1;
      const crossSign = edge.includes(cross === 'x' ? 'w' : 'n') ? -1 : 1;
      const near = (axis: 'x' | 'y', span: number, sign: number) =>
        pane[axis] + (sign > 0 ? span : 0);
      const mainEdge = near(main, mainSpan, mainSign);
      const farMain = near(main, mainSpan, -mainSign);
      const farCross = near(cross, crossSpan, -crossSign);
      const shift = (axis: 'x' | 'y') => point[axis] - grab.screen[axis];
      const nextMain = swellMainInverse(swellMain(mainEdge, field) + shift(main), field);
      const focusAtCenter = (edge: number) =>
        focusAt(Math.abs((edge + farMain) / 2 - field.cursor), field);
      const oldFocus = focusAtCenter(mainEdge);
      const nextFocus = focusAtCenter(nextMain);
      const projectedCross =
        farCross + crossSign * crossSpan * (1 + (field.k * oldFocus) / 2) - field.lift * oldFocus;
      const nextSpan =
        (crossSign * (projectedCross + shift(cross) - farCross + field.lift * nextFocus)) /
        (1 + (field.k * nextFocus) / 2);
      const mainPosition = previous[main] + nextMain - mainEdge;
      const crossPosition = previous[cross] + crossSign * (nextSpan - crossSpan);
      return main === 'x'
        ? { x: mainPosition, y: crossPosition }
        : { x: crossPosition, y: mainPosition };
    },
    invertAffordance(point, original, shown, args, affordance) {
      const affine = invertInFrame(point, original, shown);
      const field = args && fieldOf(options, args);
      if (!field) return affine;
      if (affordance?.kind === `resize-${field.axis}` || affordance?.kind === 'resize-xy') {
        // A split grid seam borrows its neighbor's frame across the gap.
        if (affordance && FLAT_TRACK_SEAM in affordance) return affine;
        return { ...affine, [field.axis]: swellMainInverse(at(point, field), field) };
      }
      const cross = field.axis === 'x' ? 'y' : 'x';
      if (
        affordance?.kind !== `resize-${cross}` ||
        (affordance.childId === undefined && !(GRID_SEAM_NEIGHBORS in affordance))
      )
        return affine;
      const extent = cross === 'x' ? 'w' : 'h';
      const center = (rect: Rect) => rect[cross] + rect[extent] / 2;
      // The pane scales about its own center, which moves half as far as the
      // dragged edge, so that edge is drawn moving by the mean of 1 and the scale.
      const travel = (1 + frameScale(original[extent], shown[extent])) / 2;
      return { ...affine, [cross]: center(original) + (point[cross] - center(shown)) / travel };
    },
  };
  return pass;
}

// ---------------------------------------------------------------------------
// bow
// ---------------------------------------------------------------------------

/** Total sweep, in radians, at `amount` 1. */
const FULL_SWEEP = Math.PI / 2;

/**
 * Bends a run onto a circle centered on the cross axis beyond the container,
 * and emits each child's tangential `angle`, in degrees.
 *
 * It touches no rect: a rotated child covers the same area centered on the
 * same point, so the rect stays truthful and the angle is decoration. That is
 * also why it needs no inverse — under `bow`, screen space *is* table space.
 *
 * `amount` is the fraction of a quarter turn the whole run sweeps; 0 or
 * unusable reads as no bend at all.
 *
 * @group Layout
 */
export function bow(amount = 0, axis: 'x' | 'y' = 'x'): Pass {
  return {
    name: 'bow',
    moves: false,
    configSpec: { bow: 'number', bowAxis: ['x', 'y'] },
    apply(result, args) {
      const bend = atLeastZero(args.options.bow, atLeastZero(amount, 0));
      const main = (args.options.bowAxis ?? axis) === 'y' ? 'y' : 'x';
      if (bend === 0 || result.placements.size < 2) {
        trace('layout', `bow: identity (${bend === 0 ? 'no bend' : 'run of under two'})`);
        return result;
      }
      const centers: number[] = [];
      for (const rect of result.placements.values()) {
        centers.push(main === 'x' ? rect.x + rect.w / 2 : rect.y + rect.h / 2);
      }
      const low = Math.min(...centers);
      const high = Math.max(...centers);
      const extent = high - low;
      if (extent <= 0) return result;
      const sweep = bend * FULL_SWEEP;
      const middle = (low + high) / 2;
      const emitted = new Map<string, Record<string, number>>();
      for (const [id, rect] of result.placements) {
        const center = main === 'x' ? rect.x + rect.w / 2 : rect.y + rect.h / 2;
        const t = (center - middle) / extent;
        emitted.set(id, { angle: (t * sweep * 180) / Math.PI });
      }
      trace(
        'layout',
        `bow: ${result.placements.size} rects over ${extent.toFixed(1)}px sweeping ${((sweep * 180) / Math.PI).toFixed(1)}° (radius ${(extent / sweep).toFixed(1)})`,
      );
      return { ...result, channels: mergeChannels(result.channels, emitted) };
    },
  };
}

// ---------------------------------------------------------------------------
// warp
// ---------------------------------------------------------------------------

/** Every pass's input-space pointer, innermost first: entry `i` is what pass
 *  `i` sees, and entry `0` is what the base strategy sees. */
function pointersFor(
  passes: readonly Pass[],
  pointer: LayoutPoint | undefined,
  args: PassArgs,
): (LayoutPoint | undefined)[] {
  const out: (LayoutPoint | undefined)[] = new Array(passes.length + 1);
  out[passes.length] = pointer;
  for (let i = passes.length - 1; i >= 0; i--) {
    const outer = out[i + 1];
    const pass = passes[i];
    out[i] = outer && pass?.invert ? pass.invert(outer, { ...args, pointer: outer }) : outer;
  }
  return out;
}

/** `point` carried from screen space back to the base strategy's table space. */
function invertPoint(
  passes: readonly Pass[],
  point: LayoutPoint,
  args: PassArgs,
  frames?: Rect[],
  affordance?: Affordance,
  translation?: {
    previous: LayoutPoint;
    panes: readonly (Rect | undefined)[];
    ratio?: LayoutPoint | undefined;
    resize?: boolean;
  },
): LayoutPoint {
  const pointers = pointersFor(passes, args.pointer, args);
  let at = point;
  let previous = translation?.previous;
  for (let i = passes.length - 1; i >= 0; i--) {
    const pass = passes[i];
    const original = frames?.[i];
    const shown = frames?.[i + 1];
    const passArgs = { ...args, pointer: pointers[i] };
    const invert = (p: LayoutPoint) =>
      pass?.invertAffordance && original && shown
        ? pass.invertAffordance(p, original, shown, passArgs, affordance)
        : (pass?.invert?.(p, passArgs) ?? p);
    const previousScreen = previous;
    if (previous) previous = invert(previous);
    const pane = translation?.panes[i];
    const move = translation?.resize
      ? (pass as Partial<TiltPass & SwellPass> | undefined)?.[INVERT_PANE_EDGE]
      : (pass as Partial<TranslatingPass> | undefined)?.[INVERT_TRANSLATION];
    const moved =
      pane && previous && previousScreen
        ? move?.(at, previous, pane, passArgs, {
            screen: previousScreen,
            ratio: translation?.ratio,
            affordance,
          })
        : undefined;
    at = moved ?? invert(at);
  }
  return at;
}

/** Reverse a point on a floating rect using the size each pass received. */
function invertFloatPoint(
  passes: readonly Pass[],
  point: LayoutPoint,
  args: PassArgs,
  size: Size | undefined,
  id: string,
  ratio: LayoutPoint = { x: 0, y: 0 },
): LayoutPoint {
  const pointers = pointersFor(passes, args.pointer, args);
  const passArgs = passes.map((_, i) => ({ ...args, pointer: pointers[i] }));
  const reverse = (extents?: readonly Size[]) => {
    let at = point;
    for (let i = passes.length - 1; i >= 0; i--) {
      const pass = passes[i] as Partial<FloatGrabPass>;
      const extent = extents?.[i] ?? size;
      at =
        (extent && pass[INVERT_FLOAT_GRAB]?.(at, extent, ratio, passArgs[i]!)) ??
        pass.invert?.(at, passArgs[i]!) ??
        at;
    }
    return at;
  };
  let at = reverse();
  let outer = passes.length - 1;
  while (outer > 0 && !(INVERT_FLOAT_GRAB in passes[outer]!)) outer--;
  if (!size || outer < 1) return at;
  // The inner passes can change the depth the outer pass saw. Reproject the
  // candidate between inversions until its intermediate extents settle.
  for (let attempt = 0; attempt < 24; attempt++) {
    const frame = { x: at.x - size.w * ratio.x, y: at.y - size.h * ratio.y, z: 0, ...size };
    let result: LayoutResult<string> = { placements: new Map([[id, frame]]), affordances: [] };
    const extents: Size[] = [size];
    for (let i = 0; i < outer; i++) {
      result = passes[i]!.apply(result, passArgs[i]!);
      const next = result.placements.get(id);
      if (!next) return at;
      extents.push(next);
    }
    const next = reverse(extents);
    if (Math.hypot(next.x - at.x, next.y - at.y) < 1e-7) return next;
    at = next;
  }
  return at;
}

/** Where the pointer would be had a desktop handle kept up with it, which is
 *  what a drag past a bound is measured from. */
function desktopGrip(
  { payload: { grabOffset, grabRatio } }: LayoutEvent,
  affordance: Affordance | undefined,
  mapped: WarpFrames | undefined,
): LayoutPoint | undefined {
  if (!grabOffset || !affordance || !mapped) return undefined;
  const moves = unscopedAffordanceId(affordance.id).startsWith(DESKTOP_DRAG_PREFIX);
  if (!moves && desktopResizeEdge(affordance) === undefined) return undefined;
  const { x, y, w, h } = affordance.rect;
  const pane = moves ? mapped.panes?.at(-1) : undefined;
  return {
    x: pane && grabRatio ? pane.x + grabRatio.x * pane.w : x + w / 2 + grabOffset.x,
    y: y + h / 2 + grabOffset.y,
  };
}

/**
 * A `LayoutEvent` with its screen-space coordinates carried back into table
 * space. `point` is inverted directly; a delta is inverted as the difference
 * between the pointer's two positions, since the map is not linear and a
 * delta alone has no anchor. Without a `point` there is no anchor at all, so
 * the delta passes through — which is what a keyboard-synthesized drag wants,
 * its units being the strategy's own.
 */
function invertEvent(
  passes: readonly Pass[],
  event: LayoutEvent,
  args: PassArgs,
  mapped?: WarpFrames,
  affordance?: Affordance,
): LayoutEvent {
  const { point, rawPoint, dx, dy, grabOffset, grabRatio, press } = event.payload;
  const at: PassArgs = { ...args, pointer: args.pointer ?? event.layoutPointer };
  const innerPointer = pointersFor(passes, at.pointer, at)[0];
  if (!point && !innerPointer && !event.layoutViewport) return event;
  const forwarded = {
    ...event,
    ...(innerPointer ? { layoutPointer: innerPointer } : {}),
    ...(event.layoutViewport
      ? {
          layoutViewport: mapLayoutViewport(event.layoutViewport, (p) =>
            invertPoint(passes, p, at),
          ),
        }
      : {}),
  };
  if (!point) return forwarded;
  const frames = mapped?.frames;
  const grip = desktopGrip(event, affordance, mapped);
  const previous =
    grip ??
    (dx !== undefined || dy !== undefined
      ? { x: point.x - (dx ?? 0), y: point.y - (dy ?? 0) }
      : undefined);
  const panes = mapped?.panes;
  const to = invertPoint(
    passes,
    point,
    at,
    frames,
    affordance,
    previous && panes
      ? { previous, panes, ratio: grabRatio, resize: desktopResizeEdge(affordance) !== undefined }
      : undefined,
  );
  const payload: LayoutEvent['payload'] = { ...event.payload, point: to };
  if (press) {
    payload.press = { ...press, point: invertPoint(passes, press.point, at, frames, affordance) };
  }
  if (grabOffset) {
    const center = invertPoint(
      passes,
      { x: point.x - grabOffset.x, y: point.y - grabOffset.y },
      at,
      frames,
      affordance,
    );
    payload.grabOffset = { x: to.x - center.x, y: to.y - center.y };
  }
  if (previous) {
    const isResize = affordance?.kind.startsWith('resize-');
    const gesturePointer = rawPoint ?? point;
    const followsGesture = at.pointer?.x === gesturePointer.x && at.pointer.y === gesturePointer.y;
    const oldPointer =
      at.pointer && isResize && followsGesture
        ? { x: at.pointer.x - (dx ?? 0), y: at.pointer.y - (dy ?? 0) }
        : at.pointer;
    const from = invertPoint(passes, previous, { ...at, pointer: oldPointer }, frames, affordance);
    if (dx !== undefined || Math.abs(to.x - from.x) > 1e-9) payload.dx = to.x - from.x;
    if (dy !== undefined || Math.abs(to.y - from.y) > 1e-9) payload.dy = to.y - from.y;
    if (grip && mapped) {
      // `to` follows the pane, so the grip is measured the same way.
      const at = mapped.original.rect;
      payload.grabOffset = { x: from.x - at.x - at.w / 2, y: from.y - at.y - at.h / 2 };
    }
  }
  if (rawPoint) payload.rawPoint = invertPoint(passes, rawPoint, at);
  return { ...forwarded, payload };
}

/** Where a strip seam sits, wherever its slice of a band shared with others is drawn. */
function seamCenter({ rect, seamSlice }: Affordance, axis: 'x' | 'y'): number {
  const at = seamSlice ? seamSlice.count / 2 - seamSlice.index : 0.5;
  return rect[axis] + rect[axis === 'x' ? 'w' : 'h'] * at;
}

const WARPED_AFFORDANCE = Symbol('warpedAffordance');
interface WarpFrames {
  original: Affordance;
  frames: Rect[];
  panes?: (Rect | undefined)[];
  shown?: ReadonlyMap<string, PlacedRect>;
  sticky?: ReadonlyMap<string, StickyInset>;
}
interface WarpedAffordance extends Affordance {
  [WARPED_AFFORDANCE]?: WarpFrames;
}

interface ContentPass {
  pass: Pass;
  pointer: LayoutPoint | undefined;
}

const WARP_CONTENT = Symbol('warpContent');
interface WarpContent extends LayoutResult<string> {
  [WARP_CONTENT]?: {
    base: LayoutResult<string>;
    /** The passes that deform content, each with the pointer it ran with. */
    chain: readonly ContentPass[];
    placements: LayoutResult<string>['placements'];
    overflow: Overflow | undefined;
  };
}

/** Placement proposals address the strategy's frame before warp moves its panes. */
export function unwarpedPlacement<TId extends string>(
  result: LayoutResult<TId>,
  id: TId,
): PlacedRect | undefined {
  const shown = result.placements.get(id);
  const frames = (result as WarpContent)[WARP_CONTENT];
  return shown && frames?.placements.get(id) === shown
    ? (frames.base.placements.get(id) ?? shown)
    : shown;
}

function outside(placements: ReadonlyMap<string, Rect>, container: Size): Required<Overflow> {
  const over = { w: 0, h: 0, left: 0, top: 0 };
  for (const rect of placements.values()) {
    over.w = Math.max(over.w, rect.x + rect.w - container.w);
    over.h = Math.max(over.h, rect.y + rect.h - container.h);
    over.left = Math.max(over.left, -rect.x);
    over.top = Math.max(over.top, -rect.y);
  }
  return over;
}

/** Whether a pass stated an overflow of its own rather than carrying its input's along. */
function reportsOverflow(from: LayoutResult<string>, to: LayoutResult<string>): boolean {
  if (!to.overflow || to.overflow === from.overflow) return false;
  const { w, h, left = 0, top = 0 } = to.overflow;
  const old = from.overflow;
  return (
    w !== (old?.w ?? 0) ||
    h !== (old?.h ?? 0) ||
    left !== (old?.left ?? 0) ||
    top !== (old?.top ?? 0)
  );
}

/** Keep the overflow `base` reported and include only reach deformed since. */
function deformedOverflow(
  base: LayoutResult<string>,
  content: LayoutResult<string>,
  container: Size,
): Overflow | undefined {
  const before = outside(base.placements, container);
  const after = outside(content.placements, container);
  const added = (edge: keyof Overflow) =>
    (base.overflow?.[edge] ?? 0) + Math.max(0, after[edge] - before[edge]);
  const w = added('w');
  const h = added('h');
  const left = added('left');
  const top = added('top');
  return w || h || left || top
    ? { w, h, ...(left > 0 ? { left } : {}), ...(top > 0 ? { top } : {}) }
    : undefined;
}

const warpComposition = new WeakMap<object, { base: object; passes: readonly Pass[] }>();

/**
 * `strategy` with `passes` run over its result, in order, as one strategy.
 *
 * ```ts
 * const hand = warp(stripStrategy, [bow(0.4), swell({ reach: 160, lift: 28 })]);
 * ```
 *
 * When the base declares a `configSpec`, the composed spec adds each pass's keys, so a typo in
 * a camera key is caught like any other. Gestures run the passes' inverses in
 * reverse, so `reduce` and `dispatchAffordance` reach the base strategy in the
 * space it laid out in.
 *
 * Throws a `WindeaseError` at composition time — not at gesture time — for a
 * pass that moves rects without supplying an inverse.
 *
 * @group Layout
 */
export function warp<TState, TMeta = unknown>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  suppliedPasses: readonly Pass[],
): LayoutStrategy<TState, string, TMeta> {
  const name = `warp(${[strategy.name, ...suppliedPasses.map((pass) => pass.name)].join(', ')})`;
  const inner = warpComposition.get(strategy);
  if (inner) strategy = inner.base as LayoutStrategy<TState, string, TMeta>;
  const passes = [...(inner?.passes ?? []), ...suppliedPasses];
  for (const pass of passes) {
    if (pass.moves && !pass.invert) {
      throw new WindeaseError(
        'pass-not-invertible',
        `Pass '${pass.name}' moves rects but supplies no inverse; warp(${strategy.name}) cannot run gestures through it`,
      );
    }
  }

  const configSpec =
    strategy.configSpec &&
    Object.assign({}, strategy.configSpec, ...passes.map((pass) => pass.configSpec));
  if (configSpec && strategy.configSpec) inheritSharedFlatFields(configSpec, strategy.configSpec);

  const allContent = passes.every((pass) => pass.affectsOverflow !== false);
  trace('layout', `${name}: composed over ${passes.length} pass(es)`);
  const float: SizedFloatHook<TState> | undefined = strategy.float;
  const drawnSize = float?.[FLOAT_DRAWN_SIZE] ?? itemSize;
  const floatFrames = float && new WeakMap<LayoutPoint, { id: string; flat: PlacedRect }>();

  const compose = (
    input: LayoutInput<TState>,
    seeFrame?: (placements: ReadonlyMap<string, PlacedRect>) => void,
    projectTravel = true,
  ): LayoutResult<string> => {
    const args: PassArgs = {
      items: input.items,
      container: input.container,
      state: input.state,
      options: input.options,
      ...(input.pointer ? { pointer: input.pointer } : {}),
    };
    const pointers = pointersFor(passes, input.pointer, args);
    const { pointer: _screen, preview, ...rest } = input;
    // A strategy with `cellAt` gets the preview cursor at the point `cellAt` would get.
    const cursorAt = (cursor: LayoutPoint) =>
      strategy.cellAt ? pointOnCell(cursor, args).point : invertPoint(passes, cursor, args);
    const inner = pointers[0];
    let result = strategy.layout({
      ...rest,
      ...(inner ? { pointer: inner } : {}),
      ...(preview ? { preview: { ...preview, cursor: cursorAt(preview.cursor) } } : {}),
    }) as LayoutResult<string>;
    const base = result;
    const inherited = (base as WarpContent)[WARP_CONTENT];
    const inheritedContent =
      inherited?.placements === base.placements && inherited.overflow === base.overflow
        ? inherited
        : undefined;
    seeFrame?.(base.placements);
    const splitsGridSeams = passes.some((pass) =>
      (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS]?.(args),
    );
    if (splitsGridSeams) result = splitGridSeams(result);
    passes.forEach((pass, i) => {
      const axis = (pass as Partial<SwellPass>)[SWELL_SPLIT_AXIS]?.({
        ...args,
        pointer: pointers[i],
      });
      if (axis) result = splitGridSeams(result, axis);
    });
    const unsplitIds = new Set(base.affordances.map(({ id }) => id));
    const frames = new Map<string, WarpFrames>(
      result.affordances.map((a) => [
        a.id,
        {
          original: unsplitIds.has(a.id) ? a : ((a as TrackBand)[FLAT_TRACK_SEAM] ?? a),
          frames: [a.rect],
          ...(a.childId !== undefined &&
          (a.kind === 'drag-xy' ||
            a.kind === 'drag-y' ||
            a.kind === 'drag-x' ||
            desktopResizeEdge(a)?.startsWith('s') ||
            desktopResizeEdge(a)?.length === 2)
            ? { panes: [result.placements.get(a.childId)] }
            : {}),
        },
      ]),
    );
    let moved = false;
    // The last result whose overflow was stated outright; reach grows from there.
    let stated = inheritedContent?.base ?? base;
    const replays = inheritedContent !== undefined || !allContent;
    passes.forEach((pass, i) => {
      const mapped = pass.apply(result, { ...args, pointer: pointers[i] });
      if (!replays && reportsOverflow(result, mapped)) stated = mapped;
      if (pass.moves && result !== mapped) moved = true;
      result = mapped;
      seeFrame?.(result.placements);
      for (const affordance of result.affordances) {
        const recorded = frames.get(affordance.id);
        recorded?.frames.push(affordance.rect);
        recorded?.panes?.push(
          affordance.childId === undefined ? undefined : result.placements.get(affordance.childId),
        );
      }
    });
    if (moved && frames.size > 0) {
      result = {
        ...result,
        affordances: result.affordances.map((a): WarpedAffordance => {
          const mapped = frames.get(a.id);
          return mapped?.frames.length === passes.length + 1
            ? {
                ...a,
                [WARPED_AFFORDANCE]: {
                  ...mapped,
                  ...(unscopedAffordanceId(a.id).startsWith(FLOATING_DRAG_PREFIX)
                    ? { shown: result.placements, sticky: result.sticky }
                    : {}),
                },
              }
            : a;
        }),
      };
    }
    if (floatFrames) {
      for (const [id, shown] of result.placements) {
        const flat = base.placements.get(id);
        if (flat) floatFrames.set(shown, { id, flat });
      }
    }
    if (!moved && !inheritedContent) return result;
    const flatBase = inheritedContent?.base ?? base;
    const chain: ContentPass[] = [...(inheritedContent?.chain ?? [])];
    passes.forEach((pass, i) => {
      if (pass.affectsOverflow !== false) chain.push({ pass, pointer: pointers[i] });
    });
    let content = replays ? flatBase : result;
    if (replays) {
      for (const { pass, pointer } of chain) {
        const next = pass.apply(content, { ...args, pointer });
        if (reportsOverflow(content, next)) stated = next;
        content = next;
      }
    }
    const overflow = deformedOverflow(stated, content, input.container);
    if (
      projectTravel &&
      strategy.dispatchAffordance === dispatchStrip &&
      passes.some(
        (pass) =>
          (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS]?.(args) ||
          (pass as Partial<SwellPass>)[SWELL_AXIS]?.(args) !== undefined,
      )
    ) {
      result = {
        ...result,
        affordances: result.affordances.map((drawn) => {
          const original = frames.get(drawn.id)?.original;
          const bounds = original?.bounds;
          const bury = original?.bury;
          if (!original || !bounds || !bury || !drawn.buryTravel) return drawn;
          const axis = bounds.orientation === 'horizontal' ? 'x' : 'y';
          const deltaKey = axis === 'x' ? 'dx' : 'dy';
          const extent = axis === 'x' ? 'w' : 'h';
          const center = (rect: Rect) => rect[axis] + rect[extent] / 2;
          const distance = (delta: number, fallback: number) => {
            if (!Number.isFinite(delta)) return fallback;
            if (!delta) return 0;
            const seam = projectStrip(input, original, drawn.id, {
              affordanceId: original.id,
              kind: 'drag',
              payload: { [deltaKey]: delta },
            });
            return seam ? Math.abs(center(seam.rect) - center(drawn.rect)) : fallback;
          };
          return {
            ...drawn,
            buryTravel: {
              min:
                bury.atMin === undefined
                  ? drawn.buryTravel.min
                  : distance(bounds.valueMin - bounds.valueNow, drawn.buryTravel.min),
              max:
                bury.atMax === undefined
                  ? drawn.buryTravel.max
                  : distance(bounds.valueMax - bounds.valueNow, drawn.buryTravel.max),
            },
          };
        }),
      };
    }
    const { overflow: _viewportOverflow, ...viewport } = result;
    const tagged: WarpContent = {
      ...viewport,
      ...(overflow ? { overflow } : {}),
      [WARP_CONTENT]: {
        base: flatBase,
        chain,
        placements: result.placements,
        overflow,
      },
    };
    return tagged;
  };

  const projectStrip = (
    input: Omit<LayoutInput<TState>, 'state'> & { state: TState | undefined },
    original: Affordance,
    drawnId: string,
    event: LayoutEvent,
  ): Affordance | undefined => {
    const writes = dispatchStrip({ ...input, affordance: original, event });
    if (!Array.isArray(writes) || !writes.length) return undefined;
    const patches = new Map<string, LayoutItem['placement']>(
      writes.map(({ id, patch }) => [id, patch]),
    );
    const items = input.items.map((item) => {
      const patch = patches.get(item.id);
      return patch ? withPlacement(item, patch) : item;
    });
    const state = (input.state ?? strategy.initialState?.(items, input.options)) as TState;
    const result = compose({ ...input, items, state }, undefined, false);
    return result.affordances.find(({ id }) => id === drawnId);
  };

  const correctStripResize = (
    screen: LayoutEvent,
    flat: LayoutEvent,
    input: Omit<LayoutInput<TState>, 'state'> & { state: TState | undefined },
    drawn: Affordance | undefined,
    frames: WarpFrames | undefined,
  ): LayoutEvent => {
    const screenPoint = screen.payload.point;
    if (
      strategy.dispatchAffordance !== dispatchStrip ||
      !drawn ||
      !frames ||
      (drawn.kind !== 'resize-x' && drawn.kind !== 'resize-y') ||
      !screenPoint ||
      screen.kind !== 'drag'
    )
      return flat;
    const axis = drawn.kind === 'resize-x' ? 'x' : 'y';
    const deltaKey = axis === 'x' ? 'dx' : 'dy';
    const { point: flatPoint, grabOffset: flatGrab } = flat.payload;
    if (!flatPoint) return flat;
    // The seam may lag the pointer, so measure from the seam and not the last move.
    const change = flatPoint[axis] - (flatGrab?.[axis] ?? 0) - seamCenter(frames.original, axis);
    if (!change) return flat;
    const child = input.items.find(({ id }) => id === drawn.childId);
    const changingDepth =
      axis === 'x' &&
      (child?.hints?.aspect !== undefined || child?.hints?.turn !== undefined) &&
      passes.some((pass) => (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS]?.(input));
    const crossSwell = passes.some(
      (pass: Pass & { [SWELL_AXIS]?: (args: PassArgs) => 'x' | 'y' | undefined }) => {
        const swellAxis = pass[SWELL_AXIS]?.(input);
        return swellAxis !== undefined && swellAxis !== axis;
      },
    );
    if (!changingDepth && !crossSwell) return flat;

    const target = screenPoint[axis] - (screen.payload.grabOffset?.[axis] ?? 0);
    const start = seamCenter(drawn, axis);
    if ((target - start) * change <= 0) return flat;

    const trialAt = (delta: number): LayoutEvent => {
      const { point } = flat.payload;
      return {
        ...flat,
        payload: {
          ...flat.payload,
          [deltaKey]: delta,
          ...(point ? { point: { ...point, [axis]: point[axis] + delta - change } } : {}),
        },
      };
    };
    const projectAt = (delta: number) => {
      const seam = projectStrip(input, frames.original, drawn.id, trialAt(delta));
      return seam ? seamCenter(seam, axis) : start;
    };

    // A resize can change the pane's depth and thus the scale of its seam.
    // Try placement proposals in the pure strip dispatcher before committing one.
    let best = change;
    let error = Infinity;
    let previous = { delta: 0, position: start };
    let delta = change;
    for (let trial = 0; trial < 8; trial++) {
      const position = projectAt(delta);
      const miss = Math.abs(target - position);
      if (miss < error) {
        best = delta;
        error = miss;
      }
      const travel = position - previous.position;
      if (miss <= 1e-5 || Math.abs(travel) <= 1e-8) break;
      const next = delta + ((target - position) * (delta - previous.delta)) / travel;
      if (!Number.isFinite(next) || next * change <= 0) break;
      previous = { delta, position };
      delta = next;
    }
    return trialAt(best);
  };

  // It seeds exactly when `strategy` does, which the type cannot follow.
  const composed: LayoutStrategyHooks<TState, string, TMeta> = {
    name,
    ...(configSpec ? { configSpec } : {}),
    ...(strategy.configConflicts ? { configConflicts: strategy.configConflicts } : {}),
    layout: (input) => compose(input) as LayoutResult<string, TMeta>,
  };

  if (strategy.initialState) {
    composed.initialState = (items, options) => strategy.initialState?.(items, options) as TState;
  }
  if (strategy.shownChildren) {
    composed.shownChildren = (input) => strategy.shownChildren?.(input);
  }
  if (strategy.limits) composed.limits = (input) => strategy.limits?.(input);
  if (float)
    composed.float = {
      ...float,
      place(input) {
        if (!input.container) return float.place(input);
        // A position hold carries the previously drawn frame itself. Its
        // top-left was projected at the frame's depth, even after reordering.
        const held = floatFrames?.get(input.at);
        if (input.incumbent && held?.id === input.id) {
          return float.place({ ...input, at: held.flat });
        }
        const args = {
          items: input.items ?? [],
          container: input.container,
          state: input.state,
          options: input.options,
        };
        const item = input.incumbent ?? input.incoming;
        const size = input.size ?? (item && drawnSize(item)) ?? undefined;
        const at = invertFloatPoint(passes, input.at, args, size, input.id);
        return float.place({ ...input, at });
      },
    };
  const contains = (rect: Rect, at: LayoutPoint) =>
    at.x >= rect.x && at.x < rect.x + rect.w && at.y >= rect.y && at.y < rect.y + rect.h;

  /** A point outside every pane, carried through the drawn grid row it is in. The space
   *  drawn between two rows belongs to the row before it, as a grid's own gap does. */
  const gridRowPoint = (
    point: LayoutPoint,
    args: PassArgs,
  ): { at: LayoutPoint; between: boolean } | undefined => {
    if (
      strategy.cellAt !== gridStrategy.cellAt ||
      !passes.some((pass) => (pass as Partial<TiltPass>)[SPLIT_GRID_SEAMS]?.(args))
    )
      return;
    const { x, y } = gridGeometry(args.items, args.container, args.options as GridConfig);
    const pointers = pointersFor(passes, args.pointer, args);
    let above: Rect[] | undefined;
    for (let row = 0; row < y.count; row++) {
      const flat = {
        x: x.start(0),
        y: y.start(row),
        w: x.length(0, x.count),
        h: y.size(row),
        z: 0,
      };
      const id = 'row';
      let result: LayoutResult<string> = { placements: new Map([[id, flat]]), affordances: [] };
      const frames: Rect[] = [flat];
      for (const [index, pass] of passes.entries()) {
        result = pass.apply(result, { ...args, pointer: pointers[index] });
        const rect = result.placements.get(id);
        if (!rect) break;
        frames.push(rect);
      }
      const shown = result.placements.get(id);
      if (!shown || frames.length !== passes.length + 1) continue;
      const last = above?.at(-1);
      if (above && last && point.y >= last.y + last.h && point.y < shown.y) {
        const at = invertPoint(passes, point, args, above);
        return { at: { x: at.x, y: Math.min(at.y, flat.y - 1e-6) }, between: true };
      }
      if (point.y >= shown.y && point.y < shown.y + shown.h) {
        return { at: invertPoint(passes, point, args, frames), between: false };
      }
      above = frames;
    }
  };

  const pointOnCell = (point: LayoutPoint, args: PassArgs) => {
    if (!passes.some((pass) => pass.invertAffordance))
      return { point: invertPoint(passes, point, args), missedPane: false };
    const frames: ReadonlyMap<string, PlacedRect>[] = [];
    const state = (
      args.state === undefined ? strategy.initialState?.(args.items, args.options) : args.state
    ) as TState;
    const result = compose(
      {
        items: args.items,
        container: args.container,
        state,
        options: args.options,
        ...(args.pointer ? { pointer: args.pointer } : {}),
      },
      (placements) => frames.push(placements),
      false,
    );
    let hit: { id: string; z: number } | undefined;
    for (const { id } of args.items) {
      const rect = result.placements.get(id);
      if (rect && contains(rect, point) && (!hit || Math.round(rect.z) >= hit.z))
        hit = { id, z: Math.round(rect.z) };
    }
    const hitFrames = hit && frames.map((frame) => frame.get(hit.id));
    const row = hit ? undefined : gridRowPoint(point, args);
    const innerPoint =
      row?.at ??
      invertPoint(
        passes,
        point,
        args,
        hitFrames?.every((rect) => rect !== undefined) ? hitFrames : undefined,
      );
    // A globally inverted point can land inside a flat pane even though the
    // pointer missed it on screen. Preserve the empty-cell fallback only
    // when the inverse is outside every drawn pane's original frame.
    const missedPane =
      !hit &&
      !row?.between &&
      [...(frames[0]?.values() ?? [])].some((rect) => contains(rect, innerPoint));
    return { point: innerPoint, missedPane };
  };

  Object.assign(
    composed,
    forwardInner<TState, TState>(
      strategy,
      {
        event: (e, { items, container, state, options, affordance }) => {
          const mapped = (affordance as WarpedAffordance | undefined)?.[WARPED_AFFORDANCE];
          const event = mapped ? { ...e, affordanceId: mapped.original.id } : e;
          const input = {
            items,
            container,
            state,
            options,
            ...(e.layoutPointer ? { pointer: e.layoutPointer } : {}),
          };
          const flat = invertEvent(passes, event, input, mapped, affordance);
          const point = e.payload.rawPoint ?? e.payload.point;
          if (mapped?.shown && point && !(FLOAT_FILL_TARGET in flat.payload)) {
            let target: { id: string; rank: number } | undefined;
            const viewport = e.layoutViewport;
            for (const item of items) {
              if (isFloating(item)) continue;
              const rect = mapped.shown.get(item.id);
              if (!rect) continue;
              const inset = mapped.sticky?.get(item.id);
              const shown = viewport ? stuckRect(rect, inset, viewport) : rect;
              const filledPane = mapped.panes?.at(-1);
              const inFilledFrame =
                !viewport &&
                inset &&
                filledPane &&
                rect.x === filledPane.x &&
                rect.y === filledPane.y &&
                rect.w === filledPane.w &&
                rect.h === filledPane.h;
              const hit = inFilledFrame ? (e.payload.point ?? point) : point;
              const rank = Math.round(shown.z);
              if (contains(shown, hit) && (!target || rank >= target.rank)) {
                target = { id: item.id, rank };
              }
            }
            const payload = { ...flat.payload, [FLOAT_FILL_TARGET]: target?.id ?? null };
            const childId = mapped.original.childId;
            if (options.snap === 'fill' && passes.some((pass) => INVERT_FLOAT_GRAB in pass)) {
              const item = items.find(({ id }) => id === childId);
              const frame = mapped.panes?.at(-1);
              const previous = e.payload.point;
              const ratio =
                e.payload.grabRatio ??
                (frame && previous && frame.w > 0 && frame.h > 0
                  ? {
                      x: (previous.x - (e.payload.dx ?? 0) - frame.x) / frame.w,
                      y: (previous.y - (e.payload.dy ?? 0) - frame.y) / frame.h,
                    }
                  : undefined);
              if (item && ratio) {
                payload.grabRatio = ratio;
                payload.rawPoint = invertFloatPoint(
                  passes,
                  point,
                  input,
                  floatingSize(item),
                  item.id,
                  ratio,
                );
              }
            }
            return { ...flat, payload };
          }
          return correctStripResize(e, flat, input, affordance, mapped);
        },
        affordance: (affordance: WarpedAffordance) =>
          affordance[WARPED_AFFORDANCE]?.original ?? affordance,
      },
      ['cellAt'],
    ),
  );

  const cellAt = strategy.cellAt;
  if (cellAt) {
    composed.cellAt = (input) => {
      const { point, missedPane } = pointOnCell(input.point, { ...input, state: input.state });
      const pointer = pointersFor(passes, input.pointer, { ...input, state: input.state })[0];
      const { pointer: _viewportPointer, ...rest } = input;
      const cell = cellAt.call(strategy, { ...rest, point, ...(pointer ? { pointer } : {}) });
      return missedPane && cell !== null ? undefined : cell;
    };
  }

  warpComposition.set(composed, { base: strategy, passes });
  return withInnerStrategy(composed as LayoutStrategy<TState, string, TMeta>, strategy, 'shared');
}
