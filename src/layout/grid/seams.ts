import type { Affordance, LayoutEvent, Rect, StickyInset } from '../../layout-types.js';
import { type Axis, usedCols } from './axis.js';
import type { GridConfig, TrackSize } from './config.js';
import type { GridGeometry } from './geometry.js';
import { listedTracks, MIN_TRACK, type Track, toTrackSize } from './tracks.js';

function seamCenter(axis: Axis, i: number): number {
  const end = axis.start(i) + axis.size(i);
  return i < axis.count - 1 ? (end + axis.start(i + 1)) / 2 : end;
}

/** The first projection toward a limit that still shows every current row. */
function visibleLimit(project: (size: number) => Axis, now: number, limit: number, count: number) {
  if (project(limit).count >= count) return limit;
  let kept = now;
  let lost = limit;
  for (let i = 0; i < 48 && Math.abs(kept - lost) > 1e-7; i++) {
    const at = (kept + lost) / 2;
    if (project(at).count >= count) kept = at;
    else lost = at;
  }
  // Remove fitting tolerance at a whole-pixel boundary when that pixel fits.
  const rounded = limit < now ? Math.ceil(kept) : Math.floor(kept);
  return Math.abs(rounded - kept) < 1e-6 && project(rounded).count >= count ? rounded : kept;
}

/** Extents immediately before and after each change of the visible row prefix. */
function visibilityStops(
  project: (extent: number) => Axis,
  min: number,
  atMin: Axis,
  max: number,
  atMax: Axis,
  wholePixels = false,
): number[] | undefined {
  if (atMin.count === atMax.count) return undefined;
  const stops: number[] = [];
  let start = min;
  let count = atMin.count;
  while (count !== atMax.count) {
    let kept = start;
    let changed = max;
    let nextCount = atMax.count;
    while (changed - kept > 1e-7) {
      const middle = kept + (changed - kept) / 2;
      if (middle === kept || middle === changed) break;
      const visible = project(middle).count;
      if (visible === count) kept = middle;
      else {
        changed = middle;
        nextCount = visible;
      }
    }
    stops.push(
      wholePixels ? Math.max(min, Math.floor(kept)) : kept,
      wholePixels ? Math.min(max, Math.ceil(changed)) : changed,
    );
    start = changed;
    count = nextCount;
  }
  return stops;
}

/**
 * What the seam after track `i` moves and how far. A pixel track resizes on
 * its own, the tracks past it shifting; a share track trades with a share
 * track after it. A share before a pixel track, or the last track when it is a
 * share, has no seam: nothing it could trade with keeps the seam under the
 * pointer.
 */
