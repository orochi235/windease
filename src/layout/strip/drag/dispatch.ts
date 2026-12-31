import type { LayoutItem, LayoutStrategy } from '../../../layout-types.js';
import { trace } from '../../../trace.js';
import { PACK_EPSILON } from '../../pack.js';
import { zoomedOf } from '../../zoom.js';
import type { StripConfig } from '../config.js';
import { placedOf } from '../placed.js';
import { mainSizes, rowSpacing } from '../row.js';
import { resizeTarget, stepDown, stepOf, stepUp } from '../step.js';
import {
  admittedTarget,
  endLeftResize,
  neighborResize,
  redistributeResize,
  seamPlan,
  trailingResize,
} from './admission.js';
import { pinRest, placementWrites } from './stored.js';
import { extentForTravel, overlapResizeTarget, pointerTarget, seamGrowth } from './travel.js';

type Dispatch = NonNullable<LayoutStrategy<void, string>['dispatchAffordance']>;
type DispatchContext = Pick<
  Parameters<Dispatch>[0],
  'event' | 'affordance' | 'items' | 'container' | 'options' | 'hidden'
>;
export type DispatchResult = ReturnType<Dispatch>;
export type { DispatchContext };

/** The seam travel a drag asks for: the pointer's, else the event's delta.
 *  Undefined for an event no strip seam answers. */
export function askedTravel({
  event,
  affordance,
  items,
  container,
  options,
}: DispatchContext): number | undefined {
  if (event.kind !== 'drag') return undefined;
  if (affordance.kind !== 'resize-x' && affordance.kind !== 'resize-y') return undefined;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const delta = axis === 'x' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
  const cfg = options as StripConfig;
  const main = axis === 'x' ? container.w : container.h;
  const { placed } = placedOf(items, cfg, axis, main);
  const index = placed.findIndex((it) => it.id === affordance.childId);
  if (index < 0) return undefined;
  const usableMain =
    main - 2 * (cfg.padding ?? 0) - (cfg.gap ?? 0) * Math.max(0, placed.length - 1);
  const sizes = mainSizes(placed, cfg, axis, usableMain);
  const { point, grabOffset } = event.payload;
  const centered =
    point && grabOffset ? { x: point.x - grabOffset.x, y: point.y - grabOffset.y } : point;
  return pointerTarget(cfg, sizes, index, axis, usableMain, delta, centered) - sizes[index]!;
}

/**
 * The writes a seam drag proposes, worked out per resize mode. Not the
 * strategy's dispatch: `dispatchStrip` (`../reach.ts`) lays these out and
 * keeps only what moves the seam the way it was asked, no further than it can
 * go.
 */
