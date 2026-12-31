import type { LayoutItem } from '../../../layout-types.js';
import { asNodeId } from '../../../node.js';
import { samePlacementValue } from '../../../same-config.js';
import { placementOf, withPlacement } from '../../placement-of.js';
import { type ControlledLayoutItem, LOCKED_PLACEMENT_CONTROL } from '../../placement-proposal.js';
import type { StripConfig } from '../config.js';
import {
  collapseOf,
  effectiveMaxAxis,
  effectiveMinAxis,
  explicitAxis,
  fillsRow,
  requestedAxis,
  shareAxis,
  withShare,
} from '../extent.js';
import { intrinsicAxis, mainSizes, overAsks, resolveRow } from '../row.js';

/** What a drag stores for one pane: a pixel size, or a share of the row. */
type Stored = { size: number } | { share: number };

function storedPatch(item: LayoutItem, axis: 'x' | 'y', value: Stored): Record<string, unknown> {
  const placement = placementOf(item);
  if ('share' in value) {
    return { share: withShare(placement?.share, axis, value.share) };
  }
  const existing = (placement?.size ?? {}) as { w?: number; h?: number };
  return {
    size: axis === 'x' ? { ...existing, w: value.size } : { ...existing, h: value.size },
  };
}

/** Store what `writes` asks for, skipping every collapsed pane: its stored size
 *  is what it returns to once it holds a child again. */
export function placementWrites(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
) {
  const stored =
    unsqueezed(items, writes, cfg, axis, usableMain) ??
    toStored(items, writes, cfg, axis, usableMain, true);
  const proposals = [];
  for (const item of items as ControlledLayoutItem[]) {
    const value = stored.get(item.id);
    if (!value || collapseOf(item) !== undefined) continue;
    const patch = storedPatch(item, axis, value);
    if (
      item[LOCKED_PLACEMENT_CONTROL] &&
      Object.keys(patch).some((key) => !samePlacementValue(item.placement?.[key], patch[key]))
    )
      return [];
    proposals.push({ id: asNodeId(item.id), patch });
  }
  return proposals;
}

/**
 * What a seam between two sized panes stores when a row with a fill pane is squeezed: the panes it
 * moves at the squeeze's own scale, and nothing on the rest, which keep the sizes they return to once
 * there is room. Undefined when that would not render `writes`, as when the fill pane itself moves.
 */
function unsqueezed(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): ReadonlyMap<string, Stored> | undefined {
  if (!items.some(fillsRow)) return undefined;
  const now = mainSizes(items, cfg, axis, usableMain);
  const moves = (id: string, index: number) =>
    writes.has(id) && Math.abs(writes.get(id)! - now[index]!) > 1e-6;
  let scale: number | undefined;
  let held = false;
  for (const [i, item] of items.entries()) {
    const asked = explicitAxis(item, axis);
    if (moves(item.id, i)) {
      if (!fillsRow(item) && asked === undefined) return undefined;
      continue;
    }
    if (!writes.has(item.id)) continue;
    held = true;
    // A pane resting on its floor says nothing about the scale the others are drawn at.
    if (asked === undefined || asked <= 0 || now[i]! <= effectiveMinAxis(item, axis)) continue;
    scale ??= now[i]! / Math.min(asked, effectiveMaxAxis(item, axis) ?? Infinity);
  }
  if (!held || scale === undefined || !(scale > 0 && scale < 1)) return undefined;
  const out = new Map<string, Stored>();
  for (const [i, item] of items.entries())
    if (!fillsRow(item) && moves(item.id, i))
      out.set(item.id, { size: writes.get(item.id)! / scale });
  const after = mainSizes(applyStored(items, out, axis), cfg, axis, usableMain);
  return after.every((size, i) => Math.abs(size - (writes.get(items[i]!.id) ?? now[i]!)) <= 1e-6)
    ? out
    : undefined;
}

