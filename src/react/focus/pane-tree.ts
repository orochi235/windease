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
