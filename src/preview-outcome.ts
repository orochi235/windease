import type { NodeId } from './node.js';
import type { TruthView } from './store/view.js';

/**
 * @internal What a drop's trial left: the tree to lay out, the ids it wrote,
 * the store version it read, the container the source joins or wraps a child
 * of, and the hovered one.
 */
export interface PreviewOutcome {
  readonly reader: TruthView;
  readonly touched: ReadonlySet<NodeId>;
  readonly version: number;
  readonly targetId: NodeId;
  readonly hoveredId: NodeId;
  /** Get the active drag’s current answer after external inputs change. */
  readonly refresh?: () => PreviewOutcome | undefined;
}
