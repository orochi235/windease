import type { LayoutItem } from '../../../layout-types.js';
import { PACK_EPSILON } from '../../pack.js';
import { withPlacement } from '../../placement-of.js';
import { fullEndFloor, neighborRange, resizeCeiling, seamPair } from '../bounds.js';
import type { StripConfig } from '../config.js';
import {
  effectiveMaxAxis,
  effectiveMinAxis,
  explicitAxis,
  fillsRow,
  requestedAxis,
  shareAxis,
} from '../extent.js';
import { placedOf } from '../placed.js';
import {
  leadShare,
  mainSizes,
  overAsks,
  paneStart,
  requestedRowAxis,
  type rowSpacing,
  sizedByHints,
} from '../row.js';
import { EPS, resizeTarget, stepDown, stepOf, stepUp } from '../step.js';
import { pinRest, placementWrites, withNominalWrites } from './stored.js';
import { shareOut } from './travel.js';

export type StripRow = {
  items: LayoutItem[];
  placed: LayoutItem[];
  sizes: number[];
  cfg: StripConfig;
  axis: 'x' | 'y';
  main: number;
  usableMain: number;
  budget: number;
  allocatedMain: number;
};

type ProposalsAt = (extent: number) => ReturnType<typeof placementWrites>;

/** The values a stepped drag can land on, walking from where it starts. */
type Stops = {
  /** The last stop at or before `value`. */
  before: (value: number) => number;
  /** The first stop past `value`. */
  after: (value: number) => number;
};

/** Whole multiples of `step`, walked in `direction`. */
function wholeSteps(step: number, direction: number): Stops {
  return {
    before: (value) => (direction > 0 ? stepDown(value, step) : stepUp(value, step)),
    after: (value) => {
      const first = direction > 0 ? stepUp(value, step) : stepDown(value, step);
      return (first - value) * direction > EPS ? first : first + direction * step;
    },
  };
}

/** Farthest extent whose stored writes keep the same panes in the row. `stops`
 *  says where a stepped drag can land, by default on whole steps. */
export function admittedTarget(
  row: StripRow,
  base: number,
  target: number,
  proposalsAt: ProposalsAt,
  approachAt?: ProposalsAt,
  stops?: Stops,
): number {
  const { items, placed, cfg, axis, main } = row;
  if (cfg.overflowMode !== 'unplaced' || target === base) return target;
  const draftFor = (writes: ReturnType<typeof placementWrites>) => {
    const changes = new Map(writes.map(({ id, patch }) => [String(id), patch]));
    return items.map((item) => {
      const patch = changes.get(item.id);
      return patch ? withPlacement(item, patch) : item;
    });
  };
  const keepsRow = (draft: LayoutItem[]) => {
    const admitted = placedOf(draft, cfg, axis, main).placed;
    return admitted.length === placed.length && admitted.every((it, i) => it.id === placed[i]?.id);
  };

  const direction = Math.sign(target - base);
  let changed = target;
  const draft = draftFor(proposalsAt(target));
  if (keepsRow(draft)) {
    if (
      !approachAt ||
      !draft.some(
        (item, i) => explicitAxis(item, axis) === 0 && requestedAxis(items[i]!, axis) === undefined,
      )
    )
      return target;
    // A zero share becomes a pixel size. Check the approach to zero before
    // snapping: a step or End may otherwise jump over a pane being withheld.
    const probe = Math.max(PACK_EPSILON * 2, Math.abs(target) * Number.EPSILON * 2);
    changed = target - direction * Math.min(probe, Math.abs(target - base) / 2);
    if (keepsRow(draftFor(approachAt(changed)))) return target;
  }

  const step = stepOf(cfg);
  const landings = step === undefined ? undefined : (stops ?? wholeSteps(step, direction));
  let held = base;
  for (let i = 0; i < 40; i++) {
    const midpoint = (held + changed) / 2;
    let extent = landings ? landings.before(midpoint) : midpoint;
    if (landings && (extent - held) * direction <= EPS) extent = landings.after(held);
    if ((extent - held) * direction <= EPS || (changed - extent) * direction <= EPS) break;
    if (keepsRow(draftFor(proposalsAt(extent)))) held = extent;
    else changed = extent;
  }
  return Math.abs(held - base) <= PACK_EPSILON ? base : held;
}

/**
 * Fill panes cannot carry a stored write. Route a seam through the writable
 * side when the mode would otherwise target just the fill pane. A pair can
 * trade only while its fill receives the entire change in available space.
 */
