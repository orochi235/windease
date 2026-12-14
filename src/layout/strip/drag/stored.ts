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
  const stored = toStored(items, writes, cfg, axis, usableMain);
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
): Map<string, Stored> {
  const out = new Map<string, Stored>();
  const proportional = items.some((it) => shareAxis(it, axis) !== undefined);
  const byPixels = (it: LayoutItem) => !proportional || requestedAxis(it, axis) !== undefined;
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
    if (v === undefined) return it;
    if ('share' in v) {
      return withPlacement(it, { share: withShare(it.placement?.share, axis, v.share) });
    }
    const size = { ...it.placement?.size, [axis === 'x' ? 'w' : 'h']: v.size };
    return withPlacement(it, { size });
  });
}

/** `items` as they will read once `writes`, in main-axis pixels, are stored. */
export function withWrites(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): LayoutItem[] {
  return applyStored(items, toStored(items, writes, cfg, axis, usableMain), axis);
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
      withWrites(items, writes, cfg, axis, usableMain),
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
