import type { Affordance, ContainerLayout, Node, NodeId } from '../../../index.js';
import { childAffordanceOwner } from '../../affordance-hit.js';
import {
  type DropPreviewState,
  splitPreviewPane,
  splitPreviewStyle,
} from '../../dnd/useDropPreview.js';
import type { LayoutInfo, Rect } from '../../LayoutContext.js';

/** The shade paints over the pane it stands on: the incoming pane when drawn, else the
 *  split's target, or the top pane at or below the incoming depth when that differs. */
export function presetSplitShade(
  drawn: ReadonlyMap<NodeId, Rect>,
  state: DropPreviewState,
  layout: LayoutInfo,
  hasLayoutPreview: boolean,
  paint: ReturnType<typeof presetPlacedPaint>,
): LayoutInfo['splitShade'] {
  const usesSource =
    hasLayoutPreview && state.laidOut && state.sourceId !== undefined && drawn.has(state.sourceId);
  const id = splitPreviewPane(drawn, state, usesSource);
  const style = splitPreviewStyle(layout.placements, state, layout, hasLayoutPreview);
  const pane = id && drawn.get(id);
  if (!id || !style || !pane) return undefined;
  const incoming =
    hasLayoutPreview && state.laidOut && state.sourceId !== undefined
      ? layout.placements.get(state.sourceId)
      : undefined;
  if (!paint || !incoming || incoming.z === pane.z) {
    return { id, style: { ...style, zIndex: paint?.depths.get(id) ?? Math.round(pane.z) } };
  }
  const zIndex = paint.affordanceDepth(incoming.z);
  // Panes at the shade's own layer are ordered by the DOM, so it follows the top one.
  let over = id;
  for (const [paneId, depth] of paint.depths) if (depth === zIndex) over = paneId;
  return { id: over, style: { ...style, zIndex } };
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

/** Controls on the host's paint layers. A control stays when the strategy withheld its
 *  pane, and goes when this host cannot draw that pane at all. */
export function presetAffordances(
  affordances: readonly Affordance[],
  drawn: ReadonlyMap<NodeId, Rect>,
  paint: ReturnType<typeof presetPlacedPaint>,
  previewSourceId: NodeId | undefined,
  renders: (id: NodeId) => boolean,
): Affordance[] {
  return affordances.flatMap((a) => {
    const owner = childAffordanceOwner(a);
    if (owner !== undefined && (!renders(owner) || owner === previewSourceId)) return [];
    const ownerRect = owner === undefined ? undefined : drawn.get(owner);
    const layer = a.paintDepth ?? a.rect.z;
    const depth =
      owner !== undefined && !a.sharedPaint && ownerRect?.z === layer
        ? paint?.depths.get(owner)
        : paint
          ? paint.affordanceDepth(layer)
          : a.paintDepth;
    return [depth === undefined ? a : { ...a, rect: { ...a.rect, z: depth }, paintDepth: depth }];
  });
}
