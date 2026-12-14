import type { LayoutItem, LayoutPreview, LayoutStrategy, Rect } from '../layout-types.js';
import { placementOf } from './placement-of.js';

/**
 * Where the two panes land inside the slot a prospective split would take.
 *
 * `store.splitInto` gives the new group the onto-child's exact placement, so
 * the parent's layout is unchanged by a split and only this one slot's
 * interior moves. Running the group's own strategy over it — rather than
 * halving the rect — is what keeps the preview and the committed layout from
 * disagreeing over `gap` and `padding`.
 *
 * Returns null when the strategy cannot place both children, leaving the
 * caller free to keep the unsplit layout.
 *
 * @group Layout
 */
export function splitPreviewPlacements(
  slot: Rect,
  sourceId: string,
  split: NonNullable<LayoutPreview['split']>,
  strategy: LayoutStrategy<never, string, unknown>,
  children: readonly LayoutItem[] = [],
): Map<string, Rect> | null {
  const [first, second] =
    split.edge === 'start' ? [sourceId, split.ontoId] : [split.ontoId, sourceId];
  const items = [first, second].map((id) => {
    const child = children.find((candidate) => candidate.id === id);
    if (!child) return { id };
    const {
      size: _size,
      share: _share,
      cell: _cell,
      pinned: _pinned,
      ...placement
    } = placementOf(child);
    const { meta: _meta, ...item } = child;
    return { ...item, placement, ...(Object.keys(placement).length ? { meta: placement } : {}) };
  });
  const options = { fill: true, ...split.config, axis: split.axis };
  const result = strategy.layout({
    items,
    container: { w: slot.w, h: slot.h },
    state: (strategy.initialState?.(items, options) ?? undefined) as never,
    options,
  });
  const out = new Map<string, Rect>();
  for (const id of [first, second]) {
    const rect = result.placements.get(id);
    if (!rect) return null;
    out.set(id, { ...rect, x: slot.x + rect.x, y: slot.y + rect.y, z: slot.z });
  }
  return out;
}
