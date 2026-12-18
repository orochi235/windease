import { layoutStrategyFor } from './focus/strategy-visibility.js';
import { readFloatSizeRecord } from './layout/float-size-record.js';
import { itemSize, tearSizeOf } from './layout/item-place.js';
import { layoutContextOf, layoutItem } from './layout-node-adapter.js';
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
  // Unsplit hands the survivor the old slot and owns the transferred float size.
  const placement = { ...group.membership.placement };
  const record = readFloatSizeRecord(placement);
  const strategy = record && layoutStrategyFor(view.store, grandparent);
  const item = strategy?.float && layoutItem(view, group, layoutContextOf(view.store, grandparent));
  const size = item && (tearSizeOf(item) ?? itemSize(item));
  if (record && size) {
    placement[record.key] = {
      ...record.record,
      wrote: size,
      prior: survivor.hints?.preferredSize ?? null,
    };
  }
  return {
    group,
    survivor: {
      ...survivor,
      ...(size ? { hints: { ...survivor.hints, preferredSize: size } } : {}),
      membership: {
        ...survivor.membership,
        parentId: group.membership.parentId,
        placement,
      },
    },
  };
}
