import type { LayoutItem } from '../../../layout-types.js';
import { asNodeId } from '../../../node.js';
import { placementOf, withPlacement } from '../../placement-of.js';
import type { StripConfig } from '../config.js';
import { collapseOf, requestedAxis, shareAxis, withShare } from '../extent.js';
import { mainSizes, resolveRow } from '../row.js';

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
  const stored = toStored(items, writes, cfg, axis, usableMain, true);
  return items.flatMap((item) => {
    const value = stored.get(item.id);
    if (!value || collapseOf(item) !== undefined) return [];
    return [{ id: asNodeId(item.id), patch: storedPatch(item, axis, value) }];
  });
}

/**
 * What each pane in `writes` stores to render at its new extent. A row holding
 * any share stays proportional: every pane written that does not already ask
 * for pixels (an explicit size or a measurement) stores a share of the extent
 * the pixel panes leave once their own writes land. A pane dragged to nothing
 * stores a 0px size rather than a zero share, which is refused.
 */
function toStored(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
  repairShares: boolean,
): Map<string, Stored> {
  const out = new Map<string, Stored>();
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
  const first = applyStored(items, out, axis);
  if (mismatchedShares(first).length > 0) {
    const writtenIds = [...out].flatMap(([id, record]) => ('share' in record ? [id] : []));
    const remainingSpace = shareSpace - writtenIds.reduce((sum, id) => sum + writes.get(id)!, 0);
    const unwrittenShares = first.reduce(
      (sum, it) => sum + (out.has(it.id) ? 0 : (shareAxis(it, axis) ?? 0)),
      0,
    );
    // All the written shares face the same normalization factor. Solve them
    // together against the weights and extent left to the unwritten panes.
    if (remainingSpace > 0 && unwrittenShares > 0) {
      for (const id of writtenIds) {
        const share = (writes.get(id)! / remainingSpace) * unwrittenShares;
        if (Number.isFinite(share) && share > 0) out.set(id, { share });
      }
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
 *  preferredSize off that path, so its untouched panes would fill the rest. */
export function pinRest(
  items: LayoutItem[],
  sizes: number[],
  writes: Map<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): void {
  for (let pass = 0; pass < items.length; pass++) {
    const after = mainSizes(
      applyStored(items, toStored(items, writes, cfg, axis, usableMain, true), axis),
      cfg,
      axis,
      usableMain,
    );
    const pinned = writes.size;
    items.forEach((it, i) => {
      const now = sizes[i] ?? 0;
      if (!writes.has(it.id) && Math.abs((after[i] ?? 0) - now) > 1e-6) writes.set(it.id, now);
    });
    if (writes.size === pinned) break;
  }
}
