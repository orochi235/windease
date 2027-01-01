export const SHEET_ATTRIBUTES = ['media', 'href', 'rel', 'disabled', 'type', 'title'];

export function isStylesheet(node: Node | null): boolean {
  const name = (node as Element | null)?.localName;
  return name === 'style' || name === 'link';
}

function carriesStylesheet(node: Node): boolean {
  return (
    isStylesheet(node) || (node.nodeType === 1 && !!(node as Element).querySelector('style, link'))
  );
}

export function changesStylesheet(record: MutationRecord): boolean {
  if (record.type === 'characterData') return isStylesheet(record.target.parentNode);
  if (isStylesheet(record.target)) return true;
  return (
    record.type === 'childList' &&
    (Array.from(record.addedNodes).some(carriesStylesheet) ||
      Array.from(record.removedNodes).some(carriesStylesheet))
  );
}

export interface StylesheetWatch {
  /** Watch exactly these shadow trees, besides the document. */
  follow(trees: Iterable<ShadowRoot>): void;
  stop(): void;
}

/** Preserve queued records when an observer must detach and reattach its retained trees. */
export function followStyleTrees(
  doc: Document,
  watched: Set<Document | ShadowRoot>,
  trees: Iterable<ShadowRoot>,
  changes: MutationObserver | undefined,
  options: MutationObserverInit,
  listen: (tree: Document | ShadowRoot) => void,
  unlisten: (tree: Document | ShadowRoot) => void,
): MutationRecord[] {
  const next = new Set<Document | ShadowRoot>(trees).add(doc);
  const left = [...watched].filter((tree) => !next.has(tree));
  const pending = left.length ? (changes?.takeRecords() ?? []) : [];
  if (left.length) {
    changes?.disconnect();
    for (const tree of left) unlisten(tree);
    for (const tree of watched) changes?.observe(tree, options);
  }
  for (const tree of next) if (!watched.has(tree)) listen(tree);
  return pending;
}

const STYLESHEETS: MutationObserverInit = {
  childList: true,
  subtree: true,
  characterData: true,
  attributeFilter: SHEET_ATTRIBUTES,
};

/**
 * Report `<style>` and `<link>` elements added, removed, edited or loaded anywhere
 * in the document's light tree and in the followed shadow trees. The DOM announces
 * no change to `adoptedStyleSheets` or to rules written through the CSSOM.
 */
export function watchStylesheets(doc: Document, report: () => void): StylesheetWatch {
  const Observer = doc.defaultView?.MutationObserver;
  const hear = (records: MutationRecord[]) => {
    if (records.some(changesStylesheet)) report();
  };
  const changes = Observer && new Observer(hear);
  const onLoad = (event: Event) => {
    if (isStylesheet(event.target as Node | null)) report();
  };
  const watched = new Set<Document | ShadowRoot>();
  let stopped = false;
  const watch = (tree: Document | ShadowRoot) => {
    watched.add(tree);
    tree.addEventListener('load', onLoad, true);
    changes?.observe(tree, STYLESHEETS);
  };
  const unwatch = (tree: Document | ShadowRoot) => {
    tree.removeEventListener('load', onLoad, true);
    watched.delete(tree);
  };
  watch(doc);
  doc.defaultView?.addEventListener('hashchange', report);
  return {
    follow(trees) {
      const pending = followStyleTrees(doc, watched, trees, changes, STYLESHEETS, watch, unwatch);
      if (pending.length)
        queueMicrotask(() => {
          if (!stopped) hear(pending);
        });
    },
    stop() {
      stopped = true;
      doc.defaultView?.removeEventListener('hashchange', report);
      changes?.disconnect();
      for (const tree of watched) unwatch(tree);
    },
  };
}