export function seamPlan(
  row: StripRow,
  index: number,
  spacing: ReturnType<typeof rowSpacing> | undefined,
  travel: number,
  lockedFill: readonly LayoutItem[],
) {
  const { placed, sizes, cfg, axis, usableMain, budget, allocatedMain } = row;
  const free = spacing?.free ?? 0;
  const trailing = spacing?.trailing ?? false;
  const neighbor = cfg.resizeMode === 'neighbor';
  const { lead, follow } = neighbor
    ? seamPair(placed, index, axis)
    : { lead: index, follow: index + 1 };
  const leadingFill = fillsRow(placed[lead]!);
  const after = placed[follow];
  const followingFill = after !== undefined && fillsRow(after);
  const following = trailing && (free > PACK_EPSILON || travel > 0);
  const singleLeading = cfg.overflowMode === 'scroll' || cfg.overflowMode === 'overlap';
  const slack = usableMain - allocatedMain;
  const overBudget = budget > usableMain + PACK_EPSILON;
  const full = !overBudget && Math.abs(slack) <= PACK_EPSILON;
  const releaseOverlap =
    !neighbor && cfg.overflowMode === 'overlap' && overBudget && leadingFill && !followingFill;
  const pair = neighbor || (full && (following ? followingFill : singleLeading && leadingFill));
  let range: ReturnType<typeof neighborRange> | undefined;
  if (pair && after) {
    range = neighborRange(placed[lead]!, sizes[lead]!, after, sizes[follow]!, axis);
    if (leadingFill || followingFill) {
      if ((leadingFill && followingFill) || overBudget || slack > PACK_EPSILON) {
        range = { lo: 0, hi: 0, reachesFloorA: false, reachesFloorB: false };
      } else {
        const hinted = sizedByHints(placed, axis);
        let canGrowFill = true;
        let canShrinkFill = true;
        for (const [i, item] of placed.entries()) {
          if (
            i === lead ||
            i === follow ||
            requestedRowAxis(item, axis, cfg, hinted) !== undefined ||
            shareAxis(item, axis) !== undefined
          )
            continue;
          const size = sizes[i]!;
          if (size < (effectiveMaxAxis(item, axis) ?? Infinity)) canGrowFill = false;
          if (size > effectiveMinAxis(item, axis)) canShrinkFill = false;
        }
        if (!(leadingFill ? canShrinkFill : canGrowFill)) {
          range.lo = 0;
          range.reachesFloorA = false;
        }
        if (!(leadingFill ? canGrowFill : canShrinkFill)) {
          range.hi = 0;
          range.reachesFloorB = false;
        }
      }
    }
  }
  // Shrinking a full row has to give its space to recipients after the seam.
  // A locked fill cannot take the excess left over after those recipients cap.
  const heldFill =
    !pair &&
    free <= PACK_EPSILON &&
    lockedFill.some((item) => {
      const slot = placed.indexOf(item);
      return slot >= 0 && sizes[slot]! < (effectiveMaxAxis(item, axis) ?? Infinity);
    });
  return {
    range,
    lead,
    follow,
    heldFill,
    releaseOverlap,
    blocked: !pair && following && followingFill,
  };
}

/** The proposals and endpoints shared by the neighbor seam and its drag. */
export function neighborResize(
  row: StripRow,
  { lead, follow }: ReturnType<typeof seamPair>,
  range: ReturnType<typeof neighborRange>,
) {
  const { placed, sizes, cfg, axis, usableMain } = row;
  const a = placed[lead]!;
  const b = placed[follow]!;
  const base = sizes[lead]!;
  const next = sizes[follow]!;
  const proposalsAt = (extent: number, options = cfg) => {
    const writes = new Map([
      [a.id, extent],
      [b.id, next + base - extent],
    ]);
    pinRest(placed, sizes, writes, options, axis, usableMain);
    return placementWrites(placed, writes, options, axis, usableMain);
  };
  const { step: _step, ...continuous } = cfg;
  const admit = (extent: number) =>
    admittedTarget(row, base, extent, proposalsAt, (size) => proposalsAt(size, continuous));
  if (cfg.overflowMode !== 'unplaced') return { range, proposalsAt, admit };

  const step = stepOf(cfg);
  const floor = resizeTarget(base + range.lo, base, base + range.lo, base, step);
  const cap = resizeTarget(base + range.hi, base, base, base + range.hi, step);
  const min = admit(floor);
  const max = admit(cap);
  return {
    range: {
      lo: min - base,
      hi: max - base,
      reachesFloorA: range.reachesFloorA && min <= floor + EPS,
      reachesFloorB: range.reachesFloorB && max >= cap - EPS,
    },
    proposalsAt,
    admit,
  };
}

