import type { LayoutItem, LayoutPlacement } from '../layout-types.js';

const NONE: LayoutPlacement = Object.freeze({});

/** An item's placement bag, empty when it has none. */
export function placementOf(item: LayoutItem): LayoutPlacement {
  return item.placement ?? NONE;
}

/** A copy of `item` with `patch` over its placement. */
export function withPlacement(item: LayoutItem, patch: LayoutPlacement): LayoutItem {
  return { ...item, placement: { ...placementOf(item), ...patch } };
}
