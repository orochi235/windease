import type { LayoutItem, LayoutPreview } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { arrangeOrder } from '../../pinning.js';
import { isPinned } from '../capacity.js';
import { placementOf } from '../placement-of.js';
import {
  type CELL_DROP_ORDER,
  type CellDropOrder,
  withPreviewCell,
  withPreviewItem,
} from '../preview-items.js';

/**
 * Applies a grid drop's cell rules to items already spliced for the preview:
 * a drop to a cell lands there, and a child dragged within its own grid
 * without one loses the cell it held, flowing from where the splice put it.
 * A wrapper's `insertIndex` counts its own children, so leave an already
 * spliced item in place. Insert a missing arrival for direct layout calls.
 */
export function projectGridDrop(
  items: readonly LayoutItem[],
  preview: Pick<
    LayoutPreview,
    'insertId' | 'insertIndex' | 'insertOrder' | 'cell' | 'insertItem' | 'split'
  >,
  slots?: CellDropOrder[typeof CELL_DROP_ORDER],
): LayoutItem[] {
  if (preview.split) return [...items];
  const cell = preview.cell;
  if (cell?.flowBefore !== undefined) {
    const before = cell.flowBefore;
    const byId = new Map(items.map((item) => [item.id, item]));
    const arrival = byId.get(preview.insertId) ?? { ...preview.insertItem, id: preview.insertId };
    byId.set(preview.insertId, withPreviewCell(arrival, null));
    const order = slots?.order ?? items.map(({ id }) => asNodeId(id));
    const source = asNodeId(preview.insertId);
    const from = order.indexOf(source);
    const target = order.indexOf(asNodeId(before));
    const at = target < 0 ? order.length : target - Number(from >= 0 && from < target);
    const landed =
      preview.insertOrder ??
      arrangeOrder(
        order,
        { run: [source], at },
        slots?.pinned ??
          ((id) => {
            const item = byId.get(id);
            return item !== undefined && isPinned(item);
          }),
      );
    return landed.flatMap((id) => byId.get(id) ?? []);
  }
  const at = items.findIndex((it) => it.id === preview.insertId);
  const ghost = at >= 0 ? items[at] : undefined;
  if (cell) {
    const arriving = ghost ?? preview.insertItem;
    const placement = { ...(arriving ? placementOf(arriving) : {}), cell };
    return ghost
      ? items.map((item, i) => (i === at ? { ...ghost, placement } : item))
      : [...items, { ...arriving, id: preview.insertId, placement }];
  }
  if (!ghost) return withPreviewItem(items, preview);
  const { cell: originalCell, ...placement } = placementOf(ghost);
  if (originalCell === undefined) return [...items];
  return items.map((it, i) => (i === at ? { ...ghost, placement } : it));
}
