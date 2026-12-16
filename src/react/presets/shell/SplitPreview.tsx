import type { Node, NodeId } from '../../../index.js';
import {
  type DropPreviewState,
  splitPreviewPane,
  splitPreviewStyle,
} from '../../dnd/useDropPreview.js';
import type { LayoutInfo, Rect } from '../../LayoutContext.js';

/** The shade follows its pane's paint layer while using the prospective rect. */
export function presetSplitShade(
  drawn: ReadonlyMap<NodeId, Rect>,
  state: DropPreviewState,
  layout: LayoutInfo,
  hasLayoutPreview: boolean,
): LayoutInfo['splitShade'] {
  const usesSource = hasLayoutPreview && state.sourceId !== undefined && drawn.has(state.sourceId);
  const id = splitPreviewPane(drawn, state, usesSource);
  const style = splitPreviewStyle(layout.placements, state, layout, usesSource);
  return id && style && drawn.has(id) ? { id, style } : undefined;
}

/** Allocate distinct CSS layers for rounded-depth ties in the current Store
 * order. Reserve the top of each original layer for its affordances. */
export function presetPlacedPaint(
  placements: ReadonlyMap<NodeId, Rect>,
  children: readonly Node[],
) {
  const layers = new Map<number, NodeId[]>();
  for (const { id } of children) {
    const rect = placements.get(id);
    if (!rect) continue;
    const z = Math.round(rect.z);
    const layer = layers.get(z);
    if (layer) layer.push(id);
    else layers.set(z, [id]);
  }
  if ([...layers.values()].every((layer) => layer.length === 1)) return undefined;
  const depths = new Map<NodeId, number>();
  const offsets = new Map<number, number>();
  let offset = 0;
  for (const z of [...layers.keys()].sort((a, b) => a - b)) {
    const layer = layers.get(z)!;
    layer.sort((a, b) => placements.get(a)!.z - placements.get(b)!.z);
    for (const [i, id] of layer.entries()) depths.set(id, z + offset + i);
    offset += layer.length - 1;
    if (layer.length > 1) offsets.set(z, offset);
  }
  return {
    depths,
    affordanceDepth(value: number) {
      const z = Math.round(value);
      let extra = 0;
      for (const [layer, offset] of offsets) {
        if (layer > z) break;
        extra = offset;
      }
      return z + extra;
    },
  };
}
