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
 * Channels added by a pass are optional decoration. Rectangles declared by
 * the inner strategy in `channelRects` are geometry: warp maps them with the
 * placements, and a host drawing them reads their coordinates from the result.
 *
 * The code lives in `./warp/`; this module re-exports its public surface.
 */

export { bow } from './warp/bow.js';
export { unwarpedPlacement, warp } from './warp/compose.js';
export { mergeChannels } from './warp/map-result.js';
export type { Pass, PassArgs } from './warp/pass.js';
export { DEFAULT_REACH, type SwellOptions, swell } from './warp/swell.js';
export { type Camera, DEFAULT_HORIZON, tilt } from './warp/tilt.js';
