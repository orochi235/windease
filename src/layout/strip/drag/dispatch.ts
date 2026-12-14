import type { LayoutPlacement, LayoutStrategy } from '../../../layout-types.js';
import { trace } from '../../../trace.js';
import { PACK_EPSILON } from '../../pack.js';
import { withPlacement } from '../../placement-of.js';
import { zoomedOf } from '../../zoom.js';
import { fullEndFloor, neighborRange, resizeCeiling } from '../bounds.js';
import type { StripConfig } from '../config.js';
import { effectiveMaxAxis, effectiveMinAxis } from '../extent.js';
import { placedOf } from '../placed.js';
import {
  freeOf,
  leadShare,
  mainSizes,
  overlapSpacing,
  paneStart,
  resizesTrailing,
} from '../row.js';
import { EPS, resizeTarget, stepDown, stepOf, stepUp } from '../step.js';
import { pinRest, placementWrites, withNominalWrites } from './stored.js';
import { overlapTarget, seamGrowth, shareOut, steppedTarget } from './travel.js';

type Dispatch = NonNullable<LayoutStrategy<void, string>['dispatchAffordance']>;
type DispatchContext = Parameters<Dispatch>[0];
type DispatchResult = ReturnType<Dispatch>;
type Proposals = ReturnType<typeof placementWrites>;

