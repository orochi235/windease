import type { Affordance, LayoutEvent, Rect } from '../../layout-types.js';
import { activeGaps, usedCols } from './axis.js';
import type { GridConfig, TrackSize } from './config.js';
import type { GridGeometry } from './geometry.js';
import {
  listedTracks,
  MIN_TRACK,
  pixelTotal,
  roundShare,
  type Track,
  toTrackSize,
} from './tracks.js';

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
      slack: number;
    }
  | undefined {
  const tracks = axis === 'cols' ? geom.colTracks : geom.rowTracks;
  const along = axis === 'cols' ? geom.x : geom.y;
  const track = tracks?.[i];
  if (!tracks || !track) return undefined;
  const now = along.size(i);
  const end = along.start(i) + now;
  const center = i < along.count - 1 ? (end + along.start(i + 1)) / 2 : end;
  if ('px' in track) {
    const usable = axis === 'cols' ? geom.usableW : geom.usableH;
    const alignment = axis === 'cols' ? cfg.justify : cfg.align;
    const used = axis === 'cols' ? usedCols(geom.cells) : along.count;
    const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
    const baseGap = cfg.gap ?? 0;
    const gaps = activeGaps(used, held, along.fixedGaps);
    const slack = usable - along.length(0, used) + gaps * (along.gap - baseGap);
    const liveShare = (size: Track, index: number) =>
      'share' in size && held?.[index] === undefined;
    const hasShares = tracks.some(liveShare);
    let changing = i;
    let shift = 0;
    if (alignment === 'end' && !hasShares) {
      // The leading edge moves with the width; the next track's far edge stays put.
      if (!(tracks[i + 1] && 'px' in (tracks[i + 1] as Track))) return undefined;
      changing = i + 1;
      shift = -1;
    } else if (alignment === 'center' && !hasShares) {
      shift = 0.5;
    } else if (!hasShares && (alignment === 'between' || alignment === 'evenly')) {
      const before =
        activeGaps(i + 1, held, along.fixedGaps) +
        (i < along.count - 1 && !along.fixedGaps?.has(i) ? 0.5 : 0);
      shift = alignment === 'between' ? (gaps > 0 ? before / gaps : 0) : (1 + before) / (gaps + 2);
      if (shift >= 1 && slack > 0) return undefined;
    }
    const width = along.size(changing);
    const room =
      shift < 0
        ? width + Math.max(0, slack)
        : cfg.overflowMode === 'scroll'
          ? usable
          : usable - (pxTotal - width) - baseGap * activeGaps(tracks.length, held);
    const max = Math.max(width, room);
    if (hasShares && !tracks.some((size, index) => index > i && liveShare(size, index))) {
      const floor = axis === 'cols' ? geom.floorW : geom.floorH;
      let capacity = 0;
      let shareFloors = 0;
      for (let k = 0; k < tracks.length; k++) {
        if (!liveShare(tracks[k]!, k)) continue;
        capacity += Math.max(0, along.size(k) - floor);
        shareFloors += floor;
      }
      // Every changing share is before the seam. If it can absorb all
      // possible track changes, the seam has no motion in either direction.
      const usedAtFloor = pxTotal + baseGap * activeGaps(tracks.length, held) + shareFloors;
      if (usedAtFloor <= usable && max - width <= capacity + 1e-9) return undefined;
    }
    return {
      pair: false,
      track: changing,
      now: width,
      min: Math.min(MIN_TRACK, width),
      max,
      center,
      shift,
      slack,
    };
  }
  const next = tracks[i + 1];
  if (!next || !('share' in next)) return undefined;
  const combined = now + along.size(i + 1);
  const floor = Math.max(MIN_TRACK, axis === 'cols' ? geom.floorW : geom.floorH);
  return {
    pair: true,
    track: i,
    now,
    min: Math.min(floor, now),
    max: Math.max(now, combined - floor),
    center,
    shift: 0,
    slack: 0,
  };
}

function fixedTotal(tracks: Track[], held: readonly (number | undefined)[] | undefined): number {
  if (!held) return pixelTotal(tracks);
  return tracks.reduce((sum, track, i) => sum + (held[i] ?? ('px' in track ? track.px : 0)), 0);
}

