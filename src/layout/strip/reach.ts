import type { Affordance, LayoutItem, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import { withPlacement } from '../placement-of.js';
import type { StripConfig } from './config.js';
import {
  askedTravel,
  type DispatchContext,
  type DispatchResult,
  proposeStrip,
} from './drag/dispatch.js';
import { effectiveMinAxis } from './extent.js';
import { placedOf } from './placed.js';
import { mainSizes, paneStart } from './row.js';
import { stepOf } from './step.js';

/** Farther than any row travels: a probe sent this far stops wherever the
 *  seam's own drag stops it. */
const PROBE = 1e7;
/** Travel past this is a seam with no end, as a scrolling pane with no cap. */
const UNBOUNDED = PROBE / 2;
/** Below this a probe did not move the seam; layout arithmetic leaves dust. */
const STILL = 1e-7;

type Bounds = NonNullable<Affordance['bounds']>;

/** Where a row of `items` puts the seam after `id`, and each pane's extent,
 *  by the same steps `layout` takes. Undefined when `id` is not placed. */
export function seamOf(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  main: number,
  id: string,
): { at: number; sizes: Map<string, number> } | undefined {
  const { placed } = placedOf(items, cfg, axis, main);
  const index = placed.findIndex((item) => item.id === id);
  if (index < 0) return undefined;
  const usable = main - 2 * (cfg.padding ?? 0) - (cfg.gap ?? 0) * Math.max(0, placed.length - 1);
  const sizes = mainSizes(placed, cfg, axis, usable);
  return {
    at: paneStart(cfg, sizes, index, usable) + sizes[index]!,
    sizes: new Map(placed.map((item, i) => [item.id, sizes[i]!])),
  };
}

/** `items` once a drag's writes land. */
function landed(items: LayoutItem[], writes: unknown): LayoutItem[] {
  if (!Array.isArray(writes) || writes.length === 0) return items;
  const patches = new Map(
    (writes as { id: string; patch: LayoutItem['placement'] }[]).map(({ id, patch }) => [
      String(id),
      patch,
    ]),
  );
  return items.map((item) => {
    const patch = patches.get(item.id);
    return patch ? withPlacement(item, patch) : item;
  });
}

/**
 * The seam after `item` at each end of its travel: its own drag sent all the
 * way, and the row laid out again. A seam's limits are the places its drag
 * takes it, so they cannot disagree with that drag or with the layout, whatever
 * the resize mode, justification, overflow mode, step, locks, or limits.
 *
 * `valueNow` is in the units the seam reports (a pane's extent, or the seam's
 * offset along the row); the range is the seam's travel either way, which is
 * what Home and End send.
 */
export function seamBounds(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  container: Size,
  seam: { kind: 'resize-x' | 'resize-y'; childId: string; nextId: string },
  valueNow: number,
): { bounds: Bounds; floorBefore: boolean; floorAfter: boolean } {
  const main = axis === 'x' ? container.w : container.h;
  const from = seamOf(items, cfg, axis, main, seam.childId);
  const affordance = { id: `${seam.kind}-${seam.childId}`, ...seam } as Affordance;
  const probe = (direction: 1 | -1) => {
    if (!from) return { travel: 0, sizes: undefined };
    const writes = proposeStrip({
      event: {
        affordanceId: affordance.id,
        kind: 'drag',
        payload: axis === 'x' ? { dx: direction * PROBE, dy: 0 } : { dx: 0, dy: direction * PROBE },
      },
      affordance,
      items,
      container,
      options: cfg as Record<string, unknown>,
    });
    const to = seamOf(landed(items, writes), cfg, axis, main, seam.childId);
    if (!to) {
      trace('layout', `strip: ${seam.childId}'s own drag withholds it; its seam stays put`);
      return { travel: 0, sizes: from.sizes };
    }
    const travel = to.at - from.at;
    if (travel * direction <= STILL) return { travel: 0, sizes: to.sizes };
    return {
      travel: travel * direction >= UNBOUNDED ? direction * Number.POSITIVE_INFINITY : travel,
      sizes: to.sizes,
    };
  };
  const down = probe(-1);
  const up = probe(1);
  const step = stepOf(cfg);
  // A pane the seam's drag takes to its floor is one an overshoot may bury.
  // Under a step the floor it reaches is the first whole step at or above it.
  const atFloor = (sizes: Map<string, number> | undefined, id: string) => {
    const item = items.find((it) => it.id === id);
    const size = sizes?.get(id);
    return (
      item !== undefined &&
      size !== undefined &&
      size < effectiveMinAxis(item, axis) + (step ?? 0) + STILL
    );
  };
  const locked = items.some(
    (it) => (it.id === seam.childId || it.id === seam.nextId) && it.lock?.resize === true,
  );
  trace(
    'layout',
    `strip: seam after ${seam.childId} travels ${down.travel}..${up.travel} from ${valueNow}`,
  );
  return {
    bounds: {
      orientation: axis === 'x' ? 'horizontal' : 'vertical',
      valueNow,
      valueMin: valueNow + down.travel,
      valueMax: valueNow + up.travel,
      atMin: down.travel === 0,
      atMax: up.travel === 0,
      ...(step === undefined ? {} : { step }),
    },
    floorBefore: !locked && atFloor(down.sizes, seam.childId),
    floorAfter: !locked && atFloor(up.sizes, seam.nextId),
  };
}

/**
 * `stripStrategy.dispatchAffordance`: a seam drag's writes, judged by laying
 * them out. A drag that would leave the seam where it is, or move it against
 * the pointer, writes nothing; one that would carry it past where the same drag
 * sent all the way stops, or that asks to go at least that far, lands exactly
 * there. So Home and End reach the ends `seamBounds` reports.
 */
export function dispatchStrip(context: DispatchContext): DispatchResult {
  const travel = askedTravel(context);
  if (travel === undefined || travel === 0) return proposeStrip(context);
  const { affordance, items, container, options } = context;
  const cfg = options as StripConfig;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const main = axis === 'x' ? container.w : container.h;
  const id = affordance.childId!;
  const from = seamOf(items, cfg, axis, main, id);
  if (!from) return proposeStrip(context);
  const direction = Math.sign(travel);
  const moved = (writes: DispatchResult) => {
    const to = seamOf(landed(items, writes), cfg, axis, main, id);
    return to === undefined ? 0 : (to.at - from.at) * direction;
  };
  const farthest = proposeStrip({
    ...context,
    event: {
      affordanceId: affordance.id,
      kind: 'drag',
      payload: axis === 'x' ? { dx: direction * PROBE, dy: 0 } : { dx: 0, dy: direction * PROBE },
    },
  });
  const end = moved(farthest);
  if (end <= STILL) {
    trace('layout', `strip: seam after ${id} cannot move ${direction > 0 ? 'up' : 'down'}`);
    return undefined;
  }
  if (Math.abs(travel) >= end - STILL) return farthest;
  const writes = proposeStrip(context);
  const went = moved(writes);
  if (went <= STILL) {
    if (Array.isArray(writes) && writes.length)
      trace('layout', `strip: dropped writes that leave the seam after ${id} at ${went}`);
    return undefined;
  }
  if (went > end) {
    trace('layout', `strip: seam after ${id} would pass its end (${went} > ${end})`);
    return farthest;
  }
  return writes;
}

/**
 * `seam` with `bounds` measured the first time something reads them. A layout
 * runs for drop previews, focus, and a drag's own dispatch, none of which read
 * a seam's limits; a host drawing the seam reads them once.
 */
export function withLazyBounds(seam: Affordance, measure: () => Bounds): Affordance {
  Object.defineProperty(seam, 'bounds', {
    configurable: true,
    enumerable: true,
    get() {
      const bounds = measure();
      Object.defineProperty(seam, 'bounds', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: bounds,
      });
      return bounds;
    },
    set(value: Bounds) {
      Object.defineProperty(seam, 'bounds', {
        configurable: true,
        enumerable: true,
        writable: true,
        value,
      });
    },
  });
  return seam;
}
