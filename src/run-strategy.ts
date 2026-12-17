import type { CollapseDrag } from './collapse.js';
import { previewLayout, usableOutcomeFor } from './container-host/outcome-preview.js';
import { DropTrials } from './dnd/DragEngine/accept/outcomes.js';
import { tryHandPreview } from './dnd/hand-preview.js';
import { noteHeadlessStrategy } from './focus/strategy-visibility.js';
import { guardChildFilter, runStrategyWithOptions } from './layout-node-adapter.js';
import { publishedTree } from './layout-tree.js';
import type {
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from './layout-types.js';
import type { Node, NodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import type { Store } from './store/index.js';

/**
 * Run a LayoutStrategy against the visible children of `parentId`.
 * Returns a LayoutResult keyed by NodeId. State is opaque to this helper;
 * callers manage it (typically via a per-container state slot).
 *
 * `natural` carries measured content extents keyed by child id, and reaches
 * only children that asked for them via `hints.sizing`. Supplying nothing is
 * the headless path and behaves as it did before content sizing existed.
 *
 * `drag` describes a drag in flight to the store's collapse policy, which the
 * store cannot know about by itself.
 *
 * A `preview` lays out the tree its drop leaves, as a `ContainerHost` does:
 * from the drag's trial, or for one set by hand, a trial run here without
 * asking accept policies. That layout reads the container's state from the
 * trial, not `state`. `registry` lays out a container the drop creates, such
 * as a split's new strip; without its strategy the preview lays out the tree
 * as it is.
 */
export function runStrategyForContainer<TState>(
  store: Store,
  parentId: NodeId,
  viewport: Size,
  strategy: LayoutStrategy<TState, string, unknown>,
  state: TState,
  preview?: LayoutPreview,
  natural?: ReadonlyMap<string, Size>,
  pointer?: { x: number; y: number },
  drag?: CollapseDrag,
  includeChild?: (node: Node) => boolean,
  registry?: StrategyRegistry,
): LayoutResult<NodeId, unknown> {
  const tree = publishedTree(store);
  const parent = tree.getNode(parentId);
  const live = store.getNodeTruth(parentId);
  const erased = strategy as LayoutStrategy<unknown, string, unknown>;
  if (parent?.container && live?.container?.strategyId === parent.container.strategyId) {
    noteHeadlessStrategy(store, live, erased, viewport);
  }
  const filter = guardChildFilter(store, includeChild);
  if (preview && parent?.container) {
    const strategies = new Map(registry);
    strategies.set(parent.container.strategyId, erased);
    const trial =
      preview.outcome ??
      tryHandPreview(store, parentId, preview, strategies, new DropTrials(store));
    const outcome = trial && usableOutcomeFor(store, parentId, strategies, trial);
    const previewed =
      outcome &&
      previewLayout(store, outcome, {
        sourceId: preview.insertId as NodeId,
        parentId,
        viewport,
        registry: strategies,
        preview: { insertId: preview.insertId, cursor: preview.cursor },
        ...(natural ? { natural } : {}),
        ...(filter ? { includeChild: filter } : {}),
        ...(drag ? { drag } : {}),
        ...(pointer ? { pointer } : {}),
      });
    if (previewed) return previewed;
  }
  return runStrategyWithOptions(
    tree,
    parentId,
    viewport,
    strategy,
    state,
    strategyOptions(parent?.container?.config),
    preview,
    natural,
    pointer,
    drag,
    filter,
  );
}
