import type { Affordance, ContainerLayout, Node, NodeId } from '../../../index.js';
import { controlLayer, type placedPaint } from '../../../paint-rank.js';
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
  const zIndex = paint.paneDepth(incoming.z);
  // Panes at the shade's own layer are ordered by the DOM, so it follows the top one.
  let over = id;
  for (const [paneId, depth] of paint.depths) if (depth === zIndex) over = paneId;
  return { id: over, style: { ...style, zIndex } };
}

/** Allocate distinct CSS layers for pane and control depths that round to the
 *  same integer. Equal pane depths follow Store order, and a control shares the
 *  layer of the top pane at its own depth, which it paints over as it draws later. */
export function presetPlacedPaint(
  placements: ReadonlyMap<NodeId, Rect>,
  children: readonly Node[],
  affordances: readonly Affordance[],
) {
  // Every strategy depth in use, by the integer it rounds to, with its panes.
  const layers = new Map<number, Map<number, NodeId[]>>();
  const at = (value: number): NodeId[] => {
    const z = Math.round(value);
    let layer = layers.get(z);
    if (!layer) {
      layer = new Map();
      layers.set(z, layer);
    }
    let ids = layer.get(value);
    if (!ids) {
      ids = [];
      layer.set(value, ids);
    }
    return ids;
  };
  const depths = new Map<NodeId, number>();
  for (const { id } of children) {
    const rect = placements.get(id);
    if (rect) at(rect.z).push(id);
  }
  if (layers.size === 0) return undefined;
  for (const affordance of affordances) at(controlLayer(affordance));
  const controls = new Map<number, number>();
  const offsets = new Map<number, number>();
  let offset = 0;
  for (const z of [...layers.keys()].sort((a, b) => a - b)) {
    const layer = layers.get(z)!;
    let next = z + offset;
    offsets.set(z, offset);
    for (const value of [...layer.keys()].sort((a, b) => a - b)) {
      const ids = layer.get(value)!;
      for (const [i, id] of ids.entries()) depths.set(id, next + i);
      next += Math.max(1, ids.length);
      controls.set(value, next - 1);
    }
    offset = next - 1 - z;
  }
  return {
    depths,
    /** The depth of one of `affordances`. */
    affordanceDepth: (affordance: Affordance) => controls.get(controlLayer(affordance))!,
    /** Where a pane that is not drawn would paint: with the top pane at or below its depth in
     *  the same layer, else under that layer's panes, else in a layer of its own. */
    paneDepth(value: number) {
      const z = Math.round(value);
      let first: number | undefined;
      let below: number | undefined;
      for (const [own, ids] of layers.get(z) ?? []) {
        for (const id of ids) {
          const depth = depths.get(id)!;
          first = Math.min(first ?? depth, depth);
          if (own <= value) below = Math.max(below ?? depth, depth);
        }
      }
      if (first !== undefined) return below ?? first - 1;
      // Layers are in ascending order here, and one at `z` holds controls alone.
      for (const [layer, before] of offsets) if (layer >= z) return z + before;
      return z + offset;
    },
  };
}

/** Hit testing a displaced preview uses the same layers as its unshifted DOM. */
export function presetBasePaint(
  layout: ContainerLayout,
  children: readonly Node[],
): ContainerLayout {
  const paint = presetPlacedPaint(layout.placements, children, layout.affordances);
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
  paint: ReturnType<typeof placedPaint>,
  previewSourceId: NodeId | undefined,
  renders: (id: NodeId) => boolean,
): Affordance[] {
  return affordances.flatMap((a) => {
    const owner = childAffordanceOwner(a);
    if (owner !== undefined && (!renders(owner) || owner === previewSourceId)) return [];
    const ownerRect = owner === undefined ? undefined : drawn.get(owner);
    const depth =
      owner !== undefined && !a.sharedPaint && ownerRect?.z === controlLayer(a)
        ? paint?.depths.get(owner)
        : paint
          ? paint.affordanceDepth(a)
          : a.paintDepth;
    return [depth === undefined ? a : { ...a, rect: { ...a.rect, z: depth }, paintDepth: depth }];
  });
}
