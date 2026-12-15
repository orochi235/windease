import type { LayoutItem, LayoutPreview } from '../../layout-types.js';
import { placementOf } from '../placement-of.js';

/**
 * Applies a grid drop's cell rules to items already spliced for the preview:
 * a drop to a cell lands there, and a child dragged within its own grid
 * without one loses the cell it held, flowing from where the splice put it.
 * Never reorders: a wrapper's `insertIndex` counts its own children, not grid's.
 */
export function projectGridDrop(
  items: readonly LayoutItem[],
  preview: Pick<LayoutPreview, 'insertId' | 'cell' | 'insertItem'>,
): LayoutItem[] {
  const at = items.findIndex((it) => it.id === preview.insertId);
  const ghost = at >= 0 ? items[at] : undefined;
  if (preview.cell) {
    const arriving = ghost ?? preview.insertItem;
    const placement = { ...(arriving ? placementOf(arriving) : {}), cell: preview.cell };
    return ghost
      ? items.map((item, i) => (i === at ? { ...ghost, placement } : item))
      : [...items, { ...arriving, id: preview.insertId, placement }];
  }
  if (!ghost) return [...items];
  const { cell, ...placement } = placementOf(ghost);
  if (cell === undefined) return [...items];
  const { meta: _meta, ...item } = ghost;
  return items.map((it, i) => (i === at ? { ...item, placement } : it));
}
