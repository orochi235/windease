import type { Affordance, LayoutItem, Rect } from '../layout-types.js';
import { placementOf } from './placement-of.js';

/** The values `placement.layer` accepts. Any other value is the normal layer. */
export const PLACEMENT_LAYERS = ['top'] as const;

/** Whether an item asked, through `placement.layer`, to draw above the normal layer. */
export function onTopLayer(item: LayoutItem): boolean {
  return placementOf(item).layer === 'top';
}

/** Baseline above the painted content, including the first handle layer. */
export function layerBaseline(
  placements: ReadonlyMap<string, Rect>,
  affordances: readonly Affordance[],
): number {
  let layer = affordances.length > 0 ? 1 : 0;
  for (const rect of placements.values()) layer = Math.max(layer, Math.ceil(rect.z));
  for (const { rect, paintDepth } of affordances)
    layer = Math.max(layer, Math.ceil(paintDepth ?? rect.z));
  return layer;
}
