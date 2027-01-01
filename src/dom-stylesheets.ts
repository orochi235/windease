import { trace } from './trace.js';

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

/** Follow the media conditions currently declared in the observed sheets. */
export function watchStylesheetMedia(
  doc: Document,
  trees: ReadonlySet<Document | ShadowRoot>,
  report: () => void,
) {
  const view = doc.defaultView;
  const active = new Map<string, MediaQueryList>();
  const refresh = () => {
    if (!view?.matchMedia) return;
    const queries = new Set<string>();
    const seen = new Set<CSSStyleSheet>();
    const add = (media: MediaList | undefined) => {
      if (media?.mediaText && media.mediaText !== 'all') queries.add(media.mediaText);
    };
    const visitRules = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if ('media' in rule) add(rule.media as MediaList);
        if ('styleSheet' in rule) visitSheet(rule.styleSheet as CSSStyleSheet | null);
        if ('cssRules' in rule) visitRules(rule.cssRules as CSSRuleList);
      }
    };
    const visitSheet = (sheet: CSSStyleSheet | null) => {
      if (!sheet || seen.has(sheet)) return;
      seen.add(sheet);
      add(sheet.media);
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch (error) {
        trace('workspace', 'Cannot read media queries in stylesheet', { href: sheet.href, error });
        return;
      }
      if (rules) visitRules(rules);
    };
    for (const tree of trees) {
      if (tree === doc) {
        for (const sheet of doc.styleSheets) visitSheet(sheet);
      } else {
        for (const node of tree.querySelectorAll<HTMLStyleElement | HTMLLinkElement>(
          'style, link',
        )) {
          const media = node.media.trim();
          if (media && node.sheet) queries.add(media);
          visitSheet(node.sheet);
        }
      }
      for (const sheet of tree.adoptedStyleSheets ?? []) visitSheet(sheet);
    }
    for (const [query, media] of active) {
      if (queries.has(query)) continue;
      media.removeEventListener('change', report);
      active.delete(query);
    }
    for (const query of queries) {
      if (active.has(query)) continue;
      const media = view.matchMedia(query);
      media.addEventListener('change', report);
      active.set(query, media);
    }
  };
  return {
    refresh,
    stop() {
      for (const media of active.values()) media.removeEventListener('change', report);
      active.clear();
    },
  };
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
    if (!records.some(changesStylesheet)) return;
    media.refresh();
    report();
  };
  const changes = Observer && new Observer(hear);
  const onLoad = (event: Event) => {
    if (!isStylesheet(event.target as Node | null)) return;
    media.refresh();
    report();
  };
  const watched = new Set<Document | ShadowRoot>();
  const media = watchStylesheetMedia(doc, watched, report);
  let treesChanged = false;
  let stopped = false;
  const watch = (tree: Document | ShadowRoot) => {
    treesChanged = true;
    watched.add(tree);
    tree.addEventListener('load', onLoad, true);
    changes?.observe(tree, STYLESHEETS);
  };
  const unwatch = (tree: Document | ShadowRoot) => {
    tree.removeEventListener('load', onLoad, true);
    treesChanged = true;
    watched.delete(tree);
  };
  watch(doc);
  media.refresh();
  doc.defaultView?.addEventListener('hashchange', report);
  return {
    follow(trees) {
      treesChanged = false;
      const pending = followStyleTrees(doc, watched, trees, changes, STYLESHEETS, watch, unwatch);
      if (treesChanged) media.refresh();
      if (pending.length)
        queueMicrotask(() => {
          if (!stopped) hear(pending);
        });
    },
    stop() {
      stopped = true;
      media.stop();
      doc.defaultView?.removeEventListener('hashchange', report);
      changes?.disconnect();
      for (const tree of watched) unwatch(tree);
    },
  };
}
