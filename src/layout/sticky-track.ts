import type { StickyInset } from '../layout-types.js';

/** The logical track behind an inset, which may coincide with another track. */
export const STICKY_TRACK = { x: Symbol('stickyTrackX'), y: Symbol('stickyTrackY') } as const;
export type TrackedInset = StickyInset & { [key: symbol]: number | undefined };
