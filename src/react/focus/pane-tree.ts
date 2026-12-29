import { asNodeId, type Store } from '../../index.js';
import {
  canRenderFocusDescendants,
  isRenderedFor,
  isVisibleFocusTarget,
} from './domFocusAdapter.js';

/** Walk rendered children first, then the light children and fallback they leave out. */
export function walkPaneTree(
  root: Element,
  visit: (element: Element) => boolean,
  boundaries?: Set<Node>,
): void {
  const descend = (parent: Element) => {
    const shadow = parent.shadowRoot;
    if (shadow) boundaries?.add(shadow);
    const assigned =
      parent.localName === 'slot' && 'assignedElements' in parent
        ? (parent as HTMLSlotElement).assignedElements({ flatten: true })
        : [];
    for (const child of assigned) boundaries?.add(child);
    read(assigned.length > 0 ? assigned : (shadow?.children ?? parent.children));
    // Reading undrawn copies last lets a drawn copy win.
    if (shadow || assigned.length > 0) {
      for (const child of parent.children) {
        if (!child.assignedSlot && !visit(child)) descend(child);
      }
    }
  };
  const read = (elements: Iterable<Element>) => {
    for (const child of elements) if (!visit(child)) descend(child);
  };
  descend(root);
}

/** The visible wrapper for a pane, or whether its marker draws only other panes. */
export function paneDrawing(
  marker: Element,
  store: Store,
  id: string,
  boundaries?: Set<Node>,
): Element | 'boxless' | 'hidden' {
  const isSlot = marker.hasAttribute('data-placement-box');
  if (!isSlot && isVisibleFocusTarget(marker)) return marker;
  if (!canRenderFocusDescendants(marker)) return 'hidden';
  let visible: Element | undefined;
  let hasWrapper = false;
  let boxless = false;
  walkPaneTree(
    marker,
    (element) => {
      if (visible) return true;
      const node = element.getAttribute('data-node');
      const child = node ?? element.getAttribute('data-placement-box');
      if (child === null) return false;
      if (child === id) {
        if (node === null || (isSlot && !element.hasAttribute('data-node-container-root')))
          return false;
        if (!isRenderedFor(store, element)) return true;
        hasWrapper = true;
        if (isVisibleFocusTarget(element)) {
          visible = element;
          return true;
        }
      } else if (!boxless && store.published.getNode(asNodeId(child))) {
        if (!isRenderedFor(store, element)) return true;
        boxless = isVisibleFocusTarget(element);
      }
      return false;
    },
    boundaries,
  );
  if (visible) return visible;
  if (isSlot && !hasWrapper && isVisibleFocusTarget(marker)) return marker;
  return boxless ? 'boxless' : 'hidden';
}

/** A boxless group participates in navigation when it draws a pane of its own. */
export function drawsPaneDescendant(
  root: Element,
  store: Store,
  id: string,
  boundaries?: Set<Node>,
): boolean {
  if (!canRenderFocusDescendants(root)) return false;
  let draws = false;
  walkPaneTree(
    root,
    (element) => {
      if (draws) return true;
      const marker =
        element.getAttribute('data-node') ?? element.getAttribute('data-placement-box');
      if (marker === null || marker === id || !store.published.getNode(asNodeId(marker)))
        return false;
      if (!isRenderedFor(store, element)) return true;
      draws = isVisibleFocusTarget(element);
      return draws;
    },
    boundaries,
  );
  return draws;
}
