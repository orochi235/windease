import { composedParent } from '../../view-dom.js';
import { openShadowAncestry } from './domFocusAdapter.js';

export interface PaneScopeWatcher {
  /** A shadow tree started or stopped holding panes. */
  tree?(tree: ShadowRoot, held: boolean): void;
  /** The mounted panes or their projection trees changed. */
  changed?(): void;
  /** A slot in one of those trees was reassigned. */
  slotted?(): void;
}

export interface PaneScopes {
  observe(element: Element): () => void;
  /** Re-read where every pane is projected. */
  follow(): void;
  elements(): Iterable<Element>;
  trees(): Iterable<ShadowRoot>;
  watch(watcher: PaneScopeWatcher): () => void;
}

/** Open shadow trees a pane is projected through, or would be once it is slotted. */
function paneTrees(element: Element): Set<ShadowRoot> {
  const trees = openShadowAncestry(element);
  for (let host = composedParent(element); host; host = composedParent(host)) {
    if (host.shadowRoot) trees.add(host.shadowRoot);
  }
  return trees;
}

/** Tracks the shadow trees the mounted panes are projected through. */
export function createPaneScopes(): PaneScopes {
  const panes = new Set<{ element: Element; trees: Set<ShadowRoot> }>();
  const counts = new Map<ShadowRoot, number>();
  const watchers = new Set<PaneScopeWatcher>();
  const onSlotChange = () => {
    for (const watcher of watchers) watcher.slotted?.();
  };
  const retain = (tree: ShadowRoot) => {
    const count = counts.get(tree) ?? 0;
    counts.set(tree, count + 1);
    if (count > 0) return false;
    tree.addEventListener('slotchange', onSlotChange);
    for (const watcher of watchers) watcher.tree?.(tree, true);
    return true;
  };
  const release = (tree: ShadowRoot) => {
    const count = counts.get(tree) ?? 0;
    if (count > 1) {
      counts.set(tree, count - 1);
      return false;
    }
    counts.delete(tree);
    tree.removeEventListener('slotchange', onSlotChange);
    for (const watcher of watchers) watcher.tree?.(tree, false);
    return true;
  };
  /** Whether the set of held trees changed. */
  const place = (pane: { trees: Set<ShadowRoot> }, next: Set<ShadowRoot>) => {
    let changed = false;
    const previous = pane.trees;
    pane.trees = next;
    for (const tree of next) if (!previous.has(tree)) changed = retain(tree) || changed;
    for (const tree of previous) if (!next.has(tree)) changed = release(tree) || changed;
    return changed;
  };
  const report = (changed: boolean) => {
    if (changed) for (const watcher of watchers) watcher.changed?.();
  };
  return {
    observe(element) {
      const pane = { element, trees: new Set<ShadowRoot>() };
      panes.add(pane);
      place(pane, paneTrees(element));
      report(true);
      return () => {
        panes.delete(pane);
        place(pane, new Set());
        report(true);
      };
    },
    follow() {
      let changed = false;
      for (const pane of panes) changed = place(pane, paneTrees(pane.element)) || changed;
      report(changed);
    },
    *elements() {
      for (const pane of panes) yield pane.element;
    },
    trees: () => counts.keys(),
    watch(watcher) {
      watchers.add(watcher);
      for (const tree of counts.keys()) watcher.tree?.(tree, true);
      return () => {
        watchers.delete(watcher);
        for (const tree of counts.keys()) watcher.tree?.(tree, false);
      };
    },
  };
}
