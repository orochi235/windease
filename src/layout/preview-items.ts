import type { LayoutItem, LayoutPreview } from '../layout-types.js';
import { placementOf } from './placement-of.js';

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
  if (preview.cell && from !== -1) return out;
  const [picked] = from === -1 ? [] : out.splice(from, 1);
  const index = preview.cell
    ? out.length
    : Math.max(0, Math.min(out.length, preview.insertIndex ?? out.length));
  let item = picked ?? { ...preview.insertItem, id: preview.insertId };
  const current = placementOf(item);
  if (!preview.cell && 'cell' in current) {
    const { cell: _cell, ...placement } = current;
    item = { ...item, placement, meta: placement };
  }
  out.splice(index, 0, item);
  return out;
}
