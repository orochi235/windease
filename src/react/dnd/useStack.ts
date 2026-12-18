import { useCallback, useSyncExternalStore } from 'react';
import { effectiveStack } from '../../focus/arrangement.js';
import { noteHeadlessStrategy } from '../../focus/strategy-visibility.js';
import { accessibleName, type NodeId, type Rect } from '../../index.js';
import { stackStrategy } from '../../layout/stack.js';
import { layoutContextOf, layoutRow } from '../../layout-node-adapter.js';
import { strategyOptions } from '../../same-config.js';
import { useChildren } from '../hooks.js';
import { useLayoutContext } from '../LayoutContext.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';

/** One tab in a {@link StackModel}: the child it selects and the label to
 *  show for it. */
export interface StackTab {
  id: NodeId;
  /** What to label the tab with. */
  title: string;
  /** This tab's own title bar under `tabs: 'stacked'`; see {@link StackModel.band}. */
  bar?: Rect;
}

/** A tabbed container rendered as data — the tabs, which is active, and the
 *  callbacks to switch or close one. Bring your own markup. */
export interface StackModel {
  /** The stack's visible children, in `childOrder`. */
  tabs: StackTab[];
  /** Which tab the strategy is showing. Uses the preview placement when the
   *  stack layout is in scope. Undefined for an empty stack or while showing
   *  an incoming preview that has no tab yet. */
  activeId: NodeId | undefined;
  /** Show `id`. A no-op for an id that is not a child of this stack. */
  activate(id: NodeId): void;
  /** The band the strategy reserved for tabs, in the stack's own coordinates.
   *  Read from the stack's layout, so it is set only where that layout is in
   *  scope: its `overlay`, its affordance renderers and its children. */
  band?: Rect;
}

/**
 * The tab model for a stack container. The strip itself is the consumer's to
 * draw — this answers what to draw and what a click means.
 *
 * @group Hooks
 */
export function useStack(containerId: NodeId): StackModel {
  const store = useStore();
  const children = useChildren(containerId);
  const registry = useOptionalStrategyRegistry();
  const selection = () => {
    const node = store.published.getNode(containerId);
    if (!node?.container) return undefined;
    const { config, strategyId } = node.container;
    return effectiveStack(store.published, node, config, registry?.get(strategyId));
  };

  const layout = useLayoutContext();
  const scoped = layout.containerId === containerId ? layout : undefined;
  const channels = scoped?.channels;
  const placements = scoped?.placements;
  const previewSourceId = scoped?.previewSourceId;
  const stack = selection();
  const visible = children.filter((child) => child.lifecycle.state === 'visible');
  const members = stack?.members(visible);
  const tabs = visible.flatMap((child) => {
    if (members && !members.has(child.id)) return [];
    const tab: StackTab = { id: child.id, title: accessibleName(store.published, child.id) };
    const bar = rectOf(channels?.get(child.id), 'tab');
    if (bar) tab.bar = bar;
    return [tab];
  });
  const band =
    (previewSourceId === undefined ? undefined : rectOf(channels?.get(previewSourceId), 'band')) ??
    tabs.map(({ id }) => rectOf(channels?.get(id), 'band')).find((rect) => rect !== undefined);

  // A preview can reorder the fallback tab without changing the store's order.
  const placedTab =
    tabs.find((tab) => tab.id !== previewSourceId && placements?.has(tab.id)) ??
    tabs.find((tab) => placements?.has(tab.id));
  const showingIncoming = previewSourceId !== undefined && placements?.has(previewSourceId);
  const readFallback = () => {
    const stack = selection();
    if ((scoped && stack?.paged) || placedTab || showingIncoming) return undefined;
    const node = store.published.getNode(containerId);
    if (!node) return undefined;
    const children = store.published
      .getChildren(containerId)
      .filter((child) => child.lifecycle.state === 'visible');
    const members = stack?.members(children);
    const { items } = layoutRow(store.published, containerId, layoutContextOf(store, node), {
      children: members ? children.filter(({ id }) => members.has(id)) : children,
    });
    const shown = stackStrategy.shownChildren?.({
      items,
      state: undefined,
      options: stack?.options ?? strategyOptions(node.container?.config),
    });
    return shown?.[0] as NodeId | undefined;
  };
  const fallback = useSyncExternalStore(
    (listener) => store.subscribe(listener),
    readFallback,
    readFallback,
  );
  const activeId = placedTab?.id ?? fallback;

  const activate = useCallback(
    (id: NodeId) => {
      const node = store.truth.getNode(containerId);
      if (!node?.container?.childOrder.includes(id)) return;
      const strategy = registry?.get(node.container.strategyId);
      if (strategy) noteHeadlessStrategy(store, node, strategy);
      const stack = effectiveStack(store.truth, node, node.container.config, strategy);
      const child = store.truth.getNode(id);
      if (stack && (child?.lifecycle.state !== 'visible' || !stack.includes(child))) return;
      store.setActiveChild(containerId, id);
    },
    [store, containerId, registry],
  );

  return band ? { tabs, activeId, activate, band } : { tabs, activeId, activate };
}

function rectOf(c: Record<string, number> | undefined, prefix: 'band' | 'tab'): Rect | undefined {
  const x = c?.[`${prefix}X`];
  if (c === undefined || x === undefined) return undefined;
  return { x, y: c[`${prefix}Y`] ?? 0, z: 0, w: c[`${prefix}W`] ?? 0, h: c[`${prefix}H`] ?? 0 };
}
