import { focusHost } from '../../focus/strategy-visibility.js';
import type { NodeId } from '../../node.js';
import { DROPPABLE, firstRefused } from '../../showing.js';
import type { Store } from '../../store/index.js';
import { drawingStrategyFor, stackArrangementFor } from './tree.js';
import type { DropWorld } from './types.js';

type BranchWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'readCollapseDrag'>;

/** A registered destination cannot receive drops inside a closed subtree. */
export function dropBranchVisible(store: Store, id: NodeId, world?: BranchWorld): boolean {
  if (!world) {
    return (
      store.truth.getAncestors(id).length > 0 &&
      store.truth
        .getAncestors(id)
        .every(({ lifecycle }) => lifecycle.state !== 'hidden' && lifecycle.state !== 'destroyed')
    );
  }
  const refused = firstRefused(store.truth, id, DROPPABLE, (parent) => ({
    strategy: stackArrangementFor(world, parent)?.strategy ?? drawingStrategyFor(world, parent),
    navigation: { drag: world.readCollapseDrag?.() ?? focusHost(store, parent.id)?.drag() },
  }));
  return refused === null;
}