export function proposeStrip(
  { event, affordance, items, container, options }: DispatchContext,
  lockedFill: readonly LayoutItem[],
): DispatchResult {
  if (event.kind !== 'drag') return;
  if (affordance.kind !== 'resize-x' && affordance.kind !== 'resize-y') return;
  const childId = affordance.childId;
  if (!childId) return;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const delta = axis === 'x' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);

  const cfg = options as StripConfig;
  const step = stepOf(cfg);
  if (delta === 0 && !event.payload.point) return;
  if (zoomedOf(items, cfg.zoom)) return;
  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const main = axis === 'x' ? container.w : container.h;
  // A resize affordance is only ever emitted for a placed item (see `layout`),
  // but `items` is caller-supplied — guard rather than assume.
  const { placed: placedItems } = placedOf(items, cfg, axis, main);
  const item = placedItems.find((it) => it.id === childId);
  if (!item) return;

  const usableMain = main - 2 * padding - gap * Math.max(0, placedItems.length - 1);
  const sizes = mainSizes(placedItems, cfg, axis, usableMain);
  const row = { items, placed: placedItems, sizes, cfg, axis, main, usableMain };
  const index = placedItems.indexOf(item);
  const { point, grabOffset } = event.payload;
  const centered =
    point && grabOffset ? { x: point.x - grabOffset.x, y: point.y - grabOffset.y } : point;
  const base = sizes[index] ?? 0;
  const want = pointerTarget(cfg, sizes, index, axis, usableMain, delta, centered);
  const travel = want - base;

  const spacing = cfg.resizeMode === 'neighbor' ? undefined : rowSpacing(cfg, sizes, usableMain);
  const plan = seamPlan(row, index, spacing, travel, lockedFill);
  if (plan.blocked) return;

  if (plan.range) {
    const { lead } = plan;
    const from = sizes[lead]!;
    const to = from + travel;
    const {
      range: { lo, hi },
      proposalsAt,
      admit,
    } = neighborResize(row, plan, plan.range);
    const target =
      cfg.overflowMode === 'overlap'
        ? overlapResizeTarget(cfg, sizes, lead, usableMain, travel, from + lo, from + hi, true)
        : resizeTarget(to, from, from + lo, from + hi, step);
    if ((target - from) * travel <= 0) return;
    if (
      step !== undefined &&
      cfg.overflowMode !== 'overlap' &&
      Math.abs(target - to) > Math.abs(travel)
    )
      return;

    const admitted = admit(target);
    if (admitted === from) return;
    const proposals = proposalsAt(admitted);
    if (proposals.length > 2)
      trace('layout', `strip: pinned ${proposals.length - 2} panes beside ${childId}`);
    return proposals;
  }

  if (!spacing) return;
  const { free, trailing, overlapped } = spacing;
  const roomy = free > PACK_EPSILON;
  const after = placedItems[index + 1];
  if (after && cfg.justify === 'end' && !overlapped && travel < 0) {
    const { admit, proposalsAt } = endLeftResize(row, index, free);
    const distance = admit(-travel);
    if (distance <= 0) return;
    return proposalsAt(distance);
  }
  if (after && trailing && (roomy || travel > 0)) {
    if (after.lock?.resize) return;
    const { base: from, floor, cap, proposalsAt } = trailingResize(row, index, free);
    const target = resizeTarget(from - travel, from, floor, cap, step);
    if (step !== undefined && Math.abs(target - (from - travel)) > Math.abs(travel)) return;
    const to = admittedTarget(row, from, target, proposalsAt);
    if ((to - from) * travel >= 0) return;
    trace('layout', `strip: seam after ${childId} moved ${from - to} by resizing ${after.id}`);
    return proposalsAt(to);
  }

  if (item.lock?.resize) return;
  const { floor, cap, share, spreadsAt, seamAfterShrink, proposalsAt, positionAt, admit } =
    redistributeResize(row, index, free, trailing, plan.heldFill);
  if (cfg.overflowMode === 'overlap' && !trailing) {
    const next = overlapResizeTarget(cfg, sizes, index, usableMain, travel, floor, cap);
    if ((next - base) * travel <= 0) return;
    const writes = new Map([[item.id, next]]);
    pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    return placementWrites(placedItems, writes, cfg, axis, usableMain);
  }
  const sizeFor = (grow: number): number => resizeTarget(base + grow, base, floor, cap, step);
  // `justify` re-spreads whatever free space the pane takes or gives back, so
  // the pane must move further than the seam.
  const trial = resizeTarget(want, base, floor, cap, undefined);
  const spreads = (roomy || travel < 0) && spreadsAt(trial);
  const grow =
    spreads && !roomy && travel < 0
      ? extentForTravel(seamAfterShrink, base, travel, floor) - base
      : spreads && roomy
        ? seamGrowth(travel, free, share)
        : travel;
  if (spreads)
    trace(
      'layout',
      `strip: ${cfg.justify} seam after ${childId} (${index + 1}/${placedItems.length}) travels ${travel}, pane grows ${grow} with ${free} free`,
    );
  const propose = (extent: number) => proposalsAt(extent, spreads);
  let extent = sizeFor(grow);
  if (spreads && step !== undefined) {
    const origin = positionAt(base, spreads);
    const distance = (candidate: number) =>
      Math.abs(positionAt(candidate, spreads) - origin - travel);
    extent = base;
    for (const candidate of [stepDown(base + grow, step), stepUp(base + grow, step)]) {
      const clamped = sizeFor(candidate - base);
      if (distance(clamped) < distance(extent)) extent = clamped;
    }
  }
  if (!spreads && step !== undefined && Math.abs(extent - want) > Math.abs(travel)) return;
  const next = admit(extent, spreads);
  if ((next - base) * travel <= 0) return;
  return propose(next);
}
