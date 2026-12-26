import { composedContains, composedParent } from '../../view-dom.js';
import { watchStylesheets } from '../stylesheet-watch.js';
import { type AncestryWatch, watchAncestry } from './ancestry-watch.js';
import { CSS_VISIBILITY_EVENTS } from './css-visibility-events.js';
import type { PaneScopes } from './pane-scopes.js';

export function watchVisibility(
  root: HTMLElement,
  panes: PaneScopes,
  followDom: () => void,
  refresh: () => void,
  responsive: () => void,
) {
  let document: Document | undefined;
  let observer: MutationObserver | undefined;
  let sheets: ReturnType<typeof watchStylesheets> | undefined;
  const listeners = new Set<EventTarget>();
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
  const onEffectEnd = (event: Event) => {
    const target = event.composedPath()[0] as Element | undefined;
    if (!target?.matches) return;
    for (const element of [root, ...panes.elements()]) {
      if (composedContains(element, target) || composedContains(target, element)) {
        refresh();
        return;
      }
    }
  };
  const unlisten = (target: EventTarget) => {
    for (const type of CSS_VISIBILITY_EVENTS) target.removeEventListener(type, onEffectEnd, true);
    listeners.delete(target);
  };
  const stop = () => {
    observer?.disconnect();
    sheets?.stop();
    document?.defaultView?.removeEventListener('resize', responsive);
    for (const target of listeners) unlisten(target);
    for (const watch of outside.values()) watch.stop();
    outside.clear();
  };
  const follow = () => {
    if (document !== root.ownerDocument) {
      stop();
      document = root.ownerDocument;
      const view = document.defaultView;
      observer =
        (view &&
          new view.MutationObserver((records) => {
            if (
              records.some(
                ({ type, attributeName }) =>
                  type === 'childList' || attributeName === 'slot' || attributeName === 'name',
              )
            )
              followDom();
            refresh();
          })) ||
        undefined;
      sheets = watchStylesheets(document, responsive);
      view?.addEventListener('resize', responsive);
    }
    observer?.disconnect();
    const shadows = new Set(panes.trees());
    for (let item: Element | null = root; item; item = composedParent(item)) {
      observer?.observe(item, { attributes: true });
      const tree = item.getRootNode();
      if ('host' in tree) shadows.add(tree as ShadowRoot);
    }
    const options = { attributes: true, childList: true, subtree: true };
    observer?.observe(root, options);
    for (const tree of shadows) observer?.observe(tree, options);
    const left = new Set(outside.keys());
    for (const pane of panes.elements()) {
      if (root.contains(pane)) continue;
      left.delete(pane);
      const watch = outside.get(pane);
      if (watch) watch.sync();
      else outside.set(pane, watchAncestry(pane, onPaneMove));
      observer?.observe(pane, options);
      for (let parent = pane.parentElement; parent; parent = parent.parentElement) {
        observer?.observe(parent, { attributes: true });
        if (parent.shadowRoot) break;
      }
    }
    for (const pane of left) {
      outside.get(pane)?.stop();
      outside.delete(pane);
    }
    sheets?.follow(shadows);
    const targets = new Set<EventTarget>(shadows);
    if (document.defaultView) targets.add(document.defaultView);
    for (const target of listeners) if (!targets.has(target)) unlisten(target);
    for (const target of targets) {
      if (listeners.has(target)) continue;
      for (const type of CSS_VISIBILITY_EVENTS) target.addEventListener(type, onEffectEnd, true);
      listeners.add(target);
    }
  };
  return { follow, stop };
}
