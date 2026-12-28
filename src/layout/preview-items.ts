import type { LayoutCell, LayoutItem, LayoutPreview } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { placementOf } from './placement-of.js';

export function withPreviewCell(item: LayoutItem, cell: LayoutCell | null): LayoutItem {
  const current = placementOf(item);
  if (cell) return { ...item, placement: { ...current, cell } };
  if (!('cell' in current)) return item;
  const { cell: _cell, ...placement } = current;
  return { ...item, placement };
}

/**
 * `items` as an insert preview lays them out: the dragged child spliced in at
 * `preview.insertIndex` (or appended) when it comes from elsewhere, moved there
 * when it is already a child. Strategies that never read `preview` still see
 * the item count the drop will leave. A split preview is not an insert, so it
 * is not handled here. A cell drop keeps an existing child's place in order
 * and appends incoming children, as the cell commit does.
 */
export function withPreviewItem(
  items: readonly LayoutItem[],
  preview: Pick<LayoutPreview, 'insertId' | 'insertIndex' | 'insertItem' | 'cell'>,
): LayoutItem[] {
  const out = [...items];
  const from = out.findIndex((it) => it.id === preview.insertId);
  const flowBefore = preview.cell?.flowBefore;
  if (flowBefore !== undefined) {
    const [picked] = from === -1 ? [] : out.splice(from, 1);
    const anchor = out.findIndex((item) => item.id === flowBefore);
    const item = picked ?? { ...preview.insertItem, id: preview.insertId };
    out.splice(anchor === -1 ? out.length : anchor, 0, withPreviewCell(item, null));
    return out;
  }
  if (preview.cell && from !== -1) {
    out[from] = withPreviewCell(out[from]!, preview.cell);
    return out;
  }
  const [picked] = from === -1 ? [] : out.splice(from, 1);
  const index = preview.cell
    ? out.length
    : Math.max(0, Math.min(out.length, preview.insertIndex ?? out.length));
  const item = picked ?? { ...preview.insertItem, id: preview.insertId };
  out.splice(index, 0, withPreviewCell(item, preview.cell ?? null));
  return out;
}

/** The store's full insertion slots, including children omitted from layout. */
export const CELL_DROP_ORDER = Symbol('cellDropOrder');
export interface CellDropOrder {
  [CELL_DROP_ORDER]?: {
    order: readonly NodeId[];
    pinned(id: NodeId): boolean;
  };
}
