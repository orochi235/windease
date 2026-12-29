import type { Affordance, Rect } from './layout-types.js';
import type { Node, NodeId } from './node.js';

/** A reserved paint rank, with 0 for an unset or invalid value. */
export function paintRank(rank: unknown): number {
  return typeof rank === 'number' && Number.isFinite(rank) ? rank : 0;
}

export function paintRankOf(node: Node | undefined): number {
  return paintRank(node?.membership?.placement.rank);
}

/** `order` from the bottom of the paint stack to the top: by rank, ties
 *  painted in `order`, so a row nobody raised stacks as it reads. */
export function paintOrderFor(order: readonly NodeId[], rankOf: (id: NodeId) => number): NodeId[] {
  const ranks = new Map(order.map((id) => [id, rankOf(id)]));
  return [...order].sort((a, b) => (ranks.get(a) ?? 0) - (ranks.get(b) ?? 0));
}

/** Each id's dense depth in `paintOrderFor`, 0 at the bottom: what a flow
 *  pane takes as its `z-index`. */
export function paintDepthsFor(
  order: readonly NodeId[],
  rankOf: (id: NodeId) => number,
): Map<NodeId, number> {
  return new Map(paintOrderFor(order, rankOf).map((id, depth) => [id, depth]));
}

/** The pane a control must paint beside. Shared seam and reveal handles use their own layer. */
export function childAffordanceOwner(affordance: Affordance): NodeId | undefined {
  const id = affordance.childId as NodeId | undefined;
  return !affordance.reveal && affordance.affects?.some((affected) => affected !== id) !== true
    ? id
    : undefined;
}

/** Whether a control paints at the depth of the one pane it belongs to. */
export function paintsWithOwner(affordance: Affordance): boolean {
  return !affordance.sharedPaint && childAffordanceOwner(affordance) !== undefined;
}

/** The strategy depth a control paints at. One pane's own handle sits at that pane's depth.
 *  A control no single pane owns takes layer 1 when its strategy gave it no depth above 0,
 *  so a seam paints over the panes it lies between; a depth it did give is kept. */
export function controlLayer(affordance: Affordance): number {
  if (affordance.paintDepth !== undefined) return affordance.paintDepth;
  const { z } = affordance.rect;
  return z > 0 || paintsWithOwner(affordance) ? z : 1;
}

/** CSS cannot paint fractional z-index values. Keep the order and ties of
 *  panes and controls by mapping their distinct layers to consecutive integer
 *  depths. Undefined when every layer is an integer already. */
export function placedPaint(
  placements: ReadonlyMap<NodeId, Rect>,
  affordances: readonly Affordance[],
) {
  const panes = [...placements.values()].map((rect) => rect.z);
  const levels = [...new Set([...panes, ...affordances.map(controlLayer)])];
  if (levels.every(Number.isInteger)) return undefined;
  levels.sort((a, b) => a - b);
  const depth = new Map(levels.map((z, i) => [z, i]));
  return {
    depths: new Map([...placements].map(([id, rect]) => [id, depth.get(rect.z)!])),
    /** The depth of one of `affordances`. */
    affordanceDepth: (affordance: Affordance) => depth.get(controlLayer(affordance))!,
    /** Where a pane that is not drawn would paint: in the highest layer at or below its depth. */
    paneDepth(value: number) {
      let below = -1;
      for (const z of levels) {
        if (z > value) break;
        below++;
      }
      return below;
    },
  };
}
