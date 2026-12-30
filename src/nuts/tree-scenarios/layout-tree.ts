import { containerStrategy } from '../../focus/strategy-visibility.js';
import { columnStrategy } from '../../layout/column.js';
import { desktopStrategy } from '../../layout/desktop/index.js';
import { floatingStrategy } from '../../layout/floating.js';
import { gridStrategy } from '../../layout/grid/index.js';
import { shelfStrategy } from '../../layout/shelf.js';
import { skylineStrategy } from '../../layout/skyline.js';
import { stackStrategy } from '../../layout/stack.js';
import { stripStrategy } from '../../layout/strip/index.js';
import {
  type LayoutContext,
  layoutInput,
  layoutRow,
  limitsReadViewport,
  UNHOSTED,
} from '../../layout-node-adapter.js';
import type { LayoutResult, Rect, Size, StrategyRegistryEntry } from '../../layout-types.js';
import { asNodeId, type NodeId } from '../../node.js';
import { strategyOptions } from '../../same-config.js';
import type { Store } from '../../store/index.js';
import { strategyStateFor } from '../../strategy-state.js';
import { childFrame, drawnBounds, type TurnedFrame, unturnedBox } from '../turned-frame.js';

/**
 * Every `strategyId` a preset may name. A wrapper's bare id wraps nothing, and
 * `<wrapper>-<inner>` names the inner layer, the convention every exotic
 * fixture file shares.
 */
export const TREE_STRATEGIES: Record<string, StrategyRegistryEntry> = {
  strip: stripStrategy,
  grid: gridStrategy,
  stack: stackStrategy,
  shelf: shelfStrategy,
  skyline: skylineStrategy,
  column: columnStrategy,
  desktop: desktopStrategy(),
  'desktop-shelf': desktopStrategy(shelfStrategy),
  'desktop-grid': desktopStrategy(gridStrategy),
  floating: floatingStrategy(),
  'floating-grid': floatingStrategy(gridStrategy),
  'floating-strip': floatingStrategy(stripStrategy),
};

/** One container's pass in {@link layoutTree}: its own box and what its strategy returned. */
export interface ContainerPass {
  id: string;
  /**
   * The size the strategy laid out at, placed in root coordinates. Where the
   * container or an ancestor is turned, `x` and `y` put that size, unrotated,
   * about the center it is drawn around; `rects` holds the rotated bounds.
   */
  box: Rect;
  result: LayoutResult<NodeId, unknown>;
}

/**
 * Lays out every container under `rootId` the way `NodeRenderer` mounts them:
 * each container runs its strategy at the extent its parent gave it. Children
 * a strategy withheld (a background tab) get no pass, and native flow layout
 * is left to the host. `rects` are in root coordinates: a pane that is turned, or
 * inside a turned container, gets the axis-aligned bounds of its rotated box.
 */
export function layoutTree(
  store: Store,
  rootId: string,
  viewport: Size,
  strategies: Record<string, StrategyRegistryEntry> = TREE_STRATEGIES,
): { passes: ContainerPass[]; rects: Map<string, Rect> } {
  const registry = new Map(Object.entries(strategies));
  const context: LayoutContext = { ...UNHOSTED, registry, headlessRegistry: registry };
  let needsViewports = false;
  const passes: ContainerPass[] = [];
  const rects = new Map<string, Rect>();
  const visit = (id: string, frame: TurnedFrame, { w, h, z }: Size & { z: number }) => {
    const nodeId = asNodeId(id);
    const node = store.published.getNode(nodeId);
    const container = node?.container;
    if (!container || node.lifecycle.state !== 'visible' || node.hints?.render === 'flow') return;
    const strategy = containerStrategy(store, node, { drawnBy: registry });
    if (!strategy) throw new Error(`layoutTree: no strategy registered as ${container.strategyId}`);
    if (!needsViewports && id !== rootId)
      needsViewports = limitsReadViewport(store.published, nodeId, strategy);
    const row = layoutRow(store.published, nodeId, context);
    const options = strategyOptions(container.config);
    const state = strategyStateFor(container, strategy, row.items, options);
    const result = strategy.layout(
      layoutInput(row, context, { container: { w, h }, options, state }),
    ) as LayoutResult<NodeId, unknown>;
    passes.push({ id, box: unturnedBox(frame, w, h, z), result });
    for (const [cid, r] of result.placements) {
      rects.set(cid, drawnBounds(frame, r));
      visit(cid, childFrame(frame, r), { w: (r.turn ?? r).w, h: (r.turn ?? r).h, z: r.z });
    }
  };
  const frame = { x: 0, y: 0 };
  const rootBox = { ...viewport, z: 0 };
  visit(rootId, frame, rootBox);
  if (needsViewports) {
    context.headlessViewports = new Map(passes.map(({ id, box }) => [asNodeId(id), box]));
    passes.length = 0;
    rects.clear();
    visit(rootId, frame, rootBox);
  }
  return { passes, rects };
}
