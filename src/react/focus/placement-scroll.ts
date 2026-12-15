import type { NodeId } from '../../index.js';
import { elementTransform } from '../../view-dom.js';

/** Scroll translations between a strategy's shell and the DOM slot it places. */
export function placementScroll(slot: Element, parentId: NodeId | undefined) {
  const scroll = { x: 0, y: 0 };
  if (parentId === undefined) return scroll;
  const key = CSS.escape(parentId);
  const shell = slot.parentElement?.closest(`[data-node="${key}"], [data-node-container="${key}"]`);
  if (!shell) return scroll;
  const position = slot.ownerDocument.defaultView?.getComputedStyle(slot).position;
  const containingBlock =
    'offsetParent' in slot && (position === 'absolute' || position === 'fixed')
      ? (slot as HTMLElement).offsetParent
      : null;
  for (
    let ancestor = slot.parentElement;
    ancestor && ancestor !== shell;
    ancestor = ancestor.parentElement
  ) {
    // An out-of-flow slot skips scrollers below its containing block.
    if (containingBlock && !ancestor.contains(containingBlock)) continue;
    const { scrollLeft, scrollTop } = ancestor;
    if (scrollLeft === 0 && scrollTop === 0) continue;
    const { a, b, c, d } = elementTransform(ancestor);
    scroll.x += a * scrollLeft + c * scrollTop;
    scroll.y += b * scrollLeft + d * scrollTop;
  }
  return scroll;
}
