import { projectContainerChildren, runStrategyWithOptions } from '../layout-node-adapter.js';
import { type LayoutTree, outcomeTree } from '../layout-tree.js';
import type { LayoutResult, LayoutStrategy, PlacedRect, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import type { Store } from '../store/index.js';
import type { TrialOutcome } from '../store/trial.js';
import { trace } from '../trace.js';

type Registry = ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;

/** Lay out `parentId` as `tree` holds it: the post-drop layout when `tree` is a trial's outcome. */
export function layoutOutcome(
  tree: LayoutTree,
  parentId: NodeId,
  viewport: Size,
  registry: Registry,
  natural?: ReadonlyMap<string, Size>,
  includeChild?: (node: Node) => boolean,
): LayoutResult<NodeId, unknown> {
  const container = tree.getNode(parentId)?.container;
  const strategy = container && registry.get(container.strategyId);
  if (!container || !strategy) return { placements: new Map(), affordances: [] };
  const options = strategyOptions(container.config);
  const state =
    container.state === undefined
      ? strategy.initialState?.(
          projectContainerChildren(tree, parentId, natural, undefined, includeChild).items,
          options,
        )
      : container.state;
  return runStrategyWithOptions(
    tree,
    parentId,
    viewport,
    strategy,
    state,
    options,
    undefined,
    natural,
    undefined,
    undefined,
    undefined,
    includeChild,
  );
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
  sourceId: NodeId,
  parentId: NodeId,
  viewport: Size,
  registry: Registry,
  natural?: ReadonlyMap<string, Size>,
  includeChild?: (node: Node) => boolean,
): Map<NodeId, PlacedRect> {
  const tree = outcomeTree(store, trial.reader);
  const out = new Map<NodeId, PlacedRect>();
  const place = (id: NodeId, rect: PlacedRect) => {
    if (trial.touched.has(id) && !store.getNodeTruth(id)) {
      const inner = layoutOutcome(tree, id, { w: rect.w, h: rect.h }, registry, natural);
      trace('layout', `preview: new wrapper ${id} places ${inner.placements.size} in ${parentId}`);
      for (const [child, r] of inner.placements) {
        place(child, { ...r, x: rect.x + r.x, y: rect.y + r.y });
      }
      return;
    }
    const mounted = id === sourceId ? undefined : store.getParentTruth(id);
    const dissolved = mounted && mounted.id !== parentId && !trial.reader.getNode(mounted.id);
    if (dissolved) trace('layout', `preview: survivor ${id} drawn as ${mounted.id}`);
    out.set(dissolved ? mounted.id : id, rect);
  };
  const { placements } = layoutOutcome(tree, parentId, viewport, registry, natural, includeChild);
  for (const [id, rect] of placements) place(id, rect);
  return out;
}