function seamAt(
  geom: GridGeometry,
  axis: 'cols' | 'rows',
  i: number,
  cfg: GridConfig,
):
  | {
      pair: boolean;
      track: number;
      now: number;
      min: number;
      max: number;
      center: number;
      positionUnits: boolean;
      stops: number[] | undefined;
      project(extent: number, cross?: (columns: Axis) => void): Axis;
      resize(extent: number): Track[];
    }
  | undefined {
  const tracks = axis === 'cols' ? geom.colTracks : geom.rowTracks;
  const along = axis === 'cols' ? geom.x : geom.y;
  const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
  const track = tracks?.[i];
  if (!tracks || !track || held?.[i] !== undefined) return undefined;
  const now = along.size(i);
  const center = seamCenter(along, i);
  const alignment = axis === 'cols' ? cfg.justify : cfg.align;
  const used = axis === 'cols' ? usedCols(geom.cells) : along.count;
  const floor = axis === 'cols' ? geom.floorW : geom.floorH;
  function reachable(
    range: Omit<NonNullable<ReturnType<typeof seamAt>>, 'center' | 'positionUnits' | 'stops'>,
    atMin: Axis,
    atMax: Axis,
  ): ReturnType<typeof seamAt> {
    const { min, max, project } = range;
    const stops =
      axis === 'rows' ? visibilityStops(project, min, atMin, max, atMax, !range.pair) : undefined;
    const moves = (projected: Axis) => Math.abs(seamCenter(projected, i) - center) > 1e-9;
    const movesAtMin = moves(atMin);
    const movesAtMax = moves(atMax);
    if (!movesAtMin && !movesAtMax && !stops?.some((extent) => moves(project(extent)))) {
      return undefined;
    }
    const plateau = (!movesAtMin && min < range.now) || (!movesAtMax && max > range.now);
    return {
      ...range,
      center,
      positionUnits:
        plateau || stops !== undefined || (alignment !== undefined && alignment !== 'start'),
      stops,
    };
  }
  if ('px' in track) {
    const usable = axis === 'cols' ? geom.usableW : geom.usableH;
    let changing = i;
    const slack = usable - along.length(0, used);
    if (alignment === 'end' && slack >= -1e-9) {
      const next = tracks[i + 1];
      if (
        i + 1 < used &&
        next &&
        'px' in next &&
        held?.[i + 1] === undefined &&
        !tracks.some(
          (size, index) => index < used && 'share' in size && held?.[index] === undefined,
        )
      ) {
        changing = i + 1;
      }
    }
    const width = along.size(changing);
    const resize = (extent: number) => {
      const next = tracks.slice();
      next[changing] = { px: extent };
      return next;
    };
    const project = (extent: number, cross?: (columns: Axis) => void) =>
      geom.projectTracks(axis, resize(extent), cross);
    const occupied = along.bounds(0, used);
    const frameStart = Math.min(cfg.padding ?? 0, occupied.start);
    const frameEnd = Math.max((cfg.padding ?? 0) + usable, occupied.end);
    const overflow = (projected: Axis) => {
      if (cfg.overflowMode === 'scroll') return 0;
      const bounds = projected.bounds(0, axis === 'rows' ? projected.count : used);
      return Math.max(0, frameStart - bounds.start, bounds.end - frameEnd);
    };
    const limited = (limit: number) => {
      const extent =
        axis === 'rows' && cfg.overflowMode === 'unplaced'
          ? visibleLimit(project, width, limit, along.count)
          : limit;
      let projected = project(extent);
      const excess = overflow(projected);
      if (excess <= 1e-9) return { extent, projected };
      // A moving edge usually changes one pixel per pixel of track extent.
      const corrected = extent - Math.sign(extent - width) * excess;
      if (corrected >= Math.min(extent, width) && corrected <= Math.max(extent, width)) {
        const trial = project(corrected);
        if (overflow(trial) <= 1e-9 && (trial.count >= along.count || axis === 'cols')) {
          return { extent: corrected, projected: trial };
        }
      }
      const preservesFit = (trial: Axis) =>
        overflow(trial) <= 1e-9 &&
        (axis !== 'rows' || cfg.overflowMode !== 'unplaced' || trial.count >= along.count);
      let kept = width;
      let lost = extent;
      for (let attempt = 0; attempt < 48 && Math.abs(kept - lost) > 1e-7; attempt++) {
        const candidate = kept + (lost - kept) / 2;
        if (preservesFit(project(candidate))) kept = candidate;
        else lost = candidate;
      }
      const rounded = Math.round(kept);
      if (Math.abs(rounded - kept) < 1e-6 && preservesFit(project(rounded))) kept = rounded;
      projected = project(kept);
      return { extent: kept, projected };
    };
    const { extent: min, projected: atMin } =
      width < MIN_TRACK ? { extent: MIN_TRACK, projected: project(MIN_TRACK) } : limited(MIN_TRACK);
    const { extent: max, projected: atMax } = limited(Math.max(width, usable));
    if (max < min) return undefined;
    return reachable(
      { pair: false, track: changing, now: width, min, max, project, resize },
      atMin,
      atMax,
    );
  }
  const next = tracks[i + 1];
  if (!next || !('share' in next) || held?.[i + 1] !== undefined) return undefined;
  const combined = now + along.size(i + 1);
  const minimum = Math.max(MIN_TRACK, floor);
  const minimumExtent = minimum;
  const maximumExtent = combined - minimum;
  if (maximumExtent - minimumExtent <= 1e-9) return undefined;
  let unit = Number.POSITIVE_INFINITY;
  for (const [index, size] of tracks.entries()) {
    if ('share' in size && held?.[index] === undefined) {
      unit = Math.min(unit, along.size(index) / size.share);
    }
  }
  if (!Number.isFinite(unit) || unit <= 0) return undefined;
  const resize = (extent: number) => {
    if (Math.abs(extent - now) <= 1e-9) return tracks;
    const changed = tracks.slice();
    changed[i] = { share: extent / unit };
    changed[i + 1] = { share: (combined - extent) / unit };
    return changed;
  };
  const project = (extent: number, cross?: (columns: Axis) => void) =>
    geom.projectTracks(axis, resize(extent), cross);
  const limited = (extent: number) =>
    axis === 'rows' && cfg.overflowMode === 'unplaced'
      ? visibleLimit(project, now, extent, along.count)
      : extent;
  const min = Math.max(minimum, limited(minimumExtent));
  const max = limited(maximumExtent);
  if (min > max) return undefined;
  const atMin = project(min);
  const atMax = project(max);
  return reachable({ pair: true, track: i, now, min, max, project, resize }, atMin, atMax);
}

