import type { Node, NodeId } from './node.js';
import type { StoreView } from './store/view.js';

/** The pane whose mounted slot the projected child will occupy. */
export function childSlotProjection(
  mounted: StoreView,
  tree: StoreView,
  parentId: NodeId,
  sourceId: NodeId,
  created: (id: NodeId) => boolean,
  beforeChildren: () => readonly Node[],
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
  const filterRecord = (child: Node): Node | undefined => {
    if (!created(child.id)) return slotRecord(child);
    const incumbent = beforeChildren().find(
      ({ id }) => id !== sourceId && tree.getAncestors(id).some(({ id }) => id === child.id),
    );
    if (incumbent) return slotRecord(incumbent);
    const source = tree.getNode(sourceId);
    return source?.membership?.parentId === child.id ? source : undefined;
  };
  return { drawnAs, filterRecord };
}