/** The flat bands a perspective pass can project separately. */
export const GRID_SEAM_BANDS = Symbol('gridSeamBands');
export const GRID_SEAM_NEIGHBORS = Symbol('gridSeamNeighbors');
export interface GridSeam extends Affordance {
  [GRID_SEAM_BANDS]?: Array<Pick<Rect, 'y' | 'h'>>;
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
  const bands =
    axis === 'cols'
      ? Array.from({ length: across.count }, (_, i) => ({ y: across.start(i), h: across.size(i) }))
      : undefined;
  for (let i = 0; i < tracks.length; i++) {
    // A held track's extent is the policy's, so a drag on either side of it
    // would store a size nothing reads.
    if (held?.[i] !== undefined || held?.[i + 1] !== undefined) continue;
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
    const cols = axis === 'cols';
    // An end-aligned seam moves against the extent of the following track.
    // Expose its screen position to the keyboard on that axis.
    const valueNow = seam.shift < 0 ? seam.center : seam.now;
    const valueMin = seam.shift < 0 ? seam.center + seam.now - seam.max : seam.min;
    const valueMax = seam.shift < 0 ? seam.center + seam.now - seam.min : seam.max;
    const before = new Set(holding[i]);
    const after = new Set(holding[i + 1]);
    out.push({
      ...(bands ? { [GRID_SEAM_BANDS]: bands } : {}),
      [GRID_SEAM_NEIGHBORS]: [...affects].filter((id) => before.has(id) !== after.has(id)),
      id: `track-${cols ? 'x' : 'y'}-${i}`,
      kind: cols ? 'resize-x' : 'resize-y',
      rect: cols
        ? { x: seam.center - 2, y: lo, z: 0, w: 4, h: extent }
        : { x: lo, y: seam.center - 2, z: 0, w: extent, h: 4 },
      cursor: cols ? 'ew-resize' : 'ns-resize',
      name: `resize ${cols ? 'column' : 'row'} ${i + 1}`,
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
  if (held?.[i] !== undefined || held?.[i + 1] !== undefined) return undefined;
  const seam = seamAt(geom, axis, i, fixedTotal(tracks, held), cfg);
  if (!seam) return undefined;
  const { point, grabOffset } = event.payload;
  let delta = axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
  if (point) {
    const xy = axis === 'cols' ? 'x' : 'y';
    const travel = point[xy] - (grabOffset?.[xy] ?? 0) - seam.center;
    if (seam.shift < 0) delta = -travel;
    else {
      const speed = 1 - seam.shift;
      const threshold = seam.slack >= 0 ? seam.slack * speed : seam.slack;
      // Width changes take effect one for one while the tracks overflow.
      // The origin and spread only start moving once there is free space.
      delta =
        travel >= threshold
          ? travel + Math.max(0, seam.slack) * seam.shift
          : speed > 0
            ? seam.slack + (travel - threshold) / speed
            : 0;
    }
  } else if (seam.shift < 0) {
    delta = -delta;
  }
  const want = seam.now + delta;
  const size = Math.max(seam.min, Math.min(seam.max, want));

  const raw = listedTracks(cfg, axis) ?? [];
  const need = seam.pair ? i + 2 : seam.track + 1;
  const out: unknown[] = [];
  for (let k = 0; k < Math.max(raw.length, need); k++) {
    const t = tracks[k];
    out.push(t ? toTrackSize(t) : raw[k]);
  }
  const track = tracks[seam.track] as Track;
  if ('px' in track) {
    const px = Math.min(seam.max, Math.max(seam.min, Math.round(want)));
    if (px === track.px) return undefined;
    out[seam.track] = px;
  } else {
    const next = tracks[i + 1] as { share: number };
    const along = axis === 'cols' ? geom.x : geom.y;
    const combined = seam.now + along.size(i + 1);
    let unit = Number.POSITIVE_INFINITY;
    for (let k = 0; k < tracks.length; k++) {
      const t = tracks[k] as Track;
      if ('share' in t && held?.[k] === undefined) unit = Math.min(unit, along.size(k) / t.share);
    }
    if (unit <= 0 || !Number.isFinite(unit) || size === seam.now) return undefined;
    const own = roundShare(size / unit);
    const other = roundShare((combined - size) / unit);
    if (own === track.share && other === next.share) return undefined;
    out[i] = { share: own };
    out[i + 1] = { share: other };
  }
  return out as TrackSize[];
}
