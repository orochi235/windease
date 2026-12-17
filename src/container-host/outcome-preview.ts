import { projectContainerChildren, runStrategyWithOptions } from '../layout-node-adapter.js';
import { type LayoutTree, outcomeTree } from '../layout-tree.js';
import type { LayoutResult, LayoutStrategy, PlacedRect, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import type { Store } from '../store/index.js';
import type { TrialOutcome } from '../store/trial.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';

/** What a container is laid out with, besides the tree. */
export interface OutcomeLayoutInputs {
  readonly viewport: Size;
  readonly registry: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;
  readonly natural?: ReadonlyMap<string, Size>;
  /** The host's filter over its own children. */
  readonly includeChild?: (node: Node) => boolean;
}

/** Lay out `parentId` as `tree` holds it: the post-drop layout when `tree` is a trial's outcome. */
export function layoutOutcome(
  tree: LayoutTree,
  parentId: NodeId,
  { viewport, registry, natural, includeChild }: OutcomeLayoutInputs,
): LayoutResult<NodeId, unknown> {
  const container = tree.getNode(parentId)?.container;
  const strategy = container && registry.get(container.strategyId);
  if (!container || !strategy) {
    trace(
      'layout',
      `outcome: ${parentId} not laid out, ${container ? `no strategy ${container.strategyId}` : 'no container'}`,
    );
    return { placements: new Map(), affordances: [] };
  }
  const options = strategyOptions(container.config);
  const { items } = projectContainerChildren(tree, parentId, natural, undefined, includeChild);
  return runStrategyWithOptions(
    tree,
    parentId,
    viewport,
    strategy,
    strategyStateFor(container, strategy, items, options),
    options,
    undefined,
    natural,
    undefined,
    undefined,
    undefined,
    includeChild,
  );
}

/** What {@link previewPlacements} lays out: `parentId` as the drop of `sourceId` leaves it. */
export interface PreviewPlacementInputs extends OutcomeLayoutInputs {
  readonly sourceId: NodeId;
  readonly parentId: NodeId;
}

/**
 * The placements a drop's trial gives `parentId`'s children, keyed by the
 * elements its host already renders. A wrapper the drop creates has no
 * element, so its children are placed in its rect, in `parentId`'s
 * coordinates. A survivor still renders inside the group the drop dissolves,
 * so its rect goes to the group. `sourceId`, the dragged node, keeps its own
 * id: the host renders it wherever it lands.
 */
export function previewPlacements(
  store: Store,
  trial: Pick<TrialOutcome<unknown>, 'reader' | 'touched'>,
  inputs: PreviewPlacementInputs,
): Map<NodeId, PlacedRect> {
  const { sourceId, parentId, registry, natural } = inputs;
  const tree = outcomeTree(store, trial.reader);
  const out = new Map<NodeId, PlacedRect>();
  const place = (id: NodeId, rect: PlacedRect) => {
    if (trial.touched.has(id) && !store.getNodeTruth(id)) {
      // `includeChild` filters the host's own children, and these are the wrapper's.
      const inner = layoutOutcome(tree, id, {
        viewport: { w: rect.w, h: rect.h },
        registry,
        ...(natural ? { natural } : {}),
      });
      trace('layout', `preview: new wrapper ${id} places ${inner.placements.size}`);
      for (const [child, r] of inner.placements) {
        place(child, { ...r, x: rect.x + r.x, y: rect.y + r.y });
      }
      return;
    }
    // The host renders the published tree, which a throttle can hold behind truth.
    const mounted = id === sourceId ? undefined : store.getParent(id);
    const dissolved = mounted && mounted.id !== parentId && !trial.reader.getNode(mounted.id);
    if (dissolved) trace('layout', `preview: survivor ${id} drawn as ${mounted.id}`);
    out.set(dissolved ? mounted.id : id, rect);
  };
  const { placements } = layoutOutcome(tree, parentId, inputs);
  for (const [id, rect] of placements) place(id, rect);
  return out;
}
