import { columnStrategy } from '../../layout/column.js';
import { desktopStrategy } from '../../layout/desktop/index.js';
import { floatingStrategy } from '../../layout/floating.js';
import { gridStrategy } from '../../layout/grid/index.js';
import { shelfStrategy } from '../../layout/shelf.js';
import { skylineStrategy } from '../../layout/skyline.js';
import { stackStrategy } from '../../layout/stack.js';
import { stripStrategy } from '../../layout/strip/index.js';
import { projectContainerChildren } from '../../layout-node-adapter.js';
import { publishedTree } from '../../layout-tree.js';
import type { LayoutResult, LayoutStrategy, Rect, Size } from '../../layout-types.js';
import { asNodeId, type NodeId } from '../../node.js';
import type { Store } from '../../store/index.js';
import { strategyStateFor } from '../../strategy-state.js';

/**
 * Every `strategyId` a preset may name. A wrapper's bare id wraps nothing, and
 * `<wrapper>-<inner>` names the inner layer, the convention every exotic
 * fixture file shares.
 */
export const TREE_STRATEGIES: Record<string, LayoutStrategy<unknown, string, unknown>> = {
  strip: stripStrategy as never,
  grid: gridStrategy as never,
  stack: stackStrategy as never,
  shelf: shelfStrategy as never,
  skyline: skylineStrategy as never,
  column: columnStrategy as never,
  desktop: desktopStrategy() as never,
  'desktop-shelf': desktopStrategy(shelfStrategy) as never,
  'desktop-grid': desktopStrategy(gridStrategy) as never,
  floating: floatingStrategy() as never,
  'floating-grid': floatingStrategy(gridStrategy) as never,
  'floating-strip': floatingStrategy(stripStrategy) as never,
};

/** One container's pass in {@link layoutTree}: its own box and what its strategy returned. */
export interface ContainerPass {
  id: string;
  /** The container's box in root coordinates. */
  box: Rect;
  result: LayoutResult<NodeId, unknown>;
}

/**
 * Lays out every container under `rootId` the way `NodeRenderer` mounts them:
 * each container runs its strategy at the extent its parent gave it. Children
 * a strategy withheld (a background tab) get no pass, and native flow layout
 * is left to the host. Absolute rects are in root coordinates.
 */
export function layoutTree(
  store: Store,
  rootId: string,
  viewport: Size,
  strategies: Record<string, LayoutStrategy<unknown, string, unknown>> = TREE_STRATEGIES,
): { passes: ContainerPass[]; rects: Map<string, Rect> } {
  const passes: ContainerPass[] = [];
  const rects = new Map<string, Rect>();
  const visit = (id: string, box: Rect) => {
    const nodeId = asNodeId(id);
    const node = store.getNode(nodeId);
    const container = node?.container;
    if (!container || node.lifecycle.state !== 'visible' || node.hints?.render === 'flow') return;
    const strategy = Object.hasOwn(strategies, container.strategyId)
      ? strategies[container.strategyId]
      : undefined;
    if (!strategy) throw new Error(`layoutTree: no strategy registered as ${container.strategyId}`);
    const { items, hidden } = projectContainerChildren(publishedTree(store), nodeId);
    const options = (container.config ?? {}) as Record<string, unknown>;
    const state = strategyStateFor(container, strategy, items, options);
    const result = strategy.layout({
      items,
      container: { w: box.w, h: box.h },
      options,
      state,
      ...(hidden.length ? { hidden } : {}),
    }) as LayoutResult<NodeId, unknown>;
    passes.push({ id, box, result });
    for (const [cid, r] of result.placements) {
      const abs = { x: box.x + r.x, y: box.y + r.y, z: r.z, w: r.w, h: r.h };
      rects.set(cid, abs);
      const drawn = r.turn
        ? {
            ...abs,
            x: abs.x + (abs.w - r.turn.w) / 2,
            y: abs.y + (abs.h - r.turn.h) / 2,
            w: r.turn.w,
            h: r.turn.h,
          }
        : abs;
      visit(cid, drawn);
    }
  };
  visit(rootId, { x: 0, y: 0, z: 0, w: viewport.w, h: viewport.h });
  return { passes, rects };
}
