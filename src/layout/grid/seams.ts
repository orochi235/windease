import type { Affordance, LayoutEvent, Rect, StickyInset } from '../../layout-types.js';
import { type Axis, activeGaps, usedCols } from './axis.js';
import type { GridConfig, TrackSize } from './config.js';
import type { GridGeometry } from './geometry.js';
import { listedTracks, MIN_TRACK, pixelTotal, type Track, toTrackSize } from './tracks.js';

function seamCenter(axis: Axis, i: number): number {
  const end = axis.start(i) + axis.size(i);
  return i < axis.count - 1 ? (end + axis.start(i + 1)) / 2 : end;
}

/**
 * What the seam after track `i` moves and how far. A pixel track resizes on
 * its own, the tracks past it shifting; a share track trades with a share
 * track after it. A share before a pixel track, or the last track when it is a
 * share, has no seam: nothing it could trade with keeps the seam under the
 * pointer. `pxTotal` is the sum of the axis's pixel tracks.
 */
function seamAt(
  geom: GridGeometry,
  axis: 'cols' | 'rows',
  i: number,
  pxTotal: number,
  cfg: GridConfig,
):
  | {
      pair: boolean;
      track: number;
      now: number;
      min: number;
      max: number;
      center: number;
      shift: number;
      pixelCenterAt?: (extent: number) => number;
      pixelLimits?: readonly [Axis, Axis];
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
  if ('px' in track) {
    const usable = axis === 'cols' ? geom.usableW : geom.usableH;
    const baseGap = cfg.gap ?? 0;
    const shareCount = tracks.reduce(
      (count, size, index) => count + Number('share' in size && held?.[index] === undefined),
      0,
    );
    if (
      alignment === 'between' &&
      shareCount === 0 &&
      i >= used - 1 &&
      along.gap > baseGap &&
      activeGaps(used, held, along.fixedGaps) > 0
    )
      return undefined;
    let changing = i;
    let shift = 0;
    const slack = usable - along.length(0, used);
    if (alignment === 'end' && shareCount === 0 && slack >= -1e-9) {
      // The leading edge moves with the width; the next track's far edge stays put.
      const next = tracks[i + 1];
      if (i + 1 >= used || !next || !('px' in next) || held?.[i + 1] !== undefined) {
        return undefined;
      }
      changing = i + 1;
      shift = -1;
    }
    const width = along.size(changing);
    const min = Math.min(MIN_TRACK, width);
    const room =
      shift < 0
        ? width + Math.max(0, slack)
        : cfg.overflowMode === 'scroll'
          ? usable
          : usable -
            (pxTotal - width) -
            baseGap * activeGaps(tracks.length, held) -
            shareCount * floor;
    const max = Math.max(width, room);
    const project = (extent: number) => {
      const next = tracks.slice();
      next[changing] = { px: extent };
      return geom.projectTracks(axis, next);
    };
    const atMin = project(min);
    const atMax = project(max);
    if (
      Math.abs(seamCenter(atMin, i) - center) <= 1e-9 &&
      Math.abs(seamCenter(atMax, i) - center) <= 1e-9
    )
      return undefined;
    return {
      pair: false,
      track: changing,
      now: width,
      min,
      max,
      center,
      shift,
      pixelCenterAt: (extent) => seamCenter(project(extent), i),
      ...((alignment === 'between' || alignment === 'evenly') && {
        pixelLimits: [atMin, atMax],
      }),
    };
  }
  const next = tracks[i + 1];
  if (!next || !('share' in next) || held?.[i + 1] !== undefined) return undefined;
  const combined = now + along.size(i + 1);
  const minimum = Math.max(MIN_TRACK, floor);
  const max = Math.max(now, combined - minimum);
  // The occupied trailing edge stays against the frame while alignment has room.
  if (
    alignment === 'end' &&
    i === used - 1 &&
    max - now <= along.start(0) - (cfg.padding ?? 0) + 1e-9
  )
    return undefined;
  return {
    pair: true,
    track: i,
    now,
    min: Math.min(minimum, now),
    max,
    center,
    shift: 0,
  };
}

function fixedTotal(tracks: Track[], held: readonly (number | undefined)[] | undefined): number {
  if (!held) return pixelTotal(tracks);
  return tracks.reduce((sum, track, i) => sum + (held[i] ?? ('px' in track ? track.px : 0)), 0);
}

