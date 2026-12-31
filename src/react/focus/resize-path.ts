import { composedParent } from '../../view-dom.js';

/** Boxes whose size can move a marker or change a container query it uses. */
export function addResizePath(
  boxes: Set<Element>,
  marker: Element,
  stop?: Element,
  trees?: Set<ShadowRoot>,
): void {
  for (
    let node: Element | null = marker;
    node && node !== stop && !boxes.has(node);
    node = composedParent(node)
  ) {
    boxes.add(node);
    if (trees) {
      const root = node.getRootNode();
      if ('host' in root) trees.add(root as ShadowRoot);
    }
  }
}
