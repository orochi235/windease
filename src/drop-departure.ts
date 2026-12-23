import { readFloatSizeRecord, rebaseFloatSizeRecord } from './layout/float-size-record.js';
import type { Node, NodeId } from './node.js';
import { captureRow } from './store/replace-slot.js';
import type { StoreView } from './store/view.js';
import { recordedFloatSize } from './tear.js';

export interface DepartureReplacement {
  group: Node;
  survivor: Node;
}

/** Find the slots a departure removes and the nodes involved in an unsplit, without laying them out. */
export function projectDepartureStructure(view: StoreView, source: NodeId, destination?: NodeId) {
  const removed = new Set<NodeId>([source]);
  let parentId = view.getNode(source)?.membership?.parentId;
  let replacement: ReturnType<typeof promotionNodes>;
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
      replacement = promotionNodes(view, group, view.getNode(soleChild));
    }
    break;
  }
  if (parentId !== undefined && parentId === destination && removed.size > 1) {
    const group = view.getNode(parentId);
    // The promoted arrival is the only child after the source's final
    // pruned wrapper disappears from this destination.
    if (group?.container?.childOrder.every((id) => removed.has(id))) {
      replacement = promotionNodes(view, group, view.getNode(source));
    }
  }
  return { removed, replacement };
}

function promotionNodes(view: StoreView, group: Node, survivor: Node | undefined) {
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
  return {
    group,
    survivor,
    grandparent,
    groupMembership: group.membership,
    survivorMembership: survivor.membership,
  };
}

/** Project the departure and give the lifted child its settled placement and size. */
export function projectDeparture(
  view: StoreView,
  source: NodeId,
  destination?: NodeId,
): { removed: Set<NodeId>; replacement: DepartureReplacement | undefined } {
  const { removed, replacement } = projectDepartureStructure(view, source, destination);
  if (!replacement) return { removed, replacement: undefined };
  const { group, survivor, grandparent, groupMembership, survivorMembership } = replacement;
  // Unsplit hands the survivor the old slot and owns the transferred float size.
  const placement = { ...groupMembership.placement };
  const record = readFloatSizeRecord(placement);
  const size =
    record &&
    recordedFloatSize(view, group, grandparent, () =>
      captureRow(view, grandparent, group.id, survivor.id),
    );
  rebaseFloatSizeRecord(placement, survivor, size);
  return {
    removed,
    replacement: {
      group,
      survivor: {
        ...survivor,
        ...(size ? { hints: { ...survivor.hints, preferredSize: size } } : {}),
        membership: { ...survivorMembership, parentId: groupMembership.parentId, placement },
      },
    },
  };
}
