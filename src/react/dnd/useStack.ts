import { useCallback, useSyncExternalStore } from 'react';
import { effectiveStack } from '../../focus/arrangement.js';
import {
  drawnContainerState,
  focusHost,
  focusHostForRender,
  focusLayoutInputs,
  headlessLayoutSnapshot,
  navigationHost,
  noteHeadlessStrategy,
  watchHost,
} from '../../focus/strategy-visibility.js';
import { accessibleName, type NodeId, type Rect } from '../../index.js';
import { stackStrategy } from '../../layout/stack.js';
import { layoutInput, layoutRow } from '../../layout-node-adapter.js';
import { strategyOptions } from '../../same-config.js';
import { setActiveChild } from '../../store/container.js';
import { coreOf } from '../../store/core.js';
import { mutate } from '../../store/transaction.js';
import { scopeHosts } from '../container-layout/binding.js';
import { useChildren, useNode } from '../hooks.js';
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
  const parent = useNode(containerId);
  const readState = () => store.published.getContainerState(containerId);
  const storedState = useSyncExternalStore(
    (listener) => store.subscribe(listener),
    readState,
    readState,
  );
  const layout = useLayoutContext();
  const scoped = layout.containerId === containerId ? layout : undefined;
  const outside = scoped === undefined;
  const register = scoped?.registerPlacementControl;
  const drawnBy = register && scopeHosts.get(register);
  // The one view this model describes: the scope's own, or the newest from outside.
  const flow = parent?.hints?.render === 'flow';
  const findHost = useCallback(
    () =>
      outside
        ? focusHostForRender(store, containerId, flow)
        : navigationHost(store, containerId, drawnBy, registry ?? undefined, flow),
    [store, containerId, outside, drawnBy, registry, flow],
  );
  // The scope's own container renders on its host's changes, so inside it only another host counts.
  const readHost = () => {
    const host = findHost();
    return host ? (outside ? host.inputs() : host) : headlessLayoutSnapshot(store, parent);
  };
  useSyncExternalStore(
    useCallback(
      (listener) => watchHost(store, containerId, findHost, listener),
      [store, containerId, findHost],
    ),
    readHost,
    readHost,
  );
  const previewSourceId = scoped?.previewSourceId;
  const inputs = parent && focusLayoutInputs(store, parent, registry ?? undefined, findHost());
  const strategy = inputs?.strategy;
  const config = parent?.container?.config;
  const stack = parent && effectiveStack(store.published, parent, config, strategy, inputs?.host);
  const visible = children.filter((child) => child.lifecycle.state === 'visible');
  const members = stack?.members(visible);
  const candidates = visible.filter(({ id }) => !members || members.has(id));

  // Use the scope's preview result when present. An external strip can project
  // the committed result using the same measured inputs as the container.
  const options = strategyOptions(config);
  const viewport = inputs?.viewport;
  // `shownChildren` answers for navigation, which leaves out a body with no room to enter.
  const project = !scoped && strategy && viewport;
  const row =
    (!scoped || !stack?.paged) &&
    layoutRow(
      store.published,
      containerId,
      {
        natural: inputs?.natural,
        includeChild: inputs?.includeChild,
        pointer: inputs?.pointer,
        registry: inputs?.registry,
        drag: inputs?.drag,
      },
      { children },
    );
  const noted = inputs?.noted;
  const state = drawnContainerState(storedState, noted);
  const pointer = inputs?.pointer;
  const query = row && {
    items: row.items,
    state: state === undefined ? strategy?.initialState?.(row.items, options) : state,
    options,
    ...(viewport ? { container: viewport } : {}),
    ...(pointer ? { pointer } : {}),
    ...(row.hidden.length > 0 ? { hidden: row.hidden } : {}),
  };
  const projected =
    project && row && query
      ? strategy.layout(layoutInput(row, { pointer }, { ...query, container: viewport }))
      : undefined;
  const channels = scoped?.channels ?? projected?.channels;
  const pageMembers = scoped?.pageMembers ?? projected?.pageMembers;
  const placements = scoped?.placements ?? projected?.placements;
  const shown = !projected && query ? strategy?.shownChildren?.(query) : undefined;
  const placedTab =
    candidates.find(({ id }) => id !== previewSourceId && placements?.has(id)) ??
    candidates.find(({ id }) => placements?.has(id));
  const showingIncoming = previewSourceId !== undefined && placements?.has(previewSourceId);
  const pageId = showingIncoming && !placedTab ? previewSourceId : placedTab?.id;
  const page = pageId === undefined ? undefined : channels?.get(pageId)?.page;
  const tabs = candidates.flatMap((child) => {
    if (
      stack?.flowed &&
      (pageMembers
        ? !pageMembers.has(child.id)
        : page !== undefined && channels?.get(child.id)?.page !== page)
    )
      return [];
    const tab: StackTab = { id: child.id, title: accessibleName(store.published, child.id) };
    const bar = rectOf(scoped?.channels?.get(child.id), 'tab');
    if (bar) tab.bar = bar;
    return [tab];
  });
  const band =
    (previewSourceId === undefined
      ? undefined
      : rectOf(scoped?.channels?.get(previewSourceId), 'band')) ??
    tabs
      .map(({ id }) => rectOf(scoped?.channels?.get(id), 'band'))
      .find((rect) => rect !== undefined);

  const fallback =
    !showingIncoming && (!scoped || !stack?.paged) && !placedTab
      ? (tabs.find(({ id }) => shown?.includes(id))?.id ??
        (strategy?.shownChildren === undefined && !projected && query
          ? (stackStrategy.shownChildren?.({
              state: undefined,
              items: query.items.filter(({ id }) => !members || members.has(id)),
              options: stack?.options ?? options,
            })?.[0] as NodeId | undefined)
          : undefined))
      : undefined;
  const activeId = placedTab?.id ?? fallback;

  const activate = useCallback(
    (id: NodeId) => {
      const node = store.truth.getNode(containerId);
      if (!node?.container?.childOrder.includes(id)) return;
      const renderer = outside
        ? focusHost(store, containerId)
        : navigationHost(store, containerId, drawnBy, registry ?? undefined);
      const { host, strategy } = focusLayoutInputs(store, node, registry ?? undefined, renderer);
      if (registry && strategy) noteHeadlessStrategy(store, node, strategy);
      const stack = effectiveStack(store.truth, node, node.container.config, strategy, host);
      const child = store.truth.getNode(id);
      if (stack && (child?.lifecycle.state !== 'visible' || !stack.includesTab(child))) return;
      const core = coreOf(store);
      mutate(core, () => setActiveChild(core, containerId, id, host));
    },
    [store, containerId, registry, outside, drawnBy],
  );

  return band ? { tabs, activeId, activate, band } : { tabs, activeId, activate };
}

function rectOf(c: Record<string, number> | undefined, prefix: 'band' | 'tab'): Rect | undefined {
  const x = c?.[`${prefix}X`];
  if (c === undefined || x === undefined) return undefined;
  return { x, y: c[`${prefix}Y`] ?? 0, z: 0, w: c[`${prefix}W`] ?? 0, h: c[`${prefix}H`] ?? 0 };
}
