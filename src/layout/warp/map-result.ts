/** Result plumbing: a result's rects, seams, sticky insets, and channels carried through a pass. */

import type {
  Affordance,
  LayoutResult,
  PlacedRect,
  Rect,
  StickyInset,
} from '../../layout-types.js';
import type { LayoutPoint } from '../../space.js';
import { isTraceEnabled, trace } from '../../trace.js';
import { mapChannelRects, readChannelRect } from '../channel-rects.js';
import {
  AFFORDANCE_FIELDS,
  carryFields,
  copyWithLazyBounds,
  type Handlers,
  RESULT_FIELDS,
} from '../frame-fields.js';
import {
  GRID_BAND_AFTER,
  GRID_BAND_BEFORE,
  GRID_SEAM_BANDS,
  GRID_SEAM_NEIGHBORS,
  type GridSeam,
  type GridSeamBand,
} from '../grid/seams.js';
import { copyStickyTracks, setStickyTrack, stickyTrack } from '../sticky-track.js';
import { REVEAL_ANCHOR, type RevealAffordance } from '../strip/handles.js';
import { FLAT_TRACK_SEAM, type TrackBand } from './pass.js';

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

export const passChannelCollisions = new WeakMap<LayoutResult<string>, Set<string>>();

export function notePassChannelCollisions(
  result: LayoutResult<string>,
  emitted: ReadonlyMap<string, Record<string, number>>,
): LayoutResult<string> {
  if (!result.channelRects?.length || !emitted.size || !isTraceEnabled('layout')) return result;
  const declared = new Set(result.channelRects.flatMap(({ x, y, w, h }) => [x, y, w, h]));
  const collisions = new Set<string>();
  for (const values of emitted.values()) {
    for (const key of Object.keys(values)) {
      if (declared.has(key)) collisions.add(key);
    }
  }
  if (collisions.size) passChannelCollisions.set(result, collisions);
  return result;
}

export function frameScale(from: number, to: number): number {
  return from > 0 ? to / from : 1;
}

/** A zero-length axis has no ratio, so the mapping supplies its local scale. */
const collapsedScales = { w: new WeakMap<Rect, number>(), h: new WeakMap<Rect, number>() };

function mappedScale(from: Rect, to: Rect, extent: 'w' | 'h'): number {
  return from[extent] > 0
    ? frameScale(from[extent], to[extent])
    : (collapsedScales[extent].get(to) ?? 1);
}

/** Carry a point by the same relative coordinates between two drawn frames. */
function pointInFrame(point: LayoutPoint, from: Rect, to: Rect): LayoutPoint {
  return {
    x: to.x + (point.x - from.x) * mappedScale(from, to, 'w'),
    y: to.y + (point.y - from.y) * mappedScale(from, to, 'h'),
  };
}

/** Carry a rectangle by the same relative coordinates between two drawn frames. */
function rectInFrame(rect: Rect, from: Rect, to: Rect): Rect {
  const drawn = {
    ...pointInFrame(rect, from, to),
    w: rect.w * mappedScale(from, to, 'w'),
    h: rect.h * mappedScale(from, to, 'h'),
    z: to.z,
  };
  if (rect.w === 0) collapsedScales.w.set(drawn, mappedScale(from, to, 'w'));
  if (rect.h === 0) collapsedScales.h.set(drawn, mappedScale(from, to, 'h'));
  return drawn;
}

type RectMapping = (
  rect: PlacedRect,
  id: string,
) => {
  rect: PlacedRect;
  channels?: Record<string, number>;
  collapsedScale?: number;
};

