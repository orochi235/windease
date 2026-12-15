import type { LayoutItem } from '../../../layout-types.js';
import { PACK_EPSILON } from '../../pack.js';
import { withPlacement } from '../../placement-of.js';
import { neighborRange } from '../bounds.js';
import type { StripConfig } from '../config.js';
import { placedOf } from '../placed.js';
import { EPS, resizeTarget, stepDown, stepOf, stepUp } from '../step.js';
import { pinRest, placementWrites } from './stored.js';

export type StripRow = {
  items: LayoutItem[];
  placed: LayoutItem[];
  sizes: number[];
  cfg: StripConfig;
  axis: 'x' | 'y';
  main: number;
  usableMain: number;
};

/** Farthest extent whose stored writes keep the same panes in the row. */
export function admittedTarget(
  row: StripRow,
  base: number,
  target: number,
  proposalsAt: (extent: number) => ReturnType<typeof placementWrites>,
): number {
  const { items, placed, cfg, axis, main } = row;
  if (cfg.overflowMode !== 'unplaced' || target === base) return target;
  const keepsRow = (extent: number) => {
    const changes = new Map(proposalsAt(extent).map(({ id, patch }) => [String(id), patch]));
    const draft = items.map((item) => {
      const patch = changes.get(item.id);
      return patch ? withPlacement(item, patch) : item;
    });
    const admitted = placedOf(draft, cfg, axis, main).placed;
    return admitted.length === placed.length && admitted.every((it, i) => it.id === placed[i]?.id);
  };
  if (keepsRow(target)) return target;

  const step = stepOf(cfg);
  const direction = Math.sign(target - base);
  let held = base;
  let changed = target;
  for (let i = 0; i < 40; i++) {
    const midpoint = (held + changed) / 2;
    const extent =
      step === undefined
        ? midpoint
        : direction > 0
          ? stepDown(midpoint, step)
          : stepUp(midpoint, step);
    if ((extent - held) * direction <= EPS || (changed - extent) * direction <= EPS) break;
    if (keepsRow(extent)) held = extent;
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
  const proposalsAt = (extent: number) => {
    const writes = new Map([
      [a.id, extent],
      [b.id, next + base - extent],
    ]);
    pinRest(placed, sizes, writes, cfg, axis, usableMain);
    return placementWrites(placed, writes, cfg, axis, usableMain);
  };
  const range = neighborRange(a, base, b, next, axis);
  if (cfg.overflowMode !== 'unplaced') return { range, proposalsAt };

  const step = stepOf(cfg);
  const floor = resizeTarget(base + range.lo, base, base + range.lo, base, step);
  const cap = resizeTarget(base + range.hi, base, base, base + range.hi, step);
  const min = admittedTarget(row, base, floor, proposalsAt);
  const max = admittedTarget(row, base, cap, proposalsAt);
  return {
    range: {
      lo: min - base,
      hi: max - base,
      reachesFloorA: range.reachesFloorA && min <= floor + EPS,
      reachesFloorB: range.reachesFloorB && max >= cap - EPS,
    },
    proposalsAt,
  };
}
