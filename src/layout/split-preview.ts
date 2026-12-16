import type { LayoutItem, LayoutPreview, LayoutStrategy, Rect } from '../layout-types.js';
import { placementOf } from './placement-of.js';

export function splitPreviewOptions(
  split: NonNullable<LayoutPreview['split']>,
): Record<string, unknown> {
  return { fill: true, ...split.config, axis: split.axis };
}

/**
 * Where the two panes land inside the slot a prospective split would take.
 *
 * The parent lays out the new group using the onto-child's placement and the
 * group's own hints. Pass that prospective slot so the group can lay out its
 * children with the same rules for `gap` and `padding` as a committed split.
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
      ...carried
    } = placementOf(child);
    const placement = Object.fromEntries(
      Object.entries(carried).filter(([, value]) => value !== undefined),
    );
    const { meta: _meta, ...item } = child;
    return { ...item, placement, ...(Object.keys(placement).length ? { meta: placement } : {}) };
  });
  const options = splitPreviewOptions(split);
  const result = strategy.layout({
    items,
    container: { w: slot.w, h: slot.h },
    state: strategy.initialState?.(items, options) as never,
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