/** The flat bands a perspective pass can project separately. */
export const GRID_SEAM_BANDS = Symbol('gridSeamBands');
export const GRID_SEAM_NEIGHBORS = Symbol('gridSeamNeighbors');
export const GRID_BAND_BEFORE = Symbol('gridBandBefore');
export const GRID_BAND_AFTER = Symbol('gridBandAfter');
export interface GridSeamBand extends Rect {
  [GRID_BAND_BEFORE]?: string;
  [GRID_BAND_AFTER]?: string;
  sticky?: StickyInset;
}

export interface GridSeam extends Affordance {
  [GRID_SEAM_BANDS]?: GridSeamBand[];
  [GRID_SEAM_NEIGHBORS]?: string[];
}

/** The seams of a tracked axis, one after each track that has one. */
export function trackSeams(
  geom: GridGeometry,
  axis: 'cols' | 'rows',
  cfg: GridConfig,
): Affordance[] {
  const tracks = (axis === 'cols' ? geom.colTracks : geom.rowTracks) ?? [];
  const across = axis === 'cols' ? geom.y : geom.x;
  const holding: string[][] = tracks.map(() => []);
  for (const [id, cell] of geom.cells) {
    const from = axis === 'cols' ? cell.col : cell.row;
    const n = axis === 'cols' ? cell.cols : cell.rows;
    for (let k = from; k < from + n && k < holding.length; k++) holding[k]?.push(id);
  }
  const along = axis === 'cols' ? geom.x : geom.y;
  const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
  const alignment = axis === 'cols' ? cfg.justify : cfg.align;
  const endAligned = alignment === 'end';
  const used = axis === 'cols' ? usedCols(geom.cells) : along.count;
  const pixelOnly = tracks
    .slice(0, used)
    .every((track, index) => 'px' in track || held?.[index] !== undefined);
  const crossBounds = across.bounds(0, across.count);
  const lo = crossBounds.start;
  const extent = Math.max(0, crossBounds.end - lo);
  const out: GridSeam[] = [];
  for (let i = 0; i < tracks.length; i++) {
    const seam = seamAt(geom, axis, i, cfg);
    if (!seam) continue;
    let crossAtMin = across;
    let crossAtMax = across;
    const atMin = seam.project(seam.min, (columns) => {
      crossAtMin = columns;
    });
    const atMax = seam.project(seam.max, (columns) => {
      crossAtMax = columns;
    });
    const midpoint =
      seam.pair && (cfg.gap ?? 0) < 0 ? seam.project((seam.min + seam.max) / 2) : undefined;
    const intermediate = seam.stops?.map((extent) => {
      let cross = across;
      const projected = seam.project(extent, (columns) => {
        cross = columns;
      });
      return { projected, cross };
    });
    const before = new Set(holding[i]);
    const after = new Set(holding[i + 1]);
    const neighbors: string[] = [];
    const affects: string[] = [];
    for (const [id, cell] of geom.cells) {
      if (before.has(id) !== after.has(id)) neighbors.push(id);
      const from = axis === 'cols' ? cell.col : cell.row;
      const span = axis === 'cols' ? cell.cols : cell.rows;
      const current = along.length(from, span);
      if (
        (!seam.pair && from <= seam.track && seam.track < from + span) ||
        Math.abs(atMin.length(from, span) - current) > 1e-9 ||
        Math.abs(atMax.length(from, span) - current) > 1e-9 ||
        (midpoint && Math.abs(midpoint.length(from, span) - current) > 1e-9) ||
        intermediate?.some(
          ({ projected, cross }) =>
            Math.abs(projected.length(from, span) - current) > 1e-9 ||
            (cross !== across &&
              Math.abs(cross.length(cell.col, cell.cols) - across.length(cell.col, cell.cols)) >
                1e-9),
        ) ||
        (crossAtMin !== across &&
          Math.abs(crossAtMin.length(cell.col, cell.cols) - across.length(cell.col, cell.cols)) >
            1e-9) ||
        (crossAtMax !== across &&
          Math.abs(crossAtMax.length(cell.col, cell.cols) - across.length(cell.col, cell.cols)) >
            1e-9)
      ) {
        affects.push(id);
      }
    }
    const cols = axis === 'cols';
    const { positionUnits } = seam;
    const endpoints = [seamCenter(atMin, i), seamCenter(atMax, i), seam.center];
    if (intermediate)
      for (const { projected } of intermediate) endpoints.push(seamCenter(projected, i));
    const valueNow = positionUnits ? seam.center : seam.now;
    const valueMin = positionUnits ? Math.min(...endpoints) : Math.min(seam.now, seam.min);
    const valueMax = positionUnits ? Math.max(...endpoints) : Math.max(seam.now, seam.max);
    // A pixel seam can start resizing its following track once the grid
    // fits the frame. Both tracks identify the press across that switch.
    const participants =
      endAligned && pixelOnly && after.size > 0 && held?.[i + 1] === undefined
        ? [...new Set([...before, ...after])]
        : undefined;
    const bands = Array.from(
      { length: across.count },
      (_, index): GridSeamBand =>
        cols
          ? { x: seam.center - 2, y: across.start(index), z: 0, w: 4, h: across.size(index) }
          : { x: across.start(index), y: seam.center - 2, z: 0, w: across.size(index), h: 4 },
    );
    for (const id of neighbors) {
      const cell = geom.cells.get(id)!;
      const start = cols ? cell.row : cell.col;
      const span = cols ? cell.rows : cell.cols;
      const side = before.has(id) ? GRID_BAND_BEFORE : GRID_BAND_AFTER;
      for (let k = start; k < start + span && k < bands.length; k++) bands[k]![side] = id;
    }
    out.push({
      [GRID_SEAM_BANDS]: bands,
      [GRID_SEAM_NEIGHBORS]: neighbors,
      id: `track-${cols ? 'x' : 'y'}-${i}`,
      kind: cols ? 'resize-x' : 'resize-y',
      rect: cols
        ? { x: seam.center - 2, y: lo, z: 0, w: 4, h: extent }
        : { x: lo, y: seam.center - 2, z: 0, w: extent, h: 4 },
      cursor: cols ? 'ew-resize' : 'ns-resize',
      name: `resize ${cols ? 'column' : 'row'} ${seam.track + 1}`,
      affects,
      ...(participants ? { resizeParticipants: participants } : {}),
      bounds: {
        orientation: cols ? 'horizontal' : 'vertical',
        valueNow,
        valueMin,
        valueMax,
        atMin: valueNow <= valueMin,
        atMax: valueNow >= valueMax,
      },
    });
  }
  return out;
}