/**
 * What each pane in `writes` stores to render at its new extent. A row holding
 * any share stays proportional: every pane written that does not already ask
 * for pixels (an explicit size or a measurement) stores a share of the extent
 * the pixel panes leave once their own writes land. A pane dragged to nothing
 * stores a 0px size rather than a zero share, which is refused.
 */
/** The last `toStored` answer: `pinRest` ends on the writes `placementWrites`
 *  then stores, and a seam's limits ask for both on every layout. */
let last:
  | {
      items: LayoutItem[];
      writes: [string, number][];
      cfg: StripConfig;
      axis: 'x' | 'y';
      usableMain: number;
      repairShares: boolean;
      out: ReadonlyMap<string, Stored>;
    }
  | undefined;

function toStored(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
  repairShares: boolean,
): ReadonlyMap<string, Stored> {
  if (
    last &&
    last.items === items &&
    last.cfg === cfg &&
    last.axis === axis &&
    last.usableMain === usableMain &&
    last.repairShares === repairShares &&
    last.writes.length === writes.size &&
    last.writes.every(([id, value]) => writes.get(id) === value)
  )
    return last.out;
  const out = storedOf(items, writes, cfg, axis, usableMain, repairShares);
  last = { items, writes: [...writes], cfg, axis, usableMain, repairShares, out };
  return out;
}

function storedOf(
  items: LayoutItem[],
  planned: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
  repairShares: boolean,
): Map<string, Stored> {
  let out = new Map<string, Stored>();
  // A fill pane takes its new extent from what the others store.
  const fillers = new Set(items.filter(fillsRow).map(({ id }) => id));
  const writes =
    fillers.size === 0 ? planned : new Map([...planned].filter(([id]) => !fillers.has(id)));
  const proportional = items.some((it) => shareAxis(it, axis) !== undefined);
  const byPixels = (it: LayoutItem) =>
    !proportional || it.lock?.resize === true || requestedAxis(it, axis) !== undefined;
  const pixelWrites = new Map<string, number>();
  for (const it of items) {
    const v = writes.get(it.id);
    if (v !== undefined && byPixels(it)) pixelWrites.set(it.id, v);
  }
  for (const [id, v] of pixelWrites) out.set(id, { size: v });
  if (pixelWrites.size === writes.size) return out;

  const { shareSpace } = resolveRow(applyStored(items, out, axis), cfg, axis, usableMain);
  for (const it of items) {
    const v = writes.get(it.id);
    if (v === undefined || byPixels(it)) continue;
    // With nothing to be a fraction of, pixels are the only faithful record. A
    // pane dragged to nothing stores 0px: cleared, it would take the mean share.
    if (shareSpace <= 0 || v <= 0) out.set(it.id, { size: Math.max(0, v) });
    else out.set(it.id, { share: v / shareSpace });
  }
  if (!repairShares) return out;

  // All-share rows normalize weights, and capped panes can pass extra space
  // to their peers. Check what these weights actually render before committing.
  const mismatchedShares = (resolved: LayoutItem[]) => {
    const after = mainSizes(resolved, cfg, axis, usableMain);
    return resolved.filter((it, i) => {
      const target = writes.get(it.id);
      const record = out.get(it.id);
      return (
        record && 'share' in record && target !== undefined && Math.abs(after[i]! - target) > 1e-6
      );
    });
  };
  if (mismatchedShares(applyStored(items, out, axis)).length > 0) {
    const repaired = rescaledShares(items, writes, out, cfg, axis, usableMain, shareSpace);
    // An untouched pane takes a share only where that renders the whole plan.
    if (
      repaired &&
      (repaired.size === out.size ||
        mismatchedShares(applyStored(items, repaired, axis)).length === 0)
    ) {
      out = repaired;
    }
  }
  // A pixel fallback can change the available share budget. Keep checking
  // remaining writes until all of them render as planned or store pixels.
  for (let pass = 0; pass < items.length; pass++) {
    const missed = mismatchedShares(applyStored(items, out, axis));
    if (missed.length === 0) break;
    for (const it of missed) out.set(it.id, { size: writes.get(it.id)! });
  }
  return out;
}

