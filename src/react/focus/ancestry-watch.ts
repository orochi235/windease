import { composedParent, isElement, renderedChildren } from '../../view-dom.js';

export interface AncestryWatch {
  /** Re-read the composed ancestry, reporting whether it changed. */
  sync(): boolean;
  removals(): number;
  stop(): void;
}

/**
 * Call `moved` when DOM reparenting gives `element` different composed
 * ancestors. Slot reassignment moves no element: callers that see it call `sync`.
 */
export function watchAncestry(element: Element, moved: () => void): AncestryWatch {
  const win = element.ownerDocument.defaultView;
  let path: Element[] = [];
  let members = new Set<Node>();
  let detached = false;
  const settle = () => {
    if (sync()) moved();
  };
  let removals = 0;
  const changed = (records: MutationRecord[]) => {
    const left = records.some((record) =>
      Array.from(record.removedNodes).some((node) => members.has(node)),
    );
    if (left) {
      removals++;
      // A remove/insert can leave exactly the same ancestor path.
      sync();
      moved();
    } else if (detached && element.isConnected) settle();
    else if (detached && records.some(({ target }) => element.contains(target))) watchArrival();
  };
  const changes = win?.MutationObserver && new win.MutationObserver(changed);
  let arrival: ResizeObserver | undefined;
  const shadowChanges = win?.MutationObserver && new win.MutationObserver(() => watchArrival());
  const watchArrival = () => {
    arrival?.disconnect();
    shadowChanges?.disconnect();
    arrival =
      win?.ResizeObserver &&
      new win.ResizeObserver(() => {
        if (element.isConnected) settle();
      });
    const observeBoxes = (item: Element) => {
      const display = win?.getComputedStyle(item).display;
      if (item === element || display !== 'contents') arrival?.observe(item);
      // Some browsers give detached elements no computed display.
      if (item !== element && display && display !== 'contents') return;
      if (item.shadowRoot) {
        shadowChanges?.observe(item.shadowRoot, { childList: true, subtree: true });
      }
      for (const child of renderedChildren(item)) if (isElement(child)) observeBoxes(child);
    };
    observeBoxes(element);
  };
  const sync = () => {
    let depth = 0;
    let same = detached === !element.isConnected;
    for (let item: Element | null = element; item && same; item = composedParent(item))
      same = path[depth++] === item;
    if (same && depth === path.length) return false;
    const next: Element[] = [];
    for (let item: Element | null = element; item; item = composedParent(item)) next.push(item);
    path = next;
    members = new Set(path);
    detached = !element.isConnected;
    changes?.disconnect();
    arrival?.disconnect();
    shadowChanges?.disconnect();
    arrival = undefined;
    for (const node of path) {
      if (node.parentNode) changes?.observe(node.parentNode, { childList: true });
    }
    if (detached) {
      // Nothing above a detached tree reports its return. The document sees it
      // land in the light DOM; its first size sees it land in a shadow tree.
      changes?.observe(element.ownerDocument, { childList: true, subtree: true });
      changes?.observe(element, { childList: true, subtree: true });
      watchArrival();
    }
    return true;
  };
  sync();
  return {
    sync,
    removals() {
      const pending = changes?.takeRecords();
      if (pending?.length) changed(pending);
      return removals;
    },
    stop() {
      changes?.disconnect();
      arrival?.disconnect();
      shadowChanges?.disconnect();
    },
  };
}