/** The following pane's extent and writes when an end-aligned seam resizes it. */
export function trailingResize(row: StripRow, index: number, free: number) {
  const { placed, sizes, cfg, axis, usableMain } = row;
  const pane = placed[index + 1]!;
  const base = sizes[index + 1]!;
  const floor = Math.min(base, effectiveMinAxis(pane, axis));
  const cap = Math.min(
    base + Math.max(0, free),
    Math.max(base, effectiveMaxAxis(pane, axis) ?? Number.POSITIVE_INFINITY),
  );
  const proposalsAt = (extent: number, options = cfg) => {
    const writes = new Map([[pane.id, extent]]);
    pinRest(placed, sizes, writes, options, axis, usableMain);
    return placementWrites(placed, writes, options, axis, usableMain);
  };
  return { base, floor, cap, proposalsAt };
}

/** Leftward travel first consumes slack or overflow, then trades widths at the
 * trailing anchor. A single drag can cross the full-row boundary. */
export function endLeftResize(row: StripRow, index: number, free: number) {
  const { placed, sizes, cfg, axis, usableMain } = row;
  const a = placed[index]!;
  const b = placed[index + 1]!;
  const aSize = sizes[index]!;
  const bSize = sizes[index + 1]!;
  const roomy = free > PACK_EPSILON;
  const aRoom = a.lock?.resize ? 0 : Math.max(0, aSize - effectiveMinAxis(a, axis));
  const bRoom = b.lock?.resize ? 0 : Math.max(0, (effectiveMaxAxis(b, axis) ?? Infinity) - bSize);
  const first = roomy ? Math.min(free, bRoom) : Math.min(Math.max(0, -free), aRoom);
  const full = [...sizes];
  if (roomy) full[index + 1] = bSize + first;
  else full[index] = aSize - first;
  const trade =
    first + PACK_EPSILON >= Math.abs(free) && !a.lock?.resize
      ? full[index]! - fullEndFloor(placed, full, index, axis, stepOf(cfg))
      : 0;
  const limit = first + trade;
  const { step: _step, ...continuous } = cfg;
  const proposalsAt = (distance: number, options = cfg) => {
    const initial = Math.min(first, distance);
    const exchanged = Math.max(0, distance - first);
    const writes = new Map<string, number>();
    if (roomy && initial > 0) writes.set(b.id, bSize + initial);
    const aNext = aSize - (roomy ? 0 : initial) - exchanged;
    if (aNext !== aSize) writes.set(a.id, aNext);
    if (exchanged > 0) {
      const recipients = shareOut(placed, full, index, -exchanged, axis, false, stepOf(options));
      for (let i = index + 1; i < placed.length; i++) {
        const item = placed[i]!;
        const next = recipients.get(item.id)!;
        if (Math.abs(next - sizes[i]!) > PACK_EPSILON) writes.set(item.id, next);
      }
    }
    pinRest(placed, sizes, writes, options, axis, usableMain);
    return placementWrites(placed, writes, options, axis, usableMain);
  };
  const step = stepOf(cfg);
  const offset = roomy ? first : 0;
  const snap = (distance: number) => {
    if (step === undefined) return Math.min(distance, limit);
    const next =
      roomy && first > 0
        ? resizeTarget(bSize + distance, bSize, bSize, bSize + first, step) - bSize
        : 0;
    const leading =
      limit > offset
        ? offset +
          aSize -
          resizeTarget(aSize - (distance - offset), aSize, aSize - (limit - offset), aSize, step)
        : 0;
    let target = 0;
    for (const candidate of [next, leading]) {
      if (Math.abs(candidate - distance) <= Math.abs(target - distance)) target = candidate;
    }
    return Math.min(target, limit);
  };
  // The following pane lands on whole steps while it takes up free space, then
  // the leading pane does. Neither has to start on one.
  const stops: Stops | undefined =
    step === undefined
      ? undefined
      : {
          before: (distance) => {
            const traded = offset + aSize - stepUp(aSize - (distance - offset), step);
            if (distance > offset && traded > offset) return traded;
            return Math.max(0, stepDown(bSize + Math.min(distance, offset), step) - bSize);
          },
          after: (distance) => {
            const grown = stepDown(bSize + distance, step) + step - bSize;
            if (grown <= offset + EPS) return grown;
            const traded = Math.max(0, distance - offset);
            return offset + aSize - (stepUp(aSize - traded, step) - step);
          },
        };
  const admit = (distance: number) =>
    admittedTarget(
      row,
      0,
      snap(distance),
      proposalsAt,
      (travel) => proposalsAt(travel, continuous),
      stops,
    );
  return { limit, admit, proposalsAt };
}

