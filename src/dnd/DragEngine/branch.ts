import type { NodeId } from '../../node.js';
import { DROPPABLE, firstRefused } from '../../showing.js';
import type { Store } from '../../store/index.js';
import { drawingStrategyFor, stackArrangementFor } from './tree.js';
import type { DropWorld } from './types.js';

type BranchWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'readCollapseDrag'>;

/** A registered destination cannot receive drops inside a closed subtree. */
export function dropBranchVisible(store: Store, id: NodeId, world?: BranchWorld): boolean {
  if (!world) {
    let node = store.truth.getNode(id);
    if (!node) return false;
    while (node) {
      const { state } = node.lifecycle;
      if (state === 'hidden' || state === 'destroyed') return false;
      const parentId: NodeId | undefined = node.membership?.parentId;
      node = parentId === undefined ? undefined : store.truth.getNode(parentId);
    }
    return true;
  }
  const refused = firstRefused(store.truth, id, DROPPABLE, (parent) => ({
    strategy: stackArrangementFor(world, parent)?.strategy ?? drawingStrategyFor(world, parent),
    navigation: { drag: world.readCollapseDrag?.() ?? undefined },
  }));
  return refused === null;
}