export function parseTrackSeam(id: string): { axis: 'cols' | 'rows'; index: number } | undefined {
  const m = /^track-([xy])-(\d+)$/.exec(id);
  if (!m) return undefined;
  return { axis: m[1] === 'x' ? 'cols' : 'rows', index: Number(m[2]) };
}

/**
 * The `tracks` list a drag on the seam after track `i` leaves, or undefined
 * when it changes nothing. Tracks before the dragged one that the list left
 * implicit are written out at their implicit size, so the list stays indexed.
 */
export function draggedTracks(
  geom: GridGeometry,
  axis: 'cols' | 'rows',
  i: number,
  event: LayoutEvent,
  cfg: GridConfig,
): TrackSize[] | undefined {
  const tracks = axis === 'cols' ? geom.colTracks : geom.rowTracks;
  if (!tracks) return undefined;
  const seam = seamAt(geom, axis, i, cfg);
  if (!seam) return undefined;
  const { point, grabOffset } = event.payload;
  const xy = axis === 'cols' ? 'x' : 'y';
  const delta = axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
  const target = point ? point[xy] - (grabOffset?.[xy] ?? 0) : seam.center + delta;
  const centerAt = (extent: number) => seamCenter(seam.project(extent), i);
  const requested = seam.stops
    ? extentAcrossStops(target, seam, centerAt)
    : extentAt(target, seam, centerAt, !seam.pair);
  const extent = requested;
  if (Math.abs(extent - seam.now) <= 1e-9) return undefined;
  const adjusted = seam.resize(extent);
  const raw = listedTracks(cfg, axis) ?? [];
  const need = seam.pair ? i + 2 : seam.track + 1;
  const out: unknown[] = [];
  for (let k = 0; k < Math.max(raw.length, need); k++) {
    const track = adjusted[k];
    out.push(track ? toTrackSize(track) : raw[k]);
  }
  return out as TrackSize[];
}

