import { effectiveStack } from '../focus/arrangement.js';
import { type AttachedHost, focusHost } from '../focus/strategy-visibility.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import { childrenShowing } from '../showing.js';
import { configKey, replaceContainer, type StoreCore } from './core.js';
import { recentAfter } from './fallback.js';
import type { StoreView } from './view.js';

type Stack = NonNullable<ReturnType<typeof effectiveStack>>;

interface Visit {
  lifecycle: LifecycleCap;
  tab: NodeId | undefined;
  host: AttachedHost | undefined;
}

export type RecentTabChanges = Map<NodeId, Visit> | null | undefined;

function recentStack(view: StoreView, parent: Node, host?: AttachedHost): Stack | undefined {
  const config = parent.container?.config;
  if (configKey(config, 'fallback') !== 'recent' && configKey(config, 'inner') === undefined)
    return undefined;
  const drawing = host ?? focusHost(view.store, parent.id);
  const stack = effectiveStack(view, parent, config, undefined, drawing);
  return stack?.options.fallback === 'recent' ? stack : undefined;
}

/** The tab drawn in the stack layer of the selected view. */
export function frontRecentTab(
  view: StoreView,
  parent: Node,
  host?: AttachedHost,
  stack: Pick<Stack, 'host' | 'includes'> | undefined = recentStack(view, parent, host),
): NodeId | undefined {
  if (!stack) return undefined;
  const drawing = stack.host ?? host;
  const shown = childrenShowing(view, parent, drawing ? { host: drawing } : undefined);
  for (const [id, answer] of shown) {
    if (answer !== 'open' && answer !== 'small') continue;
    const tab = view.getNode(id);
    if (tab && stack.includes(tab)) return id;
  }
  return undefined;
}

export function settledRecentTabs(
  recent: readonly NodeId[] | undefined,
  from: NodeId | undefined,
  to: NodeId | undefined,
  order: readonly NodeId[],
): readonly NodeId[] | undefined {
  const former = from !== undefined && order.includes(from) ? from : undefined;
  return from === to || (former === undefined && recent === undefined)
    ? recent
    : recentAfter(recent, former, to);
}

/** Settle the visit between two records of the same stack. */
export function projectedRecentTabs(
  before: StoreView,
  prior: Node,
  after: StoreView,
  next: Node,
): readonly NodeId[] | undefined {
  const stack = recentStack(after, next);
  if (!stack || !next.container) return undefined;
  return settledRecentTabs(
    next.container.recentIds,
    frontRecentTab(before, prior),
    frontRecentTab(after, next, stack.host, stack),
    next.container.childOrder,
  );
}

/** Remember the live display before the first write to this stack in an operation. */
export function captureRecentTab(
  c: StoreCore,
  parent: Node | undefined,
  host?: AttachedHost,
): void {
  if (c.recentTabChanges === undefined || !parent?.container || c.recentTabChanges?.has(parent.id))
    return;
  const view = c.store.truth;
  const stack = recentStack(view, parent, host);
  if (!stack && parent.container.recentIds === undefined) return;
  const drawing = stack?.host ?? host;
  const tab = stack && frontRecentTab(view, parent, drawing, stack);
  c.recentTabChanges ??= new Map();
  const changes = c.recentTabChanges;
  c.journal.note(changes, parent.id, () => changes.delete(parent.id));
  changes.set(parent.id, {
    lifecycle: parent.lifecycle,
    tab,
    host: drawing,
  });
}

export function captureParentRecentTab(c: StoreCore, id: NodeId | undefined): void {
  if (id !== undefined) captureRecentTab(c, c.nodes.get(id));
}

/** Nested writes belong to the same visit, including page turns and automatic fallback. */
export function recordRecentTabChanges<T>(c: StoreCore, fn: () => T): T {
  if (c.recentTabChanges !== undefined) return fn();
  c.recentTabChanges = null;
  try {
    const result = fn();
    const changes = c.recentTabChanges as RecentTabChanges;
    c.recentTabChanges = undefined;
    if (!changes) return result;
    for (const [id, { lifecycle, tab: from, host }] of changes) {
      const parent = c.nodes.get(id);
      if (parent?.lifecycle !== lifecycle || !parent.container || lifecycle.state === 'destroyed')
        continue;
      const { childOrder, recentIds } = parent.container;
      const view = c.store.truth;
      const stack = recentStack(view, parent, host);
      if (!stack) {
        if (recentIds !== undefined) replaceContainer(c, id, ({ recentIds: _old, ...cap }) => cap);
        continue;
      }
      const to = frontRecentTab(view, parent, host, stack);
      const next = settledRecentTabs(recentIds, from, to, childOrder);
      if (next !== undefined && next !== recentIds)
        replaceContainer(c, id, (cap) => ({ ...cap, recentIds: next }));
    }
    return result;
  } finally {
    c.recentTabChanges = undefined;
  }
}