/** Clamp a neighbor drag where its stored writes would admit a different row. */
function preserveAdmission(
  base: number,
  target: number,
  step: number | undefined,
  proposalsAt: (extent: number) => Proposals,
  stillAdmitted: (proposals: Proposals) => boolean,
): Proposals {
  const proposed = proposalsAt(target);
  if (stillAdmitted(proposed)) return proposed;
  const direction = Math.sign(target - base);
  let held = base;
  let changed = target;
  let best: Proposals = [];
  for (let i = 0; i < 40; i++) {
    const midpoint = (held + changed) / 2;
    const extent =
      step === undefined
        ? midpoint
        : direction > 0
          ? stepDown(midpoint, step)
          : stepUp(midpoint, step);
    if ((extent - held) * direction <= EPS || (changed - extent) * direction <= EPS) break;
    const candidate = proposalsAt(extent);
    if (stillAdmitted(candidate)) {
      held = extent;
      best = candidate;
    } else {
      changed = extent;
    }
  }
  return best;
}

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
  if (delta === 0) return;

  const cfg = options as StripConfig;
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
  const index = placedItems.indexOf(item);
  const step = stepOf(cfg);
  const { point, grabOffset } = event.payload;
  const centered =
    point && grabOffset ? { x: point.x - grabOffset.x, y: point.y - grabOffset.y } : point;
  const base = sizes[index] ?? 0;
  const want = steppedTarget(cfg, sizes, index, axis, usableMain, delta, centered);
  const travel = want - base;
  const overlapped = overlapSpacing(cfg, sizes, usableMain) !== undefined;

  if (cfg.resizeMode === 'neighbor') {
    const next = placedItems[index + 1];
    // Affordances are only emitted on non-last children, so a missing
    // neighbor means a caller-built event; there is nothing to pair with.
    if (!next) return;

    const baseB = sizes[index + 1] ?? 0;
    const { lo, hi } = neighborRange(item, base, next, baseB, axis);
    const desired = overlapped
      ? overlapTarget(cfg, sizes, index, usableMain, travel, base + (travel < 0 ? lo : hi), true)
      : want;
    const target = resizeTarget(desired, base, base + lo, base + hi, step);
    if ((target - base) * travel <= 0) return;

    const proposalsAt = (extent: number) => {
      const shift = extent - base;
      const writes = new Map<string, number>([
        [item.id, extent],
        [next.id, baseB - shift],
      ]);
      // A squeezed or hint-sized row can reallocate untouched panes.
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
      return placementWrites(placedItems, writes, cfg, axis, usableMain);
    };
    const stillAdmitted = (proposals: Proposals) => {
      const changes = new Map<string, LayoutPlacement>(
        proposals.map(({ id, patch }) => [id, patch]),
      );
      const draft = items.map((it) => {
        const patch = changes.get(it.id);
        return patch === undefined ? it : withPlacement(it, patch);
      });
      const admitted = placedOf(draft, cfg, axis, main).placed;
      return (
        admitted.length === placedItems.length &&
        admitted.every((it, i) => it.id === placedItems[i]?.id)
      );
    };
    const proposals =
      cfg.overflowMode === 'unplaced'
        ? preserveAdmission(base, target, step, proposalsAt, stillAdmitted)
        : proposalsAt(target);
    if (proposals.length > 2)
      trace('layout', `strip: pinned ${proposals.length - 2} panes beside ${childId}`);
    return proposals;
  }

  const free = usableMain - sizes.reduce((s, v) => s + v, 0);
  const roomy = free > PACK_EPSILON;

  const after = placedItems[index + 1];
  if (after && !overlapped && resizesTrailing(cfg, free) && (roomy || travel > 0)) {
    if (after.lock?.resize) return;
    const from = sizes[index + 1] ?? 0;
    const floor = Math.min(from, effectiveMinAxis(after, axis));
    const cap = Math.min(
      from + Math.max(0, free),
      Math.max(from, effectiveMaxAxis(after, axis) ?? Number.POSITIVE_INFINITY),
    );
    const to = resizeTarget(from - travel, from, floor, cap, step);
    if ((to - from) * travel >= 0) return;
    const writes = new Map<string, number>([[after.id, to]]);
    pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    trace('layout', `strip: seam after ${childId} moved ${from - to} by resizing ${after.id}`);
    return placementWrites(placedItems, writes, cfg, axis, usableMain);
  }

  if (item.lock?.resize) return;
  const floor =
    !overlapped && !roomy && resizesTrailing(cfg, free)
      ? fullEndFloor(placedItems, sizes, index, axis)
      : Math.min(base, effectiveMinAxis(item, axis));
  const cap = resizeCeiling(item, base, placedItems, sizes, axis, usableMain, cfg);
  if (overlapped) {
    const limit = travel < 0 ? floor : Math.max(base, cap);
    const want = overlapTarget(cfg, sizes, index, usableMain, travel, limit);
    const next = resizeTarget(want, base, floor, cap, step);
    if ((next - base) * travel <= 0) return;
    const writes = new Map([[item.id, next]]);
    pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    return placementWrites(placedItems, writes, cfg, axis, usableMain);
  }
  const sizeFor = (grow: number): number => resizeTarget(base + grow, base, floor, cap, step);
  const share = leadShare(cfg, index, placedItems.length);
  // `justify` re-spreads whatever free space the pane takes or gives back, so
  // the pane must move further than the seam. A full row only opens free
  // space when the others hold rather than fill what the pane gives up.
  const opens = (size: number) =>
    freeOf(
      withNominalWrites(placedItems, new Map([[childId as string, size]]), cfg, axis, usableMain),
      cfg,
      axis,
      usableMain,
    ) > PACK_EPSILON;
  const spreads = share > 0 && share < 1 && (roomy || (travel < 0 && opens(sizeFor(travel))));
  const grow = spreads ? seamGrowth(travel, free, share) : travel;
  if (spreads)
    trace(
      'layout',
      `strip: ${cfg.justify} seam after ${childId} (${index + 1}/${placedItems.length}) travels ${travel}, pane grows ${grow} with ${free} free`,
    );
  const next = sizeFor(grow);
  // A pane stored under its floor (a minimized group) sits outside the range
  // above; clamping into it would move the seam against the pointer.
  if ((next - base) * travel <= 0) return;

  const writes = new Map<string, number>([[childId as string, next]]);
  const landed = mainSizes(
    withNominalWrites(placedItems, writes, cfg, axis, usableMain),
    cfg,
    axis,
    usableMain,
  );
  const seamAt = (s: number[]) => paneStart(cfg, s, index, usableMain) + (s[index] ?? 0);
  if (roomy) {
    // Outside scroll mode, growth beyond the free space comes from other panes.
    const over = next - base - free;
    if (cfg.overflowMode !== 'scroll' && over > 1e-6) {
      for (const [id, size] of shareOut(placedItems, sizes, index, over, axis)) {
        writes.set(id, size);
      }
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
}
