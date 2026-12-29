import type { HiddenItem, LayoutCell, LayoutItem, LayoutPreview } from '../layout-types.js';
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
  preview: Pick<LayoutPreview, 'insertId' | 'insertIndex' | 'insertItem' | 'insertOrder' | 'cell'>,
): LayoutItem[] {
  const out = [...items];
  const from = out.findIndex((it) => it.id === preview.insertId);
  const cell = preview.cell;
  if (cell?.flowBefore !== undefined) {
    const { flowBefore } = cell;
    const [picked] = from === -1 ? [] : out.splice(from, 1);
    const anchor = out.findIndex((item) => item.id === flowBefore);
    const item = picked ?? { ...preview.insertItem, id: preview.insertId };
    out.splice(anchor === -1 ? out.length : anchor, 0, withPreviewCell(item, null));
    return out;
  }
  if (cell && from !== -1) {
    out[from] = withPreviewCell(out[from]!, cell);
    return out;
  }
  const [picked] = from === -1 ? [] : out.splice(from, 1);
  const index = cell
    ? out.length
    : Math.max(0, Math.min(out.length, preview.insertIndex ?? out.length));
  const item = picked ?? { ...preview.insertItem, id: preview.insertId };
  out.splice(index, 0, withPreviewCell(item, cell ?? null));
  const order = preview.insertOrder;
  if (from === -1 && !cell && order?.includes(preview.insertId)) {
    const byId = new Map(out.map((child) => [child.id, child]));
    const named = order.flatMap((id) => byId.get(id) ?? []);
    const ordered = new Set(named);
    let next = 0;
    return out.map((child) => (ordered.has(child) ? named[next++]! : child));
  }
  return out;
}

/** Keep authored hidden slots in the prospective order of a missing arrival. */
export function withPreviewHidden(
  hidden: HiddenItem[],
  before: LayoutItem[],
  after: LayoutItem[],
  preview: LayoutPreview,
): HiddenItem[] {
  const at = after.findIndex(({ id }) => id === preview.insertId);
  const order = preview.insertOrder;
  if (preview.cell || !order?.includes(preview.insertId)) {
    return hidden.map((entry) =>
      entry.before > at ? { ...entry, before: entry.before + 1 } : entry,
    );
  }
  const visible = new Map(after.map(({ id }, index) => [id, index]));
  const slots = new Map<string, number>();
  let preceding = 0;
  for (const id of order) {
    const index = visible.get(id);
    if (index === undefined) slots.set(id, preceding);
    else preceding = index + 1;
  }
  return hidden.map((entry) => {
    const previous = before[entry.before - 1];
    return {
      ...entry,
      before: slots.get(entry.id) ?? (previous ? (visible.get(previous.id) ?? -1) + 1 : 0),
    };
  });
}

/** The store's full insertion slots, including children omitted from layout. */
export const CELL_DROP_ORDER = Symbol('cellDropOrder');
export interface CellDropOrder {
  [CELL_DROP_ORDER]?: {
    order: readonly NodeId[];
    pinned(id: NodeId): boolean;
  };
}