/** The flat bands a perspective pass can project separately. */
export const GRID_SEAM_BANDS = Symbol('gridSeamBands');
export const GRID_SEAM_NEIGHBORS = Symbol('gridSeamNeighbors');
export interface GridSeamBand extends Rect {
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
  const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
  const pxTotal = fixedTotal(tracks, held);
  const lo = across.start(0);
  const extent = Math.max(0, across.length(0, across.count));
  const out: GridSeam[] = [];
  for (let i = 0; i < tracks.length; i++) {
    const seam = seamAt(geom, axis, i, pxTotal, cfg);
    if (!seam) continue;
    const affects = new Set(holding[seam.track]);
    if (seam.pair) for (const id of holding[i + 1] ?? []) affects.add(id);
    else {
      for (let k = 0; k < tracks.length; k++) {
        if ('share' in (tracks[k] as Track) && held?.[k] === undefined) {
          for (const id of holding[k] ?? []) affects.add(id);
        }
      }
    }
    if (seam.pixelLimits) {
      const along = axis === 'cols' ? geom.x : geom.y;
      for (const [id, cell] of geom.cells) {
        const from = axis === 'cols' ? cell.col : cell.row;
        const span = axis === 'cols' ? cell.cols : cell.rows;
        if (
          span > 1 &&
          seam.pixelLimits.some(
            (limit) => Math.abs(limit.length(from, span) - along.length(from, span)) > 1e-9,
          )
        )
          affects.add(id);
      }
    }
    const cols = axis === 'cols';
    // An end-aligned seam moves against the extent of the following track.
    // Expose its screen position to the keyboard on that axis.
    const valueNow = seam.shift < 0 ? seam.center : seam.now;
    const valueMin = seam.shift < 0 && seam.pixelCenterAt ? seam.pixelCenterAt(seam.max) : seam.min;
    const valueMax = seam.shift < 0 && seam.pixelCenterAt ? seam.pixelCenterAt(seam.min) : seam.max;
    const before = new Set(holding[i]);
    const after = new Set(holding[i + 1]);
    const bands = cols
      ? Array.from({ length: across.count }, (_, row) => ({
          x: seam.center - 2,
          y: across.start(row),
          z: 0,
          w: 4,
          h: across.size(row),
        }))
      : undefined;
    out.push({
      ...(bands ? { [GRID_SEAM_BANDS]: bands } : {}),
      [GRID_SEAM_NEIGHBORS]: [...affects].filter((id) => before.has(id) !== after.has(id)),
      id: `track-${cols ? 'x' : 'y'}-${i}`,
      kind: cols ? 'resize-x' : 'resize-y',
      rect: cols
        ? { x: seam.center - 2, y: lo, z: 0, w: 4, h: extent }
        : { x: lo, y: seam.center - 2, z: 0, w: extent, h: 4 },
      cursor: cols ? 'ew-resize' : 'ns-resize',
      name: `resize ${cols ? 'column' : 'row'} ${seam.track + 1}`,
      affects: [...affects],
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
  const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
  const seam = seamAt(geom, axis, i, fixedTotal(tracks, held), cfg);
  if (!seam) return undefined;
  const { point, grabOffset } = event.payload;
  const xy = axis === 'cols' ? 'x' : 'y';
  const delta = axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
  const target = point ? point[xy] - (grabOffset?.[xy] ?? 0) : undefined;
  const want = target !== undefined ? seam.now + target - seam.center : seam.now + delta;

  const raw = listedTracks(cfg, axis) ?? [];
  const need = seam.pair ? i + 2 : seam.track + 1;
  const out: unknown[] = [];
  for (let k = 0; k < Math.max(raw.length, need); k++) {
    const t = tracks[k];
    out.push(t ? toTrackSize(t) : raw[k]);
  }
  const track = tracks[seam.track] as Track;
  if ('px' in track) {
    const pixelCenterAt = seam.pixelCenterAt;
    const px =
      target !== undefined && pixelCenterAt
        ? pixelExtentAt(target, seam, pixelCenterAt)
        : pixelCenterAt && (axis === 'cols' ? cfg.justify : cfg.align) === 'end'
          ? pixelExtentAt(seam.center + delta, seam, pixelCenterAt)
          : clampTrack(seam, Math.round(seam.shift < 0 ? seam.now - delta : want));
    if (px === track.px) return undefined;
    out[seam.track] = px;
  } else {
    const size = clampTrack(seam, want);
    const next = tracks[i + 1] as { share: number };
    const along = axis === 'cols' ? geom.x : geom.y;
    const combined = seam.now + along.size(i + 1);
    let unit = Number.POSITIVE_INFINITY;
    for (let k = 0; k < tracks.length; k++) {
      const t = tracks[k] as Track;
      if ('share' in t && held?.[k] === undefined) unit = Math.min(unit, along.size(k) / t.share);
    }
    if (unit <= 0 || !Number.isFinite(unit) || size === seam.now) return undefined;
    const own = size / unit;
    const other = (combined - size) / unit;
    if (own === track.share && other === next.share) return undefined;
    out[i] = { share: own };
    out[i + 1] = { share: other };
  }
  return out as TrackSize[];
}

type TrackBounds = { min: number; max: number };

function clampTrack(bounds: TrackBounds, size: number): number {
  return Math.min(bounds.max, Math.max(bounds.min, size));
}

/** Invert the rendered motion before choosing the nearest writable pixel size. */
function pixelExtentAt(
  target: number,
  seam: TrackBounds & { center: number; now: number },
  centerAt: (size: number) => number,
): number {
  if (target === seam.center) return seam.now;
  const direction = Math.sign(target - seam.center);
  const moveAt = (size: number) => (centerAt(size) - seam.center) * direction;
  const shrink = moveAt(seam.min);
  const grow = moveAt(seam.max);
  const reach = Math.max(shrink, grow);
  if (reach <= 0) return seam.now;

  const travel = Math.min(reach, Math.abs(target - seam.center));
  const limit = grow >= shrink ? seam.max : seam.min;
  let near = seam.now;
  let far = limit;
  while (Math.abs(far - near) > 0.25) {
    const middle = near + (far - near) / 2;
    if (middle === near || middle === far) break;
    if (moveAt(middle) < travel) near = middle;
    else far = middle;
  }

  const candidate = near + (far - near) / 2;
  const sizes = [
    Math.round(candidate),
    Math.floor(candidate),
    Math.ceil(candidate),
    limit,
    seam.now,
  ];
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