type TrackBounds = { min: number; max: number };

function clampTrack(bounds: TrackBounds, size: number): number {
  return Math.min(bounds.max, Math.max(bounds.min, size));
}

function extentAcrossStops(
  target: number,
  seam: TrackBounds & { now: number; center: number; pair: boolean; stops: number[] | undefined },
  centerAt: (size: number) => number,
): number {
  let best = seam.now;
  let distance = Math.abs(target - seam.center);
  if (distance <= 1e-6 || !seam.stops) return best;
  let min = seam.min;
  let center = centerAt(min);
  const consider = (extent: number, position: number) => {
    const error = Math.abs(target - position);
    if (error < distance) {
      best = extent;
      distance = error;
    }
  };
  consider(min, center);
  for (let i = 0; i <= seam.stops.length; i++) {
    const max = seam.stops[i] ?? seam.max;
    const end = centerAt(max);
    consider(max, end);
    // Paired stops straddle a visibility jump, so no inverse spans that interval.
    if (
      i % 2 === 0 &&
      min < max &&
      target > Math.min(center, end) &&
      target < Math.max(center, end)
    ) {
      const extent = extentAt(target, { min, max, now: min, center }, centerAt, !seam.pair);
      consider(extent, centerAt(extent));
    }
    min = max;
    center = end;
  }
  return best;
}

/** Invert the rendered motion before choosing the nearest writable track size. */
function extentAt(
  target: number,
  seam: TrackBounds & { center: number; now: number },
  centerAt: (size: number) => number,
  wholePixels: boolean,
): number {
  if (Math.abs(target - seam.center) <= 1e-6) return seam.now;
  if (!wholePixels) {
    const direct = clampTrack(seam, seam.now + target - seam.center);
    if (Math.abs(centerAt(direct) - target) <= 1e-9) return direct;
  }
  const direction = Math.sign(target - seam.center);
  const moveAt = (size: number) => (centerAt(size) - seam.center) * direction;
  const shrink = moveAt(seam.min);
  const grow = moveAt(seam.max);
  const reach = Math.max(shrink, grow);
  if (reach <= 0) return seam.now;

  const travel = Math.min(reach, Math.abs(target - seam.center));
  const limit = grow >= shrink ? seam.max : seam.min;
  const projected = seam.now + (limit - seam.now) * (travel / reach);
  if (!wholePixels && Math.abs(moveAt(projected) - travel) <= 1e-9) return projected;
  let near = seam.now;
  let far = limit;
  while (Math.abs(far - near) > (wholePixels ? 0.25 : 1e-7)) {
    const middle = near + (far - near) / 2;
    if (middle === near || middle === far) break;
    if (moveAt(middle) < travel) near = middle;
    else far = middle;
  }

  const candidate = near + (far - near) / 2;
  const sizes = wholePixels
    ? [
        Math.round(candidate),
        Math.floor(near),
        Math.ceil(near),
        Math.floor(far),
        Math.ceil(far),
        limit,
        seam.now,
      ]
    : [candidate, near, far, limit, seam.now];
  let best = seam.now;
  let rendered = seam.center;
  for (const size of sizes) {
    const clamped = clampTrack(seam, size);
    const position = centerAt(clamped);
    const distance = Math.abs(position - target);
    const bestDistance = Math.abs(rendered - target);
    if (
      distance < bestDistance ||
      (distance === bestDistance && position !== rendered && clamped > best)
    ) {
      best = clamped;
      rendered = position;
    }
  }
  return best;
}