/**
 * `stored` with its shares weighed against what the untouched panes render
 * beside the written extents. A pane stating no share takes the mean of the
 * others, so it would move with every share written: it stores its own.
 */
function rescaledShares(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  stored: ReadonlyMap<string, Stored>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
  shareSpace: number,
): Map<string, Stored> | undefined {
  const planned = new Map(stored);
  for (const [id, record] of stored) {
    if ('share' in record) planned.set(id, { size: writes.get(id)! });
  }
  const {
    sizes,
    requests,
    shareSpace: unwritten,
  } = resolveRow(applyStored(items, planned, axis), cfg, axis, usableMain);
  const implicit: number[] = [];
  let weight = 0;
  let scale: number | undefined;
  for (const [i, { explicit, share, min, max }] of requests.entries()) {
    if (explicit !== undefined) continue;
    if (share === undefined) {
      // Beside a fill pane a share is already a plain fraction.
      if (fillsRow(items[i]!) || items[i]!.lock?.resize || sizes[i]! <= 0) return undefined;
      implicit.push(i);
      continue;
    }
    weight += share;
    // A pane at neither bound tells how many pixels one unit of share takes.
    // One at its cap or floor keeps it whatever the scale.
    const free = Math.min(min, max ?? Infinity) < sizes[i]! && sizes[i]! < (max ?? Infinity);
    if (free) scale ??= sizes[i]! / share;
  }
  const left = unwritten - implicit.reduce((sum, i) => sum + sizes[i]!, 0);
  scale ??= weight > 0 ? left / weight : shareSpace;
  if (!(scale > 0)) return undefined;
  const out = new Map(stored);
  const put = (id: string, extent: number) => {
    const share = extent / scale;
    if (Number.isFinite(share) && share > 0) out.set(id, { share });
  };
  for (const [id, record] of stored) if ('share' in record) put(id, writes.get(id)!);
  for (const i of implicit) put(items[i]!.id, sizes[i]!);
  return out;
}

/** `items` as they will read once `stored` lands in their placement. */
function applyStored(
  items: LayoutItem[],
  stored: ReadonlyMap<string, Stored>,
  axis: 'x' | 'y',
): LayoutItem[] {
  return items.map((it) => {
    const v = stored.get(it.id);
    return v === undefined ? it : withPlacement(it, storedPatch(it, axis, v));
  });
}

/** Simulate the initial fractions to decide whether an edit needs to
 *  redistribute other panes before choosing their final stored sizes. */
export function withNominalWrites(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): LayoutItem[] {
  return applyStored(items, toStored(items, writes, cfg, axis, usableMain, false), axis);
}

/** `writes`, plus every other pane that would move once they land, held where
 *  it renders. A new size can rescale a squeezed row, and takes a row sized by
 *  preferredSize off that path, so its untouched panes would fill the rest. A
 *  pane a step rounds down is held there too when the row has no room for what
 *  it stores. */
export function pinRest(
  items: LayoutItem[],
  sizes: number[],
  writes: Map<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): void {
  for (let pass = 0; pass < items.length; pass++) {
    const draft = applyStored(items, toStored(items, writes, cfg, axis, usableMain, true), axis);
    const after = mainSizes(draft, cfg, axis, usableMain);
    const over = overAsks(draft, cfg, axis, usableMain);
    const pinned = writes.size;
    items.forEach((it, i) => {
      const now = sizes[i] ?? 0;
      if (writes.has(it.id) || fillsRow(it)) return;
      const moves = Math.abs((after[i] ?? 0) - now) > 1e-6;
      if (moves || (over && intrinsicAxis(draft[i]!, axis, cfg, true) - now > 1e-6)) {
        writes.set(it.id, now);
      }
    });
    if (writes.size === pinned) break;
  }
}
