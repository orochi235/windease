import type { Affordance, LayoutItem } from '../../../layout-types.js';
import { PACK_EPSILON } from '../../pack.js';
import { withPlacement } from '../../placement-of.js';
import { fullEndFloor, neighborRange, resizeCeiling } from '../bounds.js';
import type { StripConfig } from '../config.js';
import { effectiveMaxAxis, effectiveMinAxis, explicitAxis, requestedAxis } from '../extent.js';
import { placedOf } from '../placed.js';
import { leadShare, mainSizes, paneStart } from '../row.js';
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
};

type ProposalsAt = (extent: number) => ReturnType<typeof placementWrites>;

/** Farthest extent whose stored writes keep the same panes in the row. */
export function admittedTarget(
  row: StripRow,
  base: number,
  target: number,
  proposalsAt: ProposalsAt,
  approachAt?: ProposalsAt,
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
  let held = base;
  for (let i = 0; i < 40; i++) {
    const midpoint = (held + changed) / 2;
    const extent =
      step === undefined
        ? midpoint
        : direction > 0
          ? stepDown(midpoint, step)
          : stepUp(midpoint, step);
    if ((extent - held) * direction <= EPS || (changed - extent) * direction <= EPS) break;
    if (keepsRow(draftFor(proposalsAt(extent)))) held = extent;
    else changed = extent;
  }
  return Math.abs(held - base) <= PACK_EPSILON ? base : held;
}

/** The proposals and endpoints shared by the neighbor seam and its drag. */
export function neighborResize(row: StripRow, index: number) {
  const { placed, sizes, cfg, axis, usableMain } = row;
  const a = placed[index]!;
  const b = placed[index + 1]!;
  const base = sizes[index]!;
  const next = sizes[index + 1]!;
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
  const range = neighborRange(a, base, b, next, axis);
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
  const proposalsAt = (extent: number) => {
    const writes = new Map([[pane.id, extent]]);
    pinRest(placed, sizes, writes, cfg, axis, usableMain);
    return placementWrites(placed, writes, cfg, axis, usableMain);
  };
  return { base, floor, cap, proposalsAt };
}

/** The leading pane's limits and writes when others can absorb its size change. */
export function redistributeResize(row: StripRow, index: number, free: number, trailing: boolean) {
  const { placed, sizes, cfg, axis, usableMain } = row;
  const pane = placed[index]!;
  const base = sizes[index]!;
  const roomy = free > PACK_EPSILON;
  const floor =
    !roomy && trailing
      ? fullEndFloor(placed, sizes, index, axis)
      : Math.min(base, effectiveMinAxis(pane, axis));
  const cap = resizeCeiling(pane, base, placed, sizes, axis, usableMain, cfg);
  const nominalAt = (extent: number) =>
    mainSizes(
      withNominalWrites(placed, new Map([[pane.id, extent]]), cfg, axis, usableMain),
      cfg,
      axis,
      usableMain,
    );
  const seamAt = (extents: number[]) =>
    paneStart(cfg, extents, index, usableMain) + extents[index]!;
  const seamAfterShrink = (extent: number) =>
    extent === base ? seamAt(sizes) : seamAt(nominalAt(extent));
  const share = leadShare(cfg, index, placed.length);
  const spreadsAt = (extent: number) =>
    share > 0 &&
    share < 1 &&
    (roomy ||
      (extent < base &&
        usableMain - nominalAt(extent).reduce((sum, size) => sum + size, 0) > PACK_EPSILON));
  const proposalsAt = (extent: number, spreads: boolean) => {
    const writes = new Map([[pane.id, extent]]);
    const landed = nominalAt(extent);
    const delta = extent - base;
    // A squeezed row or leading fill pane can move the seam the wrong amount.
    // Give the delta to other panes, using those after the seam first.
    const distribute = roomy
      ? cfg.overflowMode !== 'scroll' && delta - free > 1e-6
      : placed.some(
          (item, i) => item.lock?.resize === true && Math.abs((landed[i] ?? 0) - sizes[i]!) > 1e-6,
        ) ||
        Math.abs((landed[index] ?? 0) - extent) > 1e-6 ||
        (!spreads && Math.abs(seamAt(landed) - seamAt(sizes) - delta) > 1e-6);
    if (distribute) {
      const out = shareOut(placed, sizes, index, roomy ? delta - free : delta, axis);
      placed.forEach((item, i) => {
        const size = out.get(item.id);
        if (size !== undefined && Math.abs(size - sizes[i]!) > PACK_EPSILON) {
          writes.set(item.id, size);
        }
      });
    }
    if (roomy || distribute) pinRest(placed, sizes, writes, cfg, axis, usableMain);
    return placementWrites(placed, writes, cfg, axis, usableMain);
  };
  return { base, floor, cap, share, spreadsAt, seamAfterShrink, proposalsAt };
}

/** A resize endpoint in an unplaced row cannot swap in a withheld pane. */
export function admittedSeamBounds(
  row: StripRow,
  index: number,
  free: number,
  trailing: boolean,
  bounds: NonNullable<Affordance['bounds']>,
): NonNullable<Affordance['bounds']> {
  const { valueNow } = bounds;
  const limit = (value: number) => {
    const travel = value - valueNow;
    if (travel === 0) return valueNow;
    if (trailing && (free > PACK_EPSILON || travel > 0)) {
      if (row.placed[index + 1]!.lock?.resize) return valueNow;
      const { base, proposalsAt } = trailingResize(row, index, free);
      return valueNow + (base - admittedTarget(row, base, base - travel, proposalsAt));
    }
    if (row.placed[index]!.lock?.resize) return valueNow;
    const resize = redistributeResize(row, index, free, trailing);
    const extent = resize.base + travel;
    const spreads = resize.spreadsAt(extent);
    const admitted = admittedTarget(row, resize.base, extent, (size) =>
      resize.proposalsAt(size, spreads),
    );
    return valueNow + (admitted - resize.base);
  };
  const valueMin = limit(bounds.valueMin);
  const valueMax = limit(bounds.valueMax);
  return {
    ...bounds,
    valueMin,
    valueMax,
    atMin: valueNow <= valueMin + EPS,
    atMax: valueNow >= valueMax - EPS,
  };
}
