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
      group.lock?.destroy
    )
      break;
    // A second remaining child rules out both forms of coalescence.
    let soleChild: NodeId | undefined;
    let multiple = false;
    for (const id of group.container.childOrder) {
      if (removed.has(id)) continue;
      if (soleChild !== undefined) {
        multiple = true;
        break;
      }
      soleChild = id;
    }
    if (multiple) break;
    if (soleChild === undefined && group.container.autoPrune) {
      removed.add(parentId);
      parentId = group.membership.parentId;
      continue;
    }
    const survivor = soleChild === undefined ? undefined : store.getNodeTruth(soleChild);
    const membership = survivor?.membership;
    const grandparent = store.getNodeTruth(group.membership.parentId);
    if (
      survivor &&
      membership &&
      group.container.autoUnsplit &&
      !group.lock?.dragOut &&
      grandparent?.container &&
      grandparent.lifecycle.state !== 'destroyed' &&
      !grandparent.lock?.arrange
    ) {
      // Unsplit clears the survivor's old placement and gives it the group's slot.
      replacement = {
        group,
        survivor: {
          ...survivor,
          membership: {
            ...membership,
            parentId: group.membership.parentId,
            placement: { ...group.membership.placement },
          },
        },
      };
    }
    break;
  }
  return { removed, replacement };
}
