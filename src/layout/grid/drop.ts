import type { LayoutItem, LayoutPreview } from '../../layout-types.js';
import { placementOf } from '../placement-of.js';
import { withPreviewItem } from '../preview-items.js';

/**
 * Applies a grid drop's cell rules to items already spliced for the preview:
 * a drop to a cell lands there, and a child dragged within its own grid
 * without one loses the cell it held, flowing from where the splice put it.
 * A wrapper's `insertIndex` counts its own children, so leave an already
 * spliced item in place. Insert a missing arrival for direct layout calls.
 */
export function projectGridDrop(
  items: readonly LayoutItem[],
  preview: Pick<LayoutPreview, 'insertId' | 'insertIndex' | 'cell' | 'insertItem' | 'split'>,
): LayoutItem[] {
  if (preview.split) return [...items];
  if (preview.cell?.flowBefore !== undefined) return withPreviewItem(items, preview);
  const at = items.findIndex((it) => it.id === preview.insertId);
  const ghost = at >= 0 ? items[at] : undefined;
  if (preview.cell) {
    const arriving = ghost ?? preview.insertItem;
    const placement = { ...(arriving ? placementOf(arriving) : {}), cell: preview.cell };
    return ghost
      ? items.map((item, i) => (i === at ? { ...ghost, placement } : item))
      : [...items, { ...arriving, id: preview.insertId, placement }];
  }
  if (!ghost) return withPreviewItem(items, preview);
  const { cell, ...placement } = placementOf(ghost);
  if (cell === undefined) return [...items];
  return items.map((it, i) => (i === at ? { ...ghost, placement } : it));
}
