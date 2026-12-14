import { trace } from '../../trace.js';
import type { GridConfig, TrackSize } from './config.js';

/** A track as the layout reads it: fixed pixels, or a share of the rest. */
export type Track = { px: number } | { share: number };

/** The smallest a seam drag leaves a track, in pixels. */
export const MIN_TRACK = 8;

/** `tracks.cols` or `tracks.rows` when it is a non-empty array. */
export function listedTracks(cfg: GridConfig, axis: 'cols' | 'rows'): unknown[] | undefined {
  const list = cfg.tracks?.[axis];
  return Array.isArray(list) && list.length > 0 ? list : undefined;
}

function readTrack(v: unknown, axis: 'cols' | 'rows', i: number): Track | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return { px: v };
  if (typeof v === 'object' && v !== null) {
    const share = (v as { share?: unknown }).share;
    if (typeof share === 'number' && Number.isFinite(share) && share > 0) return { share };
  }
  const shown = typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v);
  trace('layout', `grid: track ${axis}[${i}] is ${shown}, read as implicit`);
  return undefined;
}

/** The size a track takes when the list stops short of it or holds nothing
 *  readable: the fixed cell size on that axis, else one share. */
export function implicitTrack(fixed: number | undefined): Track {
  return fixed !== undefined ? { px: fixed } : { share: 1 };
}

export function resolveTracks(
  list: unknown[],
  count: number,
  fixed: number | undefined,
  axis: 'cols' | 'rows',
): Track[] {
  const out: Track[] = new Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = (i < list.length ? readTrack(list[i], axis, i) : undefined) ?? implicitTrack(fixed);
  }
  return out;
}

/** Pixel sizes for `tracks` along `available`: pixels as stated, shares
 *  splitting what the pixels and gaps leave, each held at `floor`. */
export function trackSizes(
  tracks: Track[],
  available: number,
  gap: number,
  floor: number,
  gaps = tracks.length - 1,
): number[] {
  let px = 0;
  const weighted: number[] = [];
  for (const t of tracks) {
    if ('px' in t) px += t.px;
    else weighted.push(t.share);
  }
  let shares = weighted.reduce((sum, share) => sum + share, 0);
  let rest = Math.max(0, available - gap * gaps - px);
  if (floor > 0) {
    weighted.sort((a, b) => a - b);
    for (const share of weighted) {
      if ((rest * share) / shares >= floor) break;
      rest = Math.max(0, rest - floor);
      shares -= share;
    }
  }
  const unit = shares > 0 ? rest / shares : 0;
  return tracks.map((t) => ('px' in t ? t.px : Math.max(unit * t.share, floor)));
}

export function pixelTotal(tracks: Track[]): number {
  let px = 0;
  for (const t of tracks) if ('px' in t) px += t.px;
  return px;
}

export const toTrackSize = (t: Track): TrackSize => ('px' in t ? t.px : { share: t.share });

export const roundShare = (v: number) => Math.round(v * 1e4) / 1e4;
