import type { LayoutStrategy } from '../../../layout-types.js';
import { trace } from '../../../trace.js';
import { PACK_EPSILON } from '../../pack.js';
import { zoomedOf } from '../../zoom.js';
import { fullEndFloor, resizeCeiling } from '../bounds.js';
import type { StripConfig } from '../config.js';
import { effectiveMaxAxis, effectiveMinAxis } from '../extent.js';
import { placedOf } from '../placed.js';
import { leadShare, mainSizes, overlapSpacing, paneStart, resizesTrailing } from '../row.js';
import { resizeTarget, stepOf } from '../step.js';
import { admittedTarget, neighborResize } from './admission.js';
import { pinRest, placementWrites, withNominalWrites } from './stored.js';
import {
  extentForTravel,
  overlapResizeTarget,
  seamGrowth,
  shareOut,
  steppedTarget,
} from './travel.js';

type Dispatch = NonNullable<LayoutStrategy<void, string>['dispatchAffordance']>;
type DispatchContext = Parameters<Dispatch>[0];
type DispatchResult = ReturnType<Dispatch>;
/** `stripStrategy.dispatchAffordance`: turns a seam drag into placement writes. */
export function dispatchStrip({
  event,
  affordance,
  items,
  container,
  options,
}: DispatchContext): DispatchResult {
  if (event.kind !== 'drag') return;
  if (affordance.kind !== 'resize-x' && affordance.kind !== 'resize-y') return;
  const childId = affordance.childId;
  if (!childId) return;
  const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
  const delta = axis === 'x' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);

  const cfg = options as StripConfig;
  const step = stepOf(cfg);
  if (delta === 0 && !(step !== undefined && event.payload.point)) return;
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
  const want = steppedTarget(cfg, sizes, index, axis, usableMain, delta, centered);
  const travel = want - base;
  const overlapped = overlapSpacing(cfg, sizes, usableMain) !== undefined;

  if (cfg.resizeMode === 'neighbor') {
    // Affordances are only emitted on non-last children, so a missing
    // neighbor means a caller-built event; there is nothing to pair with.
    if (!placedItems[index + 1]) return;

    const {
      range: { lo, hi },
      proposalsAt,
    } = neighborResize(row, index);
    const target =
      cfg.overflowMode === 'overlap'
        ? overlapResizeTarget(cfg, sizes, index, usableMain, travel, base + lo, base + hi, true)
        : resizeTarget(want, base, base + lo, base + hi, step);
    if ((target - base) * travel <= 0) return;

    const admitted = admittedTarget(row, base, target, proposalsAt);
    if (admitted === base) return;
    const proposals = proposalsAt(admitted);
    if (proposals.length > 2)
      trace('layout', `strip: pinned ${proposals.length - 2} panes beside ${childId}`);
    return proposals;
  }

  const free = usableMain - sizes.reduce((s, v) => s + v, 0);
  const roomy = free > PACK_EPSILON;
  const trailing = !overlapped && resizesTrailing(cfg, free);

  const after = placedItems[index + 1];
  if (after && trailing && (roomy || travel > 0)) {
    if (after.lock?.resize) return;
    const from = sizes[index + 1] ?? 0;
    const floor = Math.min(from, effectiveMinAxis(after, axis));
    const cap = Math.min(
      from + Math.max(0, free),
      Math.max(from, effectiveMaxAxis(after, axis) ?? Number.POSITIVE_INFINITY),
    );
    const proposalsAt = (extent: number) => {
      const writes = new Map<string, number>([[after.id, extent]]);
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
      return placementWrites(placedItems, writes, cfg, axis, usableMain);
    };
    const to = admittedTarget(
      row,
      from,
      resizeTarget(from - travel, from, floor, cap, step),
      proposalsAt,
    );
    if ((to - from) * travel >= 0) return;
    trace('layout', `strip: seam after ${childId} moved ${from - to} by resizing ${after.id}`);
    return proposalsAt(to);
  }

  if (item.lock?.resize) return;
  const floor =
    !roomy && trailing
      ? fullEndFloor(placedItems, sizes, index, axis)
      : Math.min(base, effectiveMinAxis(item, axis));
  const cap = resizeCeiling(item, base, placedItems, sizes, axis, usableMain, cfg);
  if (cfg.overflowMode === 'overlap' && !trailing) {
    const next = overlapResizeTarget(cfg, sizes, index, usableMain, travel, floor, cap);
    if ((next - base) * travel <= 0) return;
    const writes = new Map([[item.id, next]]);
    pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    return placementWrites(placedItems, writes, cfg, axis, usableMain);
  }
  const sizeFor = (grow: number): number => resizeTarget(base + grow, base, floor, cap, step);
  const share = leadShare(cfg, index, placedItems.length);
  const seamAt = (s: number[]) => paneStart(cfg, s, index, usableMain) + (s[index] ?? 0);
  const nominal = (writes: ReadonlyMap<string, number>) =>
    mainSizes(withNominalWrites(placedItems, writes, cfg, axis, usableMain), cfg, axis, usableMain);
  const nominalAt = (extent: number) => nominal(new Map([[childId, extent]]));
  const seamAfterShrink = (extent: number) =>
    extent === base ? seamAt(sizes) : seamAt(nominalAt(extent));
  // A centered or distributed row only opens slack after its fill panes hit
  // their limits. Find where the seam lands across that change in slope.
  const opensSlack =
    share > 0 &&
    share < 1 &&
    !roomy &&
    travel < 0 &&
    usableMain - nominalAt(sizeFor(travel)).reduce((sum, size) => sum + size, 0) > PACK_EPSILON;
  const spreads = share > 0 && share < 1 && (roomy || opensSlack);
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
  const proposalsAt = (next: number) => {
    // A pane stored under its floor (a minimized group) sits outside the range
    // above; clamping into it would move the seam against the pointer.
    const writes = new Map<string, number>([[childId, next]]);
    const landed = nominal(writes);
    if (roomy) {
      // Outside scroll mode, growth beyond the free space comes from other panes.
      const over = next - base - free;
      if (cfg.overflowMode !== 'scroll' && over > 1e-6) {
        const out = shareOut(placedItems, sizes, index, over, axis);
        placedItems.forEach((pane, i) => {
          const size = out.get(pane.id);
          if (size !== undefined && Math.abs(size - sizes[i]!) > PACK_EPSILON) {
            writes.set(pane.id, size);
          }
        });
      }
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    } else if (
      placedItems.some(
        (it, i) => it.lock?.resize === true && Math.abs((landed[i] ?? 0) - (sizes[i] ?? 0)) > 1e-6,
      ) ||
      Math.abs((landed[index] ?? 0) - next) > 1e-6 ||
      (!spreads && Math.abs(seamAt(landed) - seamAt(sizes) - (next - base)) > 1e-6)
    ) {
      // The seam would miss the pointer: a squeezed row rescales, a pane before
      // it sized to fill takes up the change, or `end` opens it before the row.
      // The unlocked panes after the seam take the delta first. Hold any
      // indirectly affected locked pane at its current extent.
      const out = shareOut(placedItems, sizes, index, next - base, axis);
      placedItems.forEach((it, i) => {
        const v = out.get(it.id);
        if (v !== undefined && Math.abs(v - (sizes[i] ?? 0)) > 1e-6) writes.set(it.id, v);
      });
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
      trace('layout', `strip: ${childId} took ${next - base} from ${writes.size - 1} panes`);
    }
    return placementWrites(placedItems, writes, cfg, axis, usableMain);
  };
  const next = admittedTarget(row, base, sizeFor(grow), proposalsAt);
  if ((next - base) * travel <= 0) return;
  return proposalsAt(next);
}
