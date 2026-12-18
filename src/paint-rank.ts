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

/** CSS cannot paint fractional z-index values. Keep their order and ties
 * by mapping the distinct layers to consecutive integer depths. */
export function placedPaint(
  placements: ReadonlyMap<NodeId, Rect>,
  affordances: readonly Affordance[] = [],
) {
  const levels = [...new Set([...placements.values()].map((rect) => rect.z))];
  if (levels.every(Number.isInteger)) {
    if (affordances.every((affordance) => Number.isInteger(affordance.rect.z))) return undefined;
    return {
      depths: new Map([...placements].map(([id, rect]) => [id, rect.z])),
      affordanceDepth: Math.floor,
    };
  }
  levels.sort((a, b) => a - b);
  const depth = new Map(levels.map((z, i) => [z, i]));
  return {
    depths: new Map([...placements].map(([id, rect]) => [id, depth.get(rect.z)!])),
    affordanceDepth(value: number) {
      let below = -1;
      for (const z of levels) {
        if (z > value) break;
        below++;
      }
      return below;
    },
  };
}
