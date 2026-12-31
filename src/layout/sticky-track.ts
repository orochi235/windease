import type { StickyInset } from '../layout-types.js';

interface Track {
  index: number;
  logical: boolean;
}

/** Track metadata lives as long as the inset that owns it. */
const tracks = { x: new WeakMap<StickyInset, Track>(), y: new WeakMap<StickyInset, Track>() };

export function stickyTrack(inset: StickyInset | undefined, axis: 'x' | 'y'): Track | undefined {
  return inset && tracks[axis].get(inset);
}

export function setStickyTrack(inset: StickyInset, axis: 'x' | 'y', index: number, logical = true) {
  tracks[axis].set(inset, { index, logical });
  return inset;
}

export function copyStickyTracks(from: StickyInset | undefined, to: StickyInset): StickyInset {
  if (from) {
    const x = tracks.x.get(from);
    const y = tracks.y.get(from);
    if (x) tracks.x.set(to, x);
    if (y) tracks.y.set(to, y);
  }
  return to;
}
