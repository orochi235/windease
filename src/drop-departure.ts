import type { Node, NodeId } from './node.js';
import type { Store } from './store/index.js';

/** Project the source's auto-prune chain and the child lifted by an unsplit. */
export function projectDeparture(store: Store, source: NodeId, destination?: NodeId) {
  const removed = new Set<NodeId>([source]);
  let parentId = store.getNodeTruth(source)?.membership?.parentId;
  let replacement: { group: Node; survivor: Node } | undefined;
  while (parentId !== undefined && parentId !== destination) {
    const group = store.getNodeTruth(parentId);
    if (
      !group?.container ||
      (!group.container.autoPrune && !group.container.autoUnsplit) ||
      !group.membership ||
      store.isLocked(parentId, 'destroy')
    )
      break;
    const remaining = group.container.childOrder.filter((id) => !removed.has(id));
    if (remaining.length === 0 && group.container.autoPrune) {
      removed.add(parentId);
      parentId = group.membership.parentId;
      continue;
    }
    const survivor = remaining.length === 1 ? store.getNodeTruth(remaining[0]!) : undefined;
    const membership = survivor?.membership;
    if (
      survivor &&
      membership &&
      group.container.autoUnsplit &&
      !store.isLocked(parentId, 'dragOut') &&
      !store.isLocked(group.membership.parentId, 'arrange')
    ) {
      const placement = { ...membership.placement };
      delete placement.cell;
      delete placement.size;
      delete placement.share;
      delete placement.span;
      delete placement.page;
      delete placement.pinned;
      replacement = {
        group,
        survivor: {
          ...survivor,
          membership: {
            ...membership,
            parentId: group.membership.parentId,
            placement: { ...placement, ...group.membership.placement },
          },
        },
      };
    }
    break;
  }
  return { removed, replacement };
}
