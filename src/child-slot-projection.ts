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
  const filterRecord = (child: Node): Node | undefined => {
    const drawn = drawnAs(child.id);
    if (drawn !== undefined)
      return (drawn !== child.id && mounted.getNode(drawn)) || child;
    return beforeChildren().find(
      ({ id }) => id !== sourceId && tree.getAncestors(id).some(({ id }) => id === child.id),
    );
  };
  return { drawnAs, filterRecord };
}
