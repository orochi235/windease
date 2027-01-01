import { type AncestryWatch, watchAncestry } from './ancestry-watch.js';
import { watchFocusStyles } from './focus-style-watch.js';
import type { PaneScopes } from './pane-scopes.js';
import { walkPaneTree } from './pane-tree.js';
import { addResizePath } from './resize-path.js';

export function watchVisibility(
  root: HTMLElement,
  panes: PaneScopes,
  followDom: () => void,
  refresh: () => void,
  responsive: () => void,
) {
  let document: Document | undefined;
  let styles: ReturnType<typeof watchFocusStyles> | undefined;
  let resizes: ResizeObserver | undefined;
  const sized = new Set<Element>();
  /** Panes mounted outside the root, whose own ancestors the host can change. */
  const outside = new Map<Element, AncestryWatch>();
  let pendingStyle = false;
  let topology = false;
  const onStyle = (changed: boolean) => {
    topology ||= changed;
    if (pendingStyle) return;
    pendingStyle = true;
    queueMicrotask(() => {
      if (!pendingStyle) return;
      pendingStyle = false;
      if (topology) {
        topology = false;
        followDom();
        follow();
      }
      refresh();
    });
  };
  let moving = false;
  const onPaneMove = () => {
    // One mount can carry many panes.
    if (moving) return;
    moving = true;
    queueMicrotask(() => {
      moving = false;
      if (outside.size === 0) return;
      follow();
      followDom();
      refresh();
    });
  };
  const stop = () => {
    pendingStyle = false;
    topology = false;
    resizes?.disconnect();
    sized.clear();
    styles?.stop();
    document?.defaultView?.removeEventListener('resize', responsive);
    for (const watch of outside.values()) watch.stop();
    outside.clear();
  };
  const follow = () => {
    if (document !== root.ownerDocument) {
      stop();
      document = root.ownerDocument;
      const view = document.defaultView;
      resizes = view?.ResizeObserver ? new view.ResizeObserver(responsive) : undefined;
      styles = watchFocusStyles(document, onStyle);
      view?.addEventListener('resize', responsive);
    }
    const shadows = new Set(panes.trees());
    const next = new Set<Element>();
    addResizePath(next, root, undefined, shadows);
    const boundaries = new Set<Node>();
    walkPaneTree(
      root,
      (element) => {
        if (element.hasAttribute('data-node') || element.hasAttribute('data-placement-box'))
          addResizePath(next, element, undefined, shadows);
        return false;
      },
      boundaries,
    );
    for (const node of boundaries) {
      if (node.nodeType === 11) shadows.add(node as ShadowRoot);
    }
    const left = new Set(outside.keys());
    for (const pane of panes.elements()) {
      addResizePath(next, pane, undefined, shadows);
      if (root.contains(pane)) continue;
      left.delete(pane);
      const watch = outside.get(pane);
      if (watch) watch.sync();
      else outside.set(pane, watchAncestry(pane, onPaneMove));
    }
    for (const pane of left) {
      outside.get(pane)?.stop();
      outside.delete(pane);
    }
    if (resizes) {
      // Observing an element again reports its size again, so only changes are touched.
      for (const element of sized) if (!next.has(element)) resizes.unobserve(element);
      for (const element of next) if (!sized.has(element)) resizes.observe(element);
      sized.clear();
      for (const element of next) sized.add(element);
    }
    styles?.follow(shadows);
  };
  return { follow, stop };
}
