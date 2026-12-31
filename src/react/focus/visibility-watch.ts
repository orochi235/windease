import { composedParent } from '../../view-dom.js';
import { type AncestryWatch, watchAncestry } from './ancestry-watch.js';
import { watchFocusStyles } from './focus-style-watch.js';
import type { PaneScopes } from './pane-scopes.js';

/** Every element whose size a container query between the page and a pane can read. */
function sizedAncestors(root: Element, panes: PaneScopes): Set<Element> {
  const sized = new Set<Element>();
  for (let item: Element | null = root; item; item = composedParent(item)) sized.add(item);
  for (const pane of panes.elements()) {
    for (let item = composedParent(pane); item && !sized.has(item); item = composedParent(item)) {
      sized.add(item);
    }
  }
  return sized;
}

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
      styles = watchFocusStyles(document, (topologyChanged) => {
        if (topologyChanged) {
          followDom();
          follow();
        }
        refresh();
      });
      view?.addEventListener('resize', responsive);
    }
    const shadows = new Set(panes.trees());
    for (let item: Element | null = root; item; item = composedParent(item)) {
      const tree = item.getRootNode();
      if ('host' in tree) shadows.add(tree as ShadowRoot);
    }
    const left = new Set(outside.keys());
    for (const pane of panes.elements()) {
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
      const next = sizedAncestors(root, panes);
      for (const element of sized) if (!next.has(element)) resizes.unobserve(element);
      for (const element of next) if (!sized.has(element)) resizes.observe(element);
      sized.clear();
      for (const element of next) sized.add(element);
    }
    styles?.follow(shadows);
  };
  return { follow, stop };
}
