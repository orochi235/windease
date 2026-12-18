import type { Node, NodeId } from './node.js';
import type { StoreView } from './store/view.js';

export interface DepartureReplacement {
  group: Node;
  survivor: Node;
}

/** Project the source's auto-prune chain and the child lifted by an unsplit. */
export function projectDeparture(view: StoreView, source: NodeId, destination?: NodeId) {
  const removed = new Set<NodeId>([source]);
  let parentId = view.getNode(source)?.membership?.parentId;
  let replacement: DepartureReplacement | undefined;
  while (parentId !== undefined && parentId !== destination) {
    const group = view.getNode(parentId);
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
    if (soleChild !== undefined) {
      replacement = projectPromotion(view, group, view.getNode(soleChild));
    }
    break;
  }
  if (parentId !== undefined && parentId === destination && removed.size > 1) {
    const group = view.getNode(parentId);
    // The promoted arrival is the only child after the source's final
    // pruned wrapper disappears from this destination.
    if (group?.container?.childOrder.every((id) => removed.has(id))) {
      replacement = projectPromotion(view, group, view.getNode(source));
    }
  }
  return { removed, replacement };
}

function projectPromotion(view: StoreView, group: Node, survivor: Node | undefined) {
  const parentId = group.membership?.parentId;
  const grandparent = parentId === undefined ? undefined : view.getNode(parentId);
  if (
    !survivor?.membership ||
    view.stateOf(survivor.lifecycle) === 'destroyed' ||
    !group.membership ||
    !group.container?.autoUnsplit ||
    group.lock?.destroy ||
    group.lock?.dragOut ||
    !grandparent?.container ||
    grandparent.lifecycle.state === 'destroyed' ||
    grandparent.lock?.arrange
  )
    return undefined;
  // Unsplit clears the survivor's old placement and gives it the group's slot.
  return {
    group,
    survivor: {
      ...survivor,
      membership: {
        ...survivor.membership,
        parentId: group.membership.parentId,
        placement: { ...group.membership.placement },
      },
    },
  };
}
