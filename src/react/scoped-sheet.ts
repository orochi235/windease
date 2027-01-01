/** Reference-count one ruleset in each document or shadow root that uses it. */
export function scopedSheet(rules: string) {
  const entries = new WeakMap<Document | ShadowRoot, { count: number; remove: () => void }>();
  return (
    element: Element,
    shadowOnly = false,
    inlineFallback?: () => () => void,
  ): { root: Node; release(): void } => {
    const tree = element.getRootNode();
    const root =
      'host' in tree
        ? (tree as ShadowRoot)
        : tree === element.ownerDocument && !shadowOnly
          ? element.ownerDocument
          : undefined;
    if (!root) return { root: tree, release() {} };
    let entry = entries.get(root);
    if (!entry) {
      const doc = element.ownerDocument;
      const Sheet = doc.defaultView?.CSSStyleSheet;
      let remove: () => void;
      if (Sheet?.prototype.replaceSync && root.adoptedStyleSheets) {
        const sheet = new Sheet();
        sheet.replaceSync(rules);
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
        remove = () => {
          root.adoptedStyleSheets = root.adoptedStyleSheets.filter((value) => value !== sheet);
        };
      } else {
        if (inlineFallback) return { root, release: inlineFallback() };
        const style = doc.createElement('style');
        style.textContent = rules;
        ('host' in root ? root : doc.head).append(style);
        remove = () => style.remove();
      }
      entry = { remove, count: 0 };
      entries.set(root, entry);
    }
    entry.count++;
    const bound = entry;
    return {
      root,
      release() {
        if (--bound.count > 0) return;
        bound.remove();
        entries.delete(root);
      },
    };
  };
}
