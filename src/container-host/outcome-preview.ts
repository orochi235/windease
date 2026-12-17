import { projectContainerChildren, runStrategyWithOptions } from '../layout-node-adapter.js';
import type { LayoutTree } from '../layout-tree.js';
import type { LayoutResult, LayoutStrategy, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';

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
