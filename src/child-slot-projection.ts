import type { Node, NodeId } from './node.js';
import type { StoreView } from './store/view.js';

/** The pane whose mounted slot the projected child will occupy. */
export function childSlotProjection(
  mounted: StoreView,
  tree: StoreView,
  parentId: NodeId,
  sourceId: NodeId,
  created: (id: NodeId) => boolean,
) {
  const drawnAs = (id: NodeId): NodeId | undefined => {
    if (created(id)) return undefined;
    if (id === sourceId) return id;
    // A throttled publication can still draw a survivor inside several dissolved groups.
    let drawn = id;
    for (
      let parent = mounted.getParent(id);
      parent && parent.id !== parentId && !tree.getNode(parent.id);
      parent = mounted.getParent(parent.id)
    )
      drawn = parent.id;
    return drawn;
  };
  const slotRecord = (child: Node): Node => {
    const drawn = drawnAs(child.id);
    return (drawn !== undefined && drawn !== child.id && mounted.getNode(drawn)) || child;
  };
  const incumbentOf = (child: Node): Node | undefined => {
    for (const member of tree.getChildren(child.id)) {
      if (member.id === sourceId) continue;
      const slot = created(member.id) ? incumbentOf(member) : slotRecord(member);
      if (slot && mounted.getParent(slot.id)?.id === parentId) return slot;
    }
    return undefined;
  };
  const filterRecord = (child: Node): Node =>
    created(child.id) ? (incumbentOf(child) ?? child) : slotRecord(child);
  return { drawnAs, filterRecord };
}
