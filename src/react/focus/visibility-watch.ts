import { composedContains, composedParent } from '../../view-dom.js';
import { watchStylesheets } from '../stylesheet-watch.js';
import { type AncestryWatch, watchAncestry } from './ancestry-watch.js';
import { CSS_VISIBILITY_EVENTS } from './css-visibility-events.js';
import type { PaneScopes } from './pane-scopes.js';

const CONTENTS = { attributes: true, childList: true, subtree: true };
/** An ancestor's own attributes, and the siblings a selector can hide a pane by. */
const AROUND = { attributes: true, childList: true };

/**
 * What each node has to be watched for. An observer keeps one set of options
 * per node, so a node watched for two reasons needs both in one call.
 */
function watchedNodes(
  root: Element,
  panes: PaneScopes,
  shadows: ReadonlySet<Node>,
): Map<Node, MutationObserverInit> {
  const watched = new Map<Node, MutationObserverInit>([[root, CONTENTS]]);
  for (const tree of shadows) watched.set(tree, CONTENTS);
  const around = (element: Element) => {
    for (let item = composedParent(element); item; item = composedParent(item)) {
      if (!watched.has(item)) watched.set(item, AROUND);
    }
  };
  around(root);
  for (const pane of panes.elements()) {
    if (root.contains(pane)) continue;
    watched.set(pane, CONTENTS);
    around(pane);
  }
  return watched;
}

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
  let observer: MutationObserver | undefined;
  let sheets: ReturnType<typeof watchStylesheets> | undefined;
  let resizes: ResizeObserver | undefined;
  const sized = new Set<Element>();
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
  const onEffect = (event: Event) => {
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
    for (const type of CSS_VISIBILITY_EVENTS) target.removeEventListener(type, onEffect, true);
    listeners.delete(target);
  };
  const stop = () => {
    observer?.disconnect();
    resizes?.disconnect();
    sized.clear();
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
      resizes = view?.ResizeObserver ? new view.ResizeObserver(responsive) : undefined;
      sheets = watchStylesheets(document, responsive);
      view?.addEventListener('resize', responsive);
    }
    observer?.disconnect();
    const shadows = new Set(panes.trees());
    for (let item: Element | null = root; item; item = composedParent(item)) {
      const tree = item.getRootNode();
      if ('host' in tree) shadows.add(tree as ShadowRoot);
    }
    for (const [node, options] of watchedNodes(root, panes, shadows)) {
      observer?.observe(node, options);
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
    sheets?.follow(shadows);
    const targets = new Set<EventTarget>(shadows);
    if (document.defaultView) targets.add(document.defaultView);
    for (const target of listeners) if (!targets.has(target)) unlisten(target);
    for (const target of targets) {
      if (listeners.has(target)) continue;
      for (const type of CSS_VISIBILITY_EVENTS) target.addEventListener(type, onEffect, true);
      listeners.add(target);
    }
  };
  return { follow, stop };
}
