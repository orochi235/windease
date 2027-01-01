import type { Affordance, LayoutItem, Size } from '../../layout-types.js';
import { asNodeId, type NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { withPlacement } from '../placement-of.js';
import { HOLDS_RENDERED, type HoldingProposal } from '../placement-proposal.js';
import type { StripConfig } from './config.js';
import {
  askedTravel,
  type DispatchContext,
  type DispatchResult,
  proposeStrip as proposeRow,
} from './drag/dispatch.js';
import { effectiveMinAxis, fillsRow } from './extent.js';
import { placedOf } from './placed.js';
import { mainSizes, paneStart } from './row.js';
import { stepOf, stepUp } from './step.js';

/** Farther than any row travels: a probe sent this far stops wherever the
 *  seam's own drag stops it. */
export const STRIP_REACH_PROBE = 1e7;
/** Travel past this is a seam with no end, as a scrolling pane with no cap. */
const UNBOUNDED = STRIP_REACH_PROBE / 2;
/** Below this a probe did not move the seam: a ten-thousandth of a pixel is layout arithmetic's dust. */
const STILL = 1e-4;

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

type Proposal = { id: NodeId; patch: NonNullable<LayoutItem['placement']> };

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

const MOVES_LOCKED_FILL = Symbol('moves locked strip fill');

/** `proposeRow`, refusing writes that would resize a fill pane locked against it. No write can hold
 *  one still, since it takes what the others leave. */
function proposeStrip(context: DispatchContext): DispatchResult | typeof MOVES_LOCKED_FILL {
  const { affordance, items, container, options } = context;
  const locked = items.filter((item) => item.lock?.resize === true && fillsRow(item));
  const writes = proposeRow(context, locked);
  if (locked.length === 0 || !Array.isArray(writes) || writes.length === 0) return writes;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const main = axis === 'x' ? container.w : container.h;
  const at = (row: LayoutItem[]) =>
    seamOf(row, options as StripConfig, axis, main, affordance.childId!)?.sizes;
  const from = at(items);
  const to = at(landed(items, writes));
  const moved = locked.find(({ id }) => Math.abs((from?.get(id) ?? 0) - (to?.get(id) ?? 0)) > 1e-6);
  if (!moved) return writes;
  return MOVES_LOCKED_FILL;
}

/** Shorten a drag rejected by the fill lock to the last proposal that holds it.
 * The proposal generator resolves stepped targets before the lock is checked. */
function heldFillTravel(
  probe: (distance: number) => DispatchResult | typeof MOVES_LOCKED_FILL,
): DispatchResult {
  let held = 0;
  let rejected = STRIP_REACH_PROBE;
  let accepted: Exclude<DispatchResult, void> | undefined;
  do {
    const distance = (held + rejected) / 2;
    const writes = probe(distance);
    if (writes === MOVES_LOCKED_FILL) rejected = distance;
    else {
      held = distance;
      accepted = writes ?? undefined;
    }
  } while (rejected - held > STILL / 16);
  return accepted;
}

/** How many times a seam's drag is sent to its end again from where it landed.
 *  A drag that stores its writes differently from where it started (a pane
 *  stepped onto a whole step, a share turned to pixels) can reach a little
 *  further a second time; the end is where it stops. */
const ROUNDS = 4;

/**
 * The writes that take the seam after `id` as far as its drag goes in
 * `direction`, and where that leaves it. Undefined when the seam is not placed.
 */
function farthest(
  context: DispatchContext,
  direction: 1 | -1,
): { writes: Proposal[]; travel: number; sizes: Map<string, number> } | undefined {
  const { affordance, container, options } = context;
  const cfg = options as StripConfig;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const main = axis === 'x' ? container.w : container.h;
  const id = affordance.childId!;
  const from = seamOf(context.items, cfg, axis, main, id);
  if (!from) return undefined;
  const merged = new Map<string, Proposal['patch']>();
  let items = context.items;
  let at = from;
  for (let round = 0; round < ROUNDS; round++) {
    const probe = (distance: number) =>
      proposeStrip({
        ...context,
        items,
        event: {
          affordanceId: affordance.id,
          kind: 'drag',
          payload:
            axis === 'x'
              ? { dx: direction * distance, dy: 0 }
              : { dx: 0, dy: direction * distance },
        },
      });
    const far = probe(STRIP_REACH_PROBE);
    const writes = far === MOVES_LOCKED_FILL ? heldFillTravel(probe) : far;
    const next = landed(items, writes);
    const to = seamOf(next, cfg, axis, main, id);
    if (!to) {
      trace('layout', `strip: ${id}'s own drag withholds it; its seam stops at ${at.at}`);
      break;
    }
    if ((to.at - at.at) * direction <= STILL) break;
    for (const { id: written, patch } of writes as Proposal[])
      merged.set(String(written), { ...merged.get(String(written)), ...patch });
    items = next;
    at = to;
    if ((at.at - from.at) * direction >= UNBOUNDED) break;
  }
  const travel = at.at - from.at;
  return {
    writes: [...merged].map(([written, patch]) => ({ id: asNodeId(written), patch })),
    travel:
      travel * direction <= STILL
        ? 0
        : travel * direction >= UNBOUNDED
          ? direction * Number.POSITIVE_INFINITY
          : travel,
    sizes: at.sizes,
  };
}

/**
 * The seam after `childId` at each end of its travel, and whether the panes it resizes, `beforeId`
 * and `afterId`, reach their floors there: its own drag sent all the
 * way, and the row laid out again. A seam's limits are the places its drag
 * takes it, so they cannot disagree with that drag or with the layout, whatever
 * the resize mode, justification, overflow mode, step, locks, or limits.
 *
 * Justified and overlapping rows report the seam offset from the padding.
 * The distance from the current value to either endpoint is what Home and End send.
 */
export function seamBounds(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  container: Size,
  seam: { kind: 'resize-x' | 'resize-y'; childId: string; beforeId: string; afterId: string },
  valueNow: number,
): { bounds: Bounds; floorBefore: boolean; floorAfter: boolean } {
  const affordance: Affordance = {
    id: `${seam.kind}-${seam.childId}`,
    kind: seam.kind,
    childId: seam.childId,
    rect: { x: 0, y: 0, z: 0, w: 0, h: 0 },
  };
  const context: DispatchContext = {
    event: { affordanceId: affordance.id, kind: 'drag', payload: {} },
    affordance,
    items,
    container,
    options: cfg as Record<string, unknown>,
  };
  const probe = (direction: 1 | -1) =>
    farthest(context, direction) ?? { travel: 0, sizes: undefined };
  const down = probe(-1);
  const up = probe(1);
  const step = stepOf(cfg);
  // A pane the seam's drag takes to its floor is one an overshoot may bury.
  // Under a step the floor it reaches is the first whole step at or above it.
  const atFloor = (sizes: Map<string, number> | undefined, id: string) => {
    const item = items.find((it) => it.id === id);
    const size = sizes?.get(id);
    if (item === undefined || size === undefined) return false;
    const floor = effectiveMinAxis(item, axis);
    return (
      size <= floor + STILL || (step !== undefined && Math.abs(size - stepUp(floor, step)) <= STILL)
    );
  };
  const locked = items.some(
    (it) => (it.id === seam.beforeId || it.id === seam.afterId) && it.lock?.resize === true,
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
    floorBefore: !locked && atFloor(down.sizes, seam.beforeId),
    floorAfter: !locked && atFloor(up.sizes, seam.afterId),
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
  const writes = reachable(context);
  if (!Array.isArray(writes) || writes.length === 0) return writes;
  const { affordance, items, container, options } = context;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const main = axis === 'x' ? container.w : container.h;
  const at = (row: LayoutItem[]) =>
    seamOf(row, options as StripConfig, axis, main, affordance.childId!)?.sizes;
  const from = at(items);
  const to = at(landed(items, writes));
  return (writes as Proposal[]).map((write): HoldingProposal => {
    const id = String(write.id);
    const was = from?.get(id);
    const now = to?.get(id);
    return was !== undefined && now !== undefined && Math.abs(was - now) <= 1e-6
      ? { ...write, [HOLDS_RENDERED]: true }
      : write;
  });
}

function writableProposal(context: DispatchContext): DispatchResult {
  const writes = proposeStrip(context);
  return writes === MOVES_LOCKED_FILL ? undefined : writes;
}

function reachable(context: DispatchContext): DispatchResult {
  const travel = askedTravel(context);
  if (travel === undefined || travel === 0) return writableProposal(context);
  const { affordance, items, container, options } = context;
  const cfg = options as StripConfig;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const main = axis === 'x' ? container.w : container.h;
  const id = affordance.childId!;
  const from = seamOf(items, cfg, axis, main, id);
  if (!from) return writableProposal(context);
  const direction = Math.sign(travel);
  const moved = (writes: DispatchResult) => {
    const to = seamOf(landed(items, writes), cfg, axis, main, id);
    return to === undefined ? 0 : (to.at - from.at) * direction;
  };
  const end = farthest(context, direction as 1 | -1);
  if (!end || end.travel === 0) {
    trace('layout', `strip: seam after ${id} cannot move ${direction > 0 ? 'up' : 'down'}`);
    return undefined;
  }
  const reach = end.travel * direction;
  if (Math.abs(travel) >= reach - STILL) return end.writes;
  const writes = writableProposal(context);
  const went = moved(writes);
  if (went <= STILL) {
    if (Array.isArray(writes) && writes.length)
      trace('layout', `strip: dropped writes that leave the seam after ${id} at ${went}`);
    return undefined;
  }
  if (went > reach) {
    trace('layout', `strip: seam after ${id} would pass its end (${went} > ${reach})`);
    return end.writes;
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
