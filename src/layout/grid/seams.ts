import type { Affordance, LayoutEvent } from '../../layout-types.js';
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
    const gaps = activeGaps(used, held);
    const slack = Math.max(0, usable - along.length(0, used) + gaps * (along.gap - baseGap));
    const hasShares = tracks.some((size, index) => 'share' in size && held?.[index] === undefined);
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
      const before = activeGaps(i + 1, held) + (i < along.count - 1 ? 0.5 : 0);
      shift = alignment === 'between' ? (gaps > 0 ? before / gaps : 0) : (1 + before) / (gaps + 2);
      if (shift >= 1 && slack > 0) return undefined;
    }
    const width = along.size(changing);
    const room =
      shift < 0
        ? width + slack
        : cfg.overflowMode === 'scroll'
          ? usable
          : usable - (pxTotal - width) - baseGap * activeGaps(tracks.length, held);
    return {
      pair: false,
      track: changing,
      now: width,
      min: Math.min(MIN_TRACK, width),
      max: Math.max(width, room),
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
  const pxTotal = pixelTotal(tracks);
  const lo = across.start(0);
  const extent = Math.max(0, across.length(0, across.count));
  const out: Affordance[] = [];
  const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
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
    out.push({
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
        valueNow: seam.now,
        valueMin: seam.min,
        valueMax: seam.max,
        atMin: seam.now <= seam.min,
        atMax: seam.now >= seam.max,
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
  const seam = seamAt(geom, axis, i, pixelTotal(tracks), cfg);
  if (!seam) return undefined;
  const { point, grabOffset } = event.payload;
  let delta = axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
  if (point) {
    const xy = axis === 'cols' ? 'x' : 'y';
    const travel = point[xy] - (grabOffset?.[xy] ?? 0) - seam.center;
    if (seam.shift < 0) delta = -travel;
    else {
      const speed = 1 - seam.shift;
      const unaligned = seam.slack * speed;
      delta =
        travel >= unaligned ? travel + seam.slack * seam.shift : speed > 0 ? travel / speed : 0;
    }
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
    const px = Math.round(size);
    if (px === track.px) return undefined;
    out[seam.track] = px;
  } else {
    const next = tracks[i + 1] as { share: number };
    const along = axis === 'cols' ? geom.x : geom.y;
    const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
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
