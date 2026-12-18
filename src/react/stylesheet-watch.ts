const SHEET_ATTRIBUTES = ['media', 'href', 'rel', 'disabled', 'type'];

function isStylesheet(node: Node | null): boolean {
  const name = (node as Element | null)?.localName;
  return name === 'style' || name === 'link';
}

function carriesStylesheet(node: Node): boolean {
  return (
    isStylesheet(node) || (node.nodeType === 1 && !!(node as Element).querySelector('style, link'))
  );
}

function changesStylesheet(record: MutationRecord): boolean {
  if (record.type === 'characterData') return isStylesheet(record.target.parentNode);
  if (isStylesheet(record.target)) return true;
  return (
    record.type === 'childList' &&
    (Array.from(record.addedNodes).some(carriesStylesheet) ||
      Array.from(record.removedNodes).some(carriesStylesheet))
  );
}

export interface StylesheetWatch {
  /** Watch exactly these subtrees, besides the document head. */
  follow(trees: Iterable<Node>): void;
  stop(): void;
}

/**
 * Report `<style>` and `<link>` elements added, removed, edited or loaded in the
 * document head and the followed subtrees. The DOM announces no change to
 * `adoptedStyleSheets` or to rules written through the CSSOM.
 */
export function watchStylesheets(doc: Document, report: () => void): StylesheetWatch {
  const Observer = doc.defaultView?.MutationObserver;
  const changes =
    Observer &&
    new Observer((records) => {
      if (records.some(changesStylesheet)) report();
    });
  const onLoad = (event: Event) => {
    if (isStylesheet(event.target as Node | null)) report();
  };
  let watched = new Set<Node>();
  const follow = (trees: Iterable<Node>) => {
    const next = new Set<Node>(trees);
    if (doc.head) next.add(doc.head);
    for (const tree of watched) if (!next.has(tree)) tree.removeEventListener('load', onLoad, true);
    for (const tree of next) if (!watched.has(tree)) tree.addEventListener('load', onLoad, true);
    watched = next;
    changes?.disconnect();
    for (const tree of next) {
      changes?.observe(tree, {
        childList: true,
        subtree: true,
        characterData: true,
        attributeFilter: SHEET_ATTRIBUTES,
      });
    }
  };
  follow([]);
  return {
    follow,
    stop() {
      changes?.disconnect();
      for (const tree of watched) tree.removeEventListener('load', onLoad, true);
      watched.clear();
    },
  };
}
