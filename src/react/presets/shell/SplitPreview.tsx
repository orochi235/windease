import type { Affordance, ContainerLayout, Node, NodeId } from '../../../index.js';
import { childAffordanceOwner } from '../../affordance-hit.js';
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
  const usesSource =
    hasLayoutPreview && state.laidOut && state.sourceId !== undefined && drawn.has(state.sourceId);
  const id = splitPreviewPane(drawn, state, usesSource);
  const style = splitPreviewStyle(layout.placements, state, layout, hasLayoutPreview);
  return id && style && drawn.has(id) ? { id, style } : undefined;
}

/** Allocate distinct CSS layers for fractional depths that round to the same
 * integer. Equal depths follow Store order. */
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
  if (layers.size === 0) return undefined;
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
      const bucket = layers.get(z);
      if (bucket) {
        // Controls draw later, so sharing the lower pane's CSS depth puts a
        // fractional seam over that pane and under the next higher pane.
        let depth = depths.get(bucket[0]!)! - 1;
        for (const id of bucket) {
          if (placements.get(id)!.z > value) break;
          depth = depths.get(id)!;
        }
        return depth;
      }
      let extra = 0;
      for (const [layer, offset] of offsets) {
        if (layer > z) break;
        extra = offset;
      }
      return z + extra;
    },
  };
}

/** Hit testing a displaced preview uses the same layers as its unshifted DOM. */
export function presetBasePaint(
  layout: ContainerLayout,
  children: readonly Node[],
): ContainerLayout {
  const paint = presetPlacedPaint(layout.placements, children);
  const placements = new Map(
    [...layout.placements].map(([id, rect]) => [
      id,
      { ...rect, z: paint?.depths.get(id) ?? Math.round(rect.z) },
    ]),
  );
  return { ...layout, placements };
}

export function presetAffordances(
  affordances: readonly Affordance[],
  drawn: ReadonlyMap<NodeId, Rect>,
  paint: ReturnType<typeof presetPlacedPaint>,
  previewSourceId: NodeId | undefined,
): Affordance[] {
  return affordances.flatMap((a) => {
    const owner = childAffordanceOwner(a);
    if (owner !== undefined && (!drawn.has(owner) || owner === previewSourceId)) return [];
    const ownerRect = owner === undefined ? undefined : drawn.get(owner);
    const depth =
      owner !== undefined && !a.sharedPaint && ownerRect?.z === a.rect.z
        ? paint?.depths.get(owner)
        : paint?.affordanceDepth(a.rect.z);
    return [depth === undefined ? a : { ...a, rect: { ...a.rect, z: depth }, paintDepth: depth }];
  });
}