function mapBuryTravel(affordance: Affordance, map: RectMapping): Affordance['buryTravel'] {
  if (!affordance.bury) return undefined;
  const { bounds, rect, id } = affordance;
  if (!bounds) return undefined;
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

export function invertInFrame(point: LayoutPoint, original: Rect, shown: Rect): LayoutPoint {
  return pointInFrame(point, shown, original);
}

/** Owner used to draw a seam in this pass, keyed by its exact output frame. */
export const seamOwners = new WeakMap<Rect, { flat: Rect; drawn: Rect }>();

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
  resizePlan: kept,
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
export function mapResult(
  result: LayoutResult<string>,
  map: RectMapping,
  attachChannelsToPanes = false,
  rememberSeamOwners = false,
): LayoutResult<string> {
  const placements = new Map<string, PlacedRect>();
  const emitted = new Map<string, Record<string, number>>();
  for (const [id, rect] of result.placements) {
    const next = map(rect, id);
    const placed = result.sticky?.has(id) ? { ...next.rect, z: rect.z } : next.rect;
    if (next.collapsedScale !== undefined) {
      if (rect.w === 0) collapsedScales.w.set(placed, next.collapsedScale);
      if (rect.h === 0) collapsedScales.h.set(placed, next.collapsedScale);
    }
    placements.set(id, placed);
    if (next.channels) emitted.set(id, next.channels);
  }
  const sticky = result.sticky && mappedSticky(result.sticky, result.placements, placements);
  const paneMap = (rect: PlacedRect, original: Rect, shown: Rect): PlacedRect => ({
    ...rect,
    ...pointInFrame(rect, original, shown),
    w: rect.w * mappedScale(original, shown, 'w'),
    h: rect.h * mappedScale(original, shown, 'h'),
    z: shown.z + (rect.z - original.z),
  });
  const bandSides = [GRID_BAND_BEFORE, GRID_BAND_AFTER] as const;
  const affordances = result.affordances.map((affordance: GridSeam & RevealAffordance) => {
    const { childId, rect: at, id } = affordance;
    const child = affordance[REVEAL_ANCHOR] ?? childId;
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
      const next = copyStickyTracks(inset, { ...inset });
      const old = owner === undefined ? undefined : result.placements.get(owner);
      const pane = owner === undefined ? undefined : placements.get(owner);
      const paneInset = owner === undefined ? undefined : sticky?.insets.get(owner);
      for (const axis of ['x', 'y'] as const) {
        const start = inset[axis];
        if (start === undefined) continue;
        const identity = stickyTrack(inset, axis);
        const track = identity?.index ?? start;
        if (!identity) setStickyTrack(next, axis, track, false);
        const trailing = inset[axis === 'x' ? 'trailingX' : 'trailingY'] === true;
        const extent = axis === 'x' ? 'w' : 'h';
        const held = paneInset?.[axis];
        if (old && pane && held !== undefined) {
          next[axis] =
            held +
            (trailing ? pane[axis] + pane[extent] - to[axis] - to[extent] : to[axis] - pane[axis]);
          continue;
        }
        const group = stickyGroupAt(sticky?.groups[axis] ?? [], track, from, axis, trailing);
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
    const bandOwner = (band: GridSeamBand, inset: StickyInset | undefined) => {
      const before = band[GRID_BAND_BEFORE];
      const after = band[GRID_BAND_AFTER];
      if (!before || !after || !inset) return before ?? after;
      const frozenBefore = result.sticky?.get(before);
      const frozenAfter = result.sticky?.get(after);
      const heldBefore = inset[axis] !== undefined && frozenBefore?.[axis] !== undefined;
      const heldAfter = inset[axis] !== undefined && frozenAfter?.[axis] !== undefined;
      if (heldBefore !== heldAfter) return heldBefore ? before : after;
      if (
        inset[cross] !== undefined &&
        frozenBefore?.[cross] === undefined &&
        frozenAfter?.[cross] !== undefined
      )
        return after;
      return before;
    };
    const bandAt = (from: GridSeamBand, neighbor: string | undefined): GridSeamBand => {
      const inset = from.sticky ?? affordance.sticky;
      const moved = project(from, id).rect;
      const old = neighbor === undefined ? undefined : result.placements.get(neighbor);
      const pane = neighbor === undefined ? undefined : placements.get(neighbor);
      const edge = old && pane ? paneMap(from, old, pane) : moved;
      let start = Infinity;
      let end = -Infinity;
      const frozenCross =
        neighbor !== undefined &&
        inset?.[cross] !== undefined &&
        result.sticky?.get(neighbor)?.[cross] !== undefined;
      for (const side of bandSides) {
        const id = from[side];
        if (id === undefined || (frozenCross && result.sticky?.get(id)?.[cross] === undefined))
          continue;
        const flat = result.placements.get(id);
        const drawn = placements.get(id);
        if (!flat || !drawn) continue;
        const span = paneSpan(from, flat, drawn, cross, size);
        if (span.size < 0) continue;
        start = Math.min(start, span.start);
        end = Math.max(end, span.start + span.size);
      }
      const shown = {
        ...edge,
        [cross]: start <= end ? start : moved[cross],
        [size]: start <= end ? end - start : moved[size],
        z: moved.z,
      };
      const next = insetFor(from, shown, inset, neighbor);
      return { ...from, ...shown, ...(next ? { sticky: next } : {}) };
    };
    const bands = affordance[GRID_SEAM_BANDS]?.map((band) =>
      bandAt(band, bandOwner(band, band.sticky ?? affordance.sticky)),
    );
    const split = (affordance as Partial<TrackBand>)[FLAT_TRACK_SEAM] !== undefined;
    if (split) {
      const owner = bandOwner(at, affordance.sticky);
      const { sticky: inset, ...rect } = bandAt(at, owner);
      const seam = warpSeam(affordance, { rect, inset, bands, reach });
      if (rememberSeamOwners && owner !== undefined) {
        const flat = result.placements.get(owner);
        const drawn = placements.get(owner);
        if (flat && drawn) seamOwners.set(seam.rect, { flat, drawn });
      }
      return seam;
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
    const seam = warpSeam(affordance, { rect, inset, bands, reach });
    if (rememberSeamOwners && oldPane && pane && affordance.kind.startsWith('resize-')) {
      seamOwners.set(seam.rect, { flat: oldPane, drawn: pane });
    }
    return seam;
  });
  const ownerKey = (key: string, { x, y, w, h }: Rect) => `${key},${x},${y},${w},${h}`;
  const channelOwners = new Map<string, string | null>();
  if (attachChannelsToPanes && result.channelRects) {
    for (const id of result.placements.keys()) {
      const values = result.channels?.get(id);
      if (!values) continue;
      for (const keys of result.channelRects) {
        if (typeof keys.enclosing !== 'object' || keys.enclosing.owners) continue;
        const frame = readChannelRect(values, keys);
        if (!frame) continue;
        const key = ownerKey(keys.x, frame);
        channelOwners.set(key, channelOwners.has(key) ? null : id);
      }
    }
  }
  const channels = mapChannelRects(result, (rect, id, frame, keys) => {
    if (frame) return rectInFrame(rect, frame.from, frame.to);
    const paneId =
      typeof keys.enclosing !== 'object'
        ? undefined
        : result.placements.has(id)
          ? id
          : keys.enclosing.owners
            ? keys.enclosing.owners.get(id)
            : channelOwners.get(ownerKey(keys.x, rect));
    if (paneId === null) trace('layout', `channelRects: ambiguous pane for ${id}.${keys.x}`);
    const pane =
      attachChannelsToPanes && paneId !== undefined && paneId !== null
        ? result.placements.get(paneId)
        : undefined;
    if (pane && paneId !== undefined && paneId !== null)
      return rectInFrame(rect, pane, placements.get(paneId)!);
    const mapped = map(rect, id);
    if (mapped.collapsedScale !== undefined) {
      if (rect.w === 0) collapsedScales.w.set(mapped.rect, mapped.collapsedScale);
      if (rect.h === 0) collapsedScales.h.set(mapped.rect, mapped.collapsedScale);
    }
    return mapped.rect;
  });
  const mapped = carryFields(result, RESULT_FIELDS, warpedResult, {
    placements,
    affordances,
    insets: sticky?.insets,
    channels: emitted.size > 0 ? mergeChannels(channels, emitted) : channels,
  });
  return notePassChannelCollisions(mapped, emitted);
}

/** The pane bordering this band, preferring a frozen cell when the seam sticks. */
function paneSpan(from: Rect, before: Rect, after: Rect, axis: 'x' | 'y', extent: 'w' | 'h') {
  const low = Math.max(from[axis], before[axis]);
  const high = Math.min(from[axis] + from[extent], before[axis] + before[extent]);
  const scale = mappedScale(before, after, extent);
  return { start: after[axis] + (low - before[axis]) * scale, size: (high - low) * scale };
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
    const scale = mappedScale(old, next, extent);
    start = Math.min(start, next[cross] + (lo - old[cross]) * scale);
    end = Math.max(end, next[cross] + (hi - old[cross]) * scale);
  }
  return start <= end
    ? { start, size: end - start }
    : { start: mapped[cross], size: mapped[extent] };
}

interface StickyGroup {
  track: number;
  start: number;
  mappedStart: number;
  flatEdge: number;
  drawnEdge: number;
  logical: boolean;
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
  track: number,
  rect: Rect,
  axis: 'x' | 'y',
  trailing: boolean,
): StickyGroup | undefined {
  const cross = axis === 'x' ? 'y' : 'x';
  const extent = cross === 'x' ? 'w' : 'h';
  let best: StickyGroup | undefined;
  let bestOverlap = 0;
  for (const group of groups) {
    if (group.trailing !== trailing || group.track > track || (best && group.track < best.track))
      continue;
    const overlap =
      Math.min(rect[cross] + rect[extent], group.crossEnd) -
      Math.max(rect[cross], group.crossStart);
    if (overlap <= 0) continue;
    if (
      !best ||
      group.track > best.track ||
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
function stickyShift(
  group: StickyGroup | undefined,
  start: number,
  extent: number,
  flatEdge: number,
  drawnEdge: number,
): number {
  if (!group) return 0;
  const advance = start - group.start;
  if (group.logical && !group.borrowed && Math.abs(flatEdge - group.flatEdge - advance) < 1e-9)
    return group.mappedStart - start + drawnEdge - group.drawnEdge;
  const passed = group.logical || overGroup(group, start, extent) ? advance : group.extent;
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
  const insets = new Map<string, StickyInset>(
    Array.from(original, ([id, inset]) => [id, copyStickyTracks(inset, { ...inset })]),
  );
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
        const track = stickyTrack(inset, axis)?.index ?? start;
        const ids = byStart.get(track) ?? [];
        ids.push(id);
        byStart.set(track, ids);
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
      for (const [track, ids] of [...byStart].sort(([a], [b]) => a - b)) {
        const own: (StickyGroup | undefined)[] = new Array(latest.length).fill(undefined);
        for (const id of ids) {
          const rect = before.get(id)!;
          const inset = insets.get(id)!;
          const start = inset[axis]!;
          const first = lanes.get(rect[cross])!;
          const end = lanes.get(rect[cross] + rect[crossExtent])!;
          const drawn = after.get(id)!;
          const flatEdge = trailing ? -rect[axis] - rect[extent] : rect[axis];
          const drawnEdge = trailing ? -drawn[axis] - drawn[extent] : drawn[axis];
          let shift = -Infinity;
          for (let lane = first; lane < end; lane++) {
            shift = Math.max(
              shift,
              stickyShift(latest[lane], start, rect[extent], flatEdge, drawnEdge),
            );
          }
          const group: StickyGroup = {
            track,
            start,
            mappedStart: start + (end > first ? shift : 0),
            flatEdge,
            drawnEdge,
            logical: stickyTrack(inset, axis)?.logical === true,
            scale: mappedScale(rect, drawn, extent),
            extent: rect[extent],
            trailing,
            borrowed: false,
            crossStart: rect[cross],
            crossEnd: rect[cross] + rect[crossExtent],
          };
          inset[axis] = group.mappedStart;
          if (!stickyTrack(inset, axis)) setStickyTrack(inset, axis, track, false);
          groups[axis].push(group);
          for (let lane = first; lane < end; lane++) {
            const prior = own[lane];
            if (
              !prior ||
              prior.mappedStart + prior.extent * prior.scale <
                group.mappedStart + group.extent * group.scale
            )
              own[lane] = group;
          }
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
          if (!source || (last && overGroup(last, source.start, source.extent))) {
            run = undefined;
            continue;
          }
          const mappedStart =
            source.start +
            stickyShift(last, source.start, source.extent, source.flatEdge, source.drawnEdge);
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

export function splitGridSeams(
  result: LayoutResult<string>,
  axis: 'x' | 'y' = 'x',
): LayoutResult<string> {
  if (
    !result.affordances.some(
      (a: GridSeam) => a.kind === `resize-${axis}` && a[GRID_SEAM_BANDS]?.length,
    )
  )
    return result;
  return {
    ...result,
    affordances: result.affordances.flatMap((affordance: GridSeam): Affordance[] => {
      const bands = affordance[GRID_SEAM_BANDS];
      if (!bands?.length || affordance.kind !== `resize-${axis}`) return [affordance];
      return bands.map(
        ({ sticky, ...rect }, row): TrackBand =>
          Object.assign(copyWithLazyBounds(affordance, undefined, GRID_SEAM_BANDS), {
            id: `${affordance.id}:${axis === 'x' ? 'row' : 'col'}-${row}`,
            rect: { ...rect, z: affordance.rect.z },
            keyboardGroup: affordance.keyboardGroup ?? affordance.id,
            ...(sticky ? { sticky } : {}),
            [FLAT_TRACK_SEAM]: affordance,
          }),
      );
    }),
  };
}
