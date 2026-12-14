import type { LayoutStrategy } from '../../../layout-types.js';
import { trace } from '../../../trace.js';
import { PACK_EPSILON } from '../../pack.js';
import { zoomedOf } from '../../zoom.js';
import { neighborRange } from '../bounds.js';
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
import { EPS, stepDown, stepOf, stepUp } from '../step.js';
import { pinRest, placementWrites, withWrites } from './stored.js';
import { seamGrowth, shareOut, steppedTarget } from './travel.js';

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
  const want = steppedTarget(cfg, sizes, index, axis, usableMain, delta, centered);

  if (cfg.resizeMode === 'neighbor') {
    const next = placedItems[index + 1];
    // Affordances are only emitted on non-last children, so a missing
    // neighbor means a caller-built event; there is nothing to pair with.
    if (!next) return;

    const baseA = sizes[index] ?? 0;
    const baseB = sizes[index + 1] ?? 0;
    const { lo, hi } = neighborRange(item, baseA, next, baseB, axis);
    let d: number;
    if (step === undefined) {
      d = Math.min(hi, Math.max(lo, delta));
    } else {
      let t = Math.round(want / step) * step;
      if (t > baseA + hi) t = stepDown(baseA + hi, step);
      if (t < baseA + lo) t = stepUp(baseA + lo, step);
      // A range narrower than one step holds no whole step to land on.
      if (t > baseA + hi + EPS || t < baseA + lo - EPS) return;
      d = t - baseA;
    }
    if (d === 0) return;

    // Two new sizes can move the rest of the row: a squeezed row rescales
    // against the new stored sum, and a row sized by preferredSize leaves that
    // path for the stored-size one. Pin whatever would move where it renders.
    const writes = new Map<string, number>([
      [item.id, baseA + d],
      [next.id, baseB - d],
    ]);
    pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    if (writes.size > 2)
      trace('layout', `strip: pinned ${writes.size - 2} panes beside ${childId}`);
    return placementWrites(placedItems, writes, cfg, axis, usableMain);
  }

  const base = sizes[index] ?? 0;

  const down = (v: number) => (step === undefined ? v : stepDown(v, step));
  const up = (v: number) => (step === undefined ? v : stepUp(v, step));
  const free =
    overlapSpacing(cfg, sizes, usableMain) === undefined
      ? usableMain - sizes.reduce((s, v) => s + v, 0)
      : 0;
  const roomy = free > PACK_EPSILON;
  const travel = want - base;

  const after = placedItems[index + 1];
  if (after && resizesTrailing(cfg, free)) {
    const from = sizes[index + 1] ?? 0;
    const floor = Math.min(from, effectiveMinAxis(after, axis));
    const cap = Math.min(from + free, effectiveMaxAxis(after, axis) ?? Number.POSITIVE_INFINITY);
    let to = from - travel;
    if (step !== undefined) to = Math.round(to / step) * step;
    if (to < floor) to = up(floor);
    if (to > cap) to = Math.max(from, down(cap));
    if ((to - from) * travel >= 0) return;
    const writes = new Map<string, number>([[after.id, to]]);
    pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    trace('layout', `strip: seam after ${childId} moved ${from - to} by resizing ${after.id}`);
    return placementWrites(placedItems, writes, cfg, axis, usableMain);
  }

  const min = effectiveMinAxis(item, axis);
  const max = effectiveMaxAxis(item, axis);
  const otherMinSum = placedItems
    .filter((it) => it.id !== childId)
    .reduce((s, it) => s + effectiveMinAxis(it, axis), 0);
  // A sibling ceiling tighter than this child's own min must not win: floor
  // last, so the row overflows rather than writing a size the child forbids.
  const ceiling =
    cfg.overflowMode === 'scroll'
      ? (max ?? Math.max(base, usableMain - otherMinSum))
      : usableMain - otherMinSum;
  const sizeFor = (grow: number): number => {
    let v = step === undefined ? base + grow : Math.round((base + grow) / step) * step;
    if (v > ceiling) v = down(ceiling);
    if (v < min) v = up(min);
    if (max !== undefined && v > max) v = down(max);
    return v;
  };
  const share = leadShare(cfg, index, placedItems.length);
  // `justify` re-spreads whatever free space the pane takes or gives back, so
  // the pane must move further than the seam. A full row only opens free
  // space when the others hold rather than fill what the pane gives up.
  const opens = (size: number) =>
    freeOf(
      withWrites(placedItems, new Map([[childId as string, size]]), cfg, axis, usableMain),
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
  if ((next - base) * delta < 0) return;
  if (step !== undefined && next === base) return;

  const writes = new Map<string, number>([[childId as string, next]]);
  const landed = mainSizes(
    withWrites(placedItems, writes, cfg, axis, usableMain),
    cfg,
    axis,
    usableMain,
  );
  const seamAt = (s: number[]) => paneStart(cfg, s, index, usableMain) + (s[index] ?? 0);
  if (roomy) {
    // Growth the free space cannot cover comes out of the other panes.
    const over = next - base - free;
    if (over > 1e-6) {
      for (const [id, size] of shareOut(placedItems, sizes, index, over, axis)) {
        writes.set(id, size);
      }
    }
    pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
  } else if (
    Math.abs((landed[index] ?? 0) - next) > 1e-6 ||
    (!spreads && Math.abs(seamAt(landed) - seamAt(sizes) - (next - base)) > 1e-6)
  ) {
    // The seam would miss the pointer: a squeezed row rescales, a pane before
    // it sized to fill takes up the change, or `end` opens it before the row.
    // The panes after the seam take the delta instead, and the rest hold.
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
