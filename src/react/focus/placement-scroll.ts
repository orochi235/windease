import { composedContains, composedParent, elementTransform } from '../../view-dom.js';

/** Scroll translations between a strategy's shell and the DOM slot it places. */
export function placementScroll(slot: Element, shell: Element, layoutScroller?: Element | null) {
  const scroll = { x: 0, y: 0 };
  let containingBlock: Element | null | undefined;
  for (let ancestor = composedParent(slot); ancestor; ancestor = composedParent(ancestor)) {
    const { scrollLeft, scrollTop } = ancestor;
    if (ancestor !== layoutScroller && (scrollLeft !== 0 || scrollTop !== 0)) {
      if (containingBlock === undefined) {
        const position = slot.ownerDocument.defaultView?.getComputedStyle(slot).position;
        containingBlock =
          'offsetParent' in slot && (position === 'absolute' || position === 'fixed')
            ? (slot as HTMLElement).offsetParent
            : null;
        if (position === 'fixed' && containingBlock === null) return scroll;
      }
      // An out-of-flow slot skips scrollers below its containing block.
      if (!containingBlock || composedContains(ancestor, containingBlock)) {
        const { a, b, c, d } = elementTransform(ancestor);
        scroll.x += a * scrollLeft + c * scrollTop;
        scroll.y += b * scrollLeft + d * scrollTop;
      }
    }
    if (ancestor === shell) break;
  }
  return scroll;
}
