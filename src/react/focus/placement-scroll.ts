import { elementTransform } from '../../view-dom.js';

/** Scroll translations between a strategy's shell and the DOM slot it places. */
export function placementScroll(slot: Element, shell: Element, layoutScroller?: Element | null) {
  const scroll = { x: 0, y: 0 };
  let containingBlock: Element | null | undefined;
  for (
    let ancestor = slot.parentElement;
    ancestor && ancestor !== shell;
    ancestor = ancestor.parentElement
  ) {
    const { scrollLeft, scrollTop } = ancestor;
    if (ancestor === layoutScroller || (scrollLeft === 0 && scrollTop === 0)) continue;
    if (containingBlock === undefined) {
      const position = slot.ownerDocument.defaultView?.getComputedStyle(slot).position;
      containingBlock =
        'offsetParent' in slot && (position === 'absolute' || position === 'fixed')
          ? (slot as HTMLElement).offsetParent
          : null;
    }
    // An out-of-flow slot skips scrollers below its containing block.
    if (containingBlock && !ancestor.contains(containingBlock)) continue;
    const { a, b, c, d } = elementTransform(ancestor);
    scroll.x += a * scrollLeft + c * scrollTop;
    scroll.y += b * scrollLeft + d * scrollTop;
  }
  return scroll;
}
