import type { LayoutItem, LayoutStrategy } from '../../../layout-types.js';
import { trace } from '../../../trace.js';
import { PACK_EPSILON } from '../../pack.js';
import { withPlacement } from '../../placement-of.js';
import { zoomedOf } from '../../zoom.js';
import type { StripConfig } from '../config.js';
import { effectiveMinAxis, fillsRow } from '../extent.js';
import { placedOf } from '../placed.js';
import { mainSizes, paneStart, resolvedMainRow, rowSpacing } from '../row.js';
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
import {
  extentForTravel,
  measuredResizeTarget,
  overlapResizeTarget,
  pointerTarget,
  seamGrowth,
} from './travel.js';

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
  const { sizes, budget, allocatedMain } = resolvedMainRow(placedItems, cfg, axis, usableMain);
  const row = {
    items,
    placed: placedItems,
    sizes,
    cfg,
    axis,
    main,
    usableMain,
    budget,
    allocatedMain,
  };
  const index = placedItems.indexOf(item);
  const { point, grabOffset } = event.payload;
  const centered =
    point && grabOffset ? { x: point.x - grabOffset.x, y: point.y - grabOffset.y } : point;
  const base = sizes[index] ?? 0;
  const want = pointerTarget(cfg, sizes, index, axis, usableMain, delta, centered);
  const travel = want - base;

  const invert = (
    proposalsAt: (extent: number, options?: StripConfig) => ReturnType<typeof placementWrites>,
    from: number,
    floor: number,
    cap: number,
    increasing = true,
    snapStep = true,
  ) => {
    const { step: _step, ...continuous } = cfg;
    const drawnAt = (extent: number, options: StripConfig) => {
      if (extent === from) return paneStart(cfg, sizes, index, usableMain) + base;
      const patches = new Map(
        proposalsAt(extent, options).map(({ id, patch }) => [String(id), patch]),
      );
      const draft = placedItems.map((pane) => {
        const patch = patches.get(pane.id);
        return patch ? withPlacement(pane, patch) : pane;
      });
      const drawn = mainSizes(draft, options, axis, usableMain);
      return paneStart(cfg, drawn, index, usableMain) + drawn[index]!;
    };
    return measuredResizeTarget(
      from,
      travel,
      floor,
      cap,
      (size) => drawnAt(size, continuous),
      snapStep ? step : undefined,
      (size) => drawnAt(size, cfg),
      increasing,
    );
  };
  const spacing = cfg.resizeMode === 'neighbor' ? undefined : rowSpacing(cfg, sizes, usableMain);
  const plan = seamPlan(row, index, spacing, travel, lockedFill);
  if (plan.blocked) return;

  if (plan.releaseOverlap) {
    const following = placedItems[index + 1];
    if (!following || following.lock?.resize || item.lock?.resize || travel <= 0) return;
    const from = sizes[index + 1]!;
    const floor = Math.min(from, effectiveMinAxis(following, axis));
    const proposalsAt = (extent: number, options = cfg) => {
      const writes = new Map([[following.id, extent]]);
      pinRest(placedItems, sizes, writes, options, axis, usableMain);
      return placementWrites(placedItems, writes, options, axis, usableMain);
    };
    const target = invert(proposalsAt, from, floor, from, false);
    if (target >= from) return;
    return proposalsAt(target);
  }

  if (plan.range) {
    const { lead, follow } = plan;
    const from = sizes[lead]!;
    const to = from + travel;
    const {
      range: { lo, hi },
      proposalsAt,
      admit,
    } = neighborResize(row, plan, plan.range);
    const actualOverlap =
      cfg.overflowMode === 'overlap' &&
      (fillsRow(placedItems[lead]!) || fillsRow(placedItems[follow]!));
    const target = actualOverlap
      ? invert(proposalsAt, from, from + lo, from + hi)
      : cfg.overflowMode === 'overlap'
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
  const negativeGap = (cfg.gap ?? 0) < 0;
  if (after && cfg.justify === 'end' && !overlapped && travel < 0) {
    const { admit, proposalsAt, limit } = endLeftResize(row, index, free);
    const requested = negativeGap ? invert(proposalsAt, 0, 0, limit, false, false) : -travel;
    const distance = admit(requested);
    if (distance <= 0) return;
    return proposalsAt(distance);
  }
  if (after && trailing && (roomy || travel > 0)) {
    if (after.lock?.resize) return;
    const { base: from, floor, cap, proposalsAt } = trailingResize(row, index, free);
    const target = negativeGap
      ? invert(proposalsAt, from, floor, cap, false)
      : resizeTarget(from - travel, from, floor, cap, step);
    if (!negativeGap && step !== undefined && Math.abs(target - (from - travel)) > Math.abs(travel))
      return;
    const to = admittedTarget(row, from, target, proposalsAt);
    if ((to - from) * travel >= 0) return;
    trace('layout', `strip: seam after ${childId} moved ${from - to} by resizing ${after.id}`);
    return proposalsAt(to);
  }

  if (item.lock?.resize) return;
  const { floor, cap, share, spreadsAt, seamAfterShrink, proposalsAt, positionAt, admit } =
    redistributeResize(row, index, free, trailing, plan.heldFill);
  if (cfg.overflowMode === 'overlap' && !trailing) {
    const overlapProposals = (extent: number, options = cfg) => {
      const writes = new Map([[item.id, extent]]);
      pinRest(placedItems, sizes, writes, options, axis, usableMain);
      return placementWrites(placedItems, writes, options, axis, usableMain);
    };
    const next = invert(overlapProposals, base, floor, cap);
    if ((next - base) * travel <= 0) return;
    return overlapProposals(next);
  }
  const sizeFor = (grow: number): number => resizeTarget(base + grow, base, floor, cap, step);
  // `justify` re-spreads whatever free space the pane takes or gives back, so
  // the pane must move further than the seam.
  const trial = resizeTarget(want, base, floor, cap, undefined);
  const spreads = (roomy || travel < 0) && spreadsAt(trial);
  const measured =
    negativeGap && cfg.justify !== 'start' && cfg.justify !== undefined && Number.isFinite(cap);
  const grow = measured
    ? invert((extent, options) => proposalsAt(extent, spreads, options), base, floor, cap) - base
    : spreads && !roomy && travel < 0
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
  if (!measured && spreads && step !== undefined) {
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
