import type { Affordance, ContainerLayout, Node, NodeId } from '../../../index.js';
import { childAffordanceOwner, controlLayer, type placedPaint } from '../../../paint-rank.js';
import {
  type DropPreviewState,
  splitPreviewPane,
  splitPreviewStyle,
} from '../../dnd/useDropPreview.js';
import type { LayoutInfo, Rect } from '../../LayoutContext.js';

/** The strategy depth of a pane the layout has placed for a preview but this host does not
 *  draw, or undefined when there is none. */
export function undrawnPreviewDepth(
  placements: ReadonlyMap<NodeId, Rect>,
  drawn: Pick<ReadonlyMap<NodeId, unknown>, 'has'>,
  sourceId: NodeId | undefined,
): number | undefined {
  return sourceId === undefined || drawn.has(sourceId) ? undefined : placements.get(sourceId)?.z;
}

/** The shade paints over the pane it stands on, which is the incoming pane when drawn and
 *  the split's target otherwise. One at another depth than its target has a layer of its
 *  own in `paint`, and follows the top pane at or below it. */
export function presetSplitShade(
  drawn: ReadonlyMap<NodeId, Rect>,
  state: DropPreviewState,
  layout: LayoutInfo,
  hasLayoutPreview: boolean,
  paint: ReturnType<typeof presetPlacedPaint>,
): LayoutInfo['splitShade'] {
  const laidOut = hasLayoutPreview && state.laidOut;
  const usesSource = laidOut && state.sourceId !== undefined && drawn.has(state.sourceId);
  const id = splitPreviewPane(drawn, state, usesSource);
  const style = splitPreviewStyle(layout.placements, state, layout, hasLayoutPreview);
  const pane = id && drawn.get(id);
  if (!style) return undefined;
  const incoming = laidOut
    ? undrawnPreviewDepth(layout.placements, drawn, state.sourceId)
    : undefined;
  if (id && pane && (!paint || incoming === undefined || incoming === pane.z)) {
    return { id, style: { ...style, zIndex: paint?.depths.get(id) ?? Math.round(pane.z) } };
  }
  const depth = incoming ?? (id && layout.placements.get(id)?.z);
  if (typeof depth !== 'number') return { style };
  if (!paint) return { style: { ...style, zIndex: Math.round(depth) } };
  const zIndex = paint.paneDepth(depth);
  // Panes at the shade's own layer are ordered by the DOM, so it follows the top one.
  let over = pane ? id : undefined;
  let top = -Infinity;
  for (const [paneId, depth] of paint.depths) {
    if (depth <= zIndex && depth > top) {
      over = paneId;
      top = depth;
    }
  }
  return { ...(over === undefined ? {} : { id: over }), style: { ...style, zIndex } };
}

/** Allocate distinct CSS layers for pane and control depths that round to the
 *  same integer. Equal pane depths follow Store order, and a control shares the
 *  layer of the top pane at its own depth, which it paints over as it draws later.
 *  `undrawnDepth` is that of an incoming pane this host does not draw, and has a layer too. */
export function presetPlacedPaint(
  placements: ReadonlyMap<NodeId, Rect>,
  children: readonly Node[],
  affordances: readonly Affordance[],
  undrawnDepth?: number,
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
  for (const affordance of affordances) at(controlLayer(affordance));
  if (layers.size === 0) return undefined;
  if (undrawnDepth !== undefined) at(undrawnDepth);
  // The top slot of each strategy depth.
  const tops = new Map<number, number>();
  let offset = 0;
  for (const z of [...layers.keys()].sort((a, b) => a - b)) {
    const layer = layers.get(z)!;
    let next = z + offset;
    for (const value of [...layer.keys()].sort((a, b) => a - b)) {
      const ids = layer.get(value)!;
      for (const [i, id] of ids.entries()) depths.set(id, next + i);
      next += Math.max(1, ids.length);
      tops.set(value, next - 1);
    }
    offset = next - 1 - z;
  }
  return {
    depths,
    /** The depth of one of `affordances`. */
    affordanceDepth: (affordance: Affordance) => tops.get(controlLayer(affordance))!,
    /** Where a pane at `undrawnDepth` paints: with the top pane at its depth, else in a slot
     *  of its own. */
    paneDepth: (value: number) => tops.get(value) ?? Math.round(value),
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
  renders: (id: NodeId, affordance: Affordance) => boolean,
): Affordance[] {
  return affordances.flatMap((a) => {
    const owner = childAffordanceOwner(a);
    if (owner !== undefined && (!renders(owner, a) || owner === previewSourceId)) return [];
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