/** The leading pane's limits and writes when others can absorb its size change. */
export function redistributeResize(
  row: StripRow,
  index: number,
  free: number,
  trailing: boolean,
  heldFill: boolean,
) {
  const { placed, sizes, cfg, axis, usableMain } = row;
  const pane = placed[index]!;
  const base = sizes[index]!;
  const roomy = free > PACK_EPSILON;
  const floor =
    (!roomy && trailing) || heldFill
      ? fullEndFloor(placed, sizes, index, axis, stepOf(cfg))
      : Math.min(base, effectiveMinAxis(pane, axis));
  const cap = resizeCeiling(pane, base, placed, sizes, axis, usableMain, cfg);
  const nominalAt = (extent: number) =>
    withNominalWrites(placed, new Map([[pane.id, extent]]), cfg, axis, usableMain);
  const seamAt = (extents: number[]) =>
    paneStart(cfg, extents, index, usableMain) + extents[index]!;
  const share = leadShare(cfg, index, placed.length);
  const proposalsAt = (extent: number, spreads: boolean, options = cfg) => {
    const writes = new Map([[pane.id, extent]]);
    if (cfg.overflowMode === 'scroll') {
      pinRest(placed, sizes, writes, options, axis, usableMain);
      return placementWrites(placed, writes, options, axis, usableMain);
    }
    const nominal = nominalAt(extent);
    const landed = mainSizes(nominal, cfg, axis, usableMain);
    const delta = extent - base;
    // A squeezed row or leading fill pane can move the seam the wrong amount.
    // Give the delta to other panes, using those after the seam first.
    const distribute = roomy
      ? delta - free > 1e-6
      : placed.some(
          (item, i) => item.lock?.resize === true && Math.abs((landed[i] ?? 0) - sizes[i]!) > 1e-6,
        ) ||
        Math.abs((landed[index] ?? 0) - extent) > 1e-6 ||
        (delta > 0 && overAsks(nominal, cfg, axis, usableMain)) ||
        (!spreads && Math.abs(seamAt(landed) - seamAt(sizes) - delta) > 1e-6) ||
        (delta < 0 &&
          share > 0 &&
          sizes.slice(0, index).some((size, i) => landed[i]! > size + 1e-6));
    if (distribute) {
      const out = shareOut(
        placed,
        sizes,
        index,
        roomy ? delta - free : delta,
        axis,
        delta > 0,
        stepOf(options),
      );
      placed.forEach((item, i) => {
        const size = out.get(item.id);
        if (size !== undefined && Math.abs(size - sizes[i]!) > PACK_EPSILON) {
          writes.set(item.id, size);
        }
      });
    }
    if (roomy || distribute) pinRest(placed, sizes, writes, options, axis, usableMain);
    return placementWrites(placed, writes, options, axis, usableMain);
  };
  const sizesAt = (extent: number, spreads: boolean) => {
    if (extent === base) return sizes;
    const writes = new Map(
      proposalsAt(extent, spreads).map(({ id, patch }) => [String(id), patch]),
    );
    const draft = placed.map((item) => {
      const patch = writes.get(item.id);
      return patch ? withPlacement(item, patch) : item;
    });
    return mainSizes(draft, cfg, axis, usableMain);
  };
  const positionAt = (extent: number, spreads: boolean) => seamAt(sizesAt(extent, spreads));
  const seamAfterShrink = (extent: number) => positionAt(extent, true);
  const spreadsAt = (extent: number) =>
    share > 0 &&
    share < 1 &&
    (roomy ||
      (extent < base &&
        usableMain - sizesAt(extent, true).reduce((sum, size) => sum + size, 0) > PACK_EPSILON));
  const { step: _step, ...continuous } = cfg;
  const admit = (extent: number, spreads: boolean) =>
    admittedTarget(
      row,
      base,
      extent,
      (size) => proposalsAt(size, spreads),
      (size) => proposalsAt(size, spreads, continuous),
    );
  return { base, floor, cap, share, spreadsAt, seamAfterShrink, proposalsAt, positionAt, admit };
}
