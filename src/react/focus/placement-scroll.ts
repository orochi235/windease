import {
  composedContains,
  composedParent,
  elementTransform,
  establishesPositionedBlock,
} from '../../view-dom.js';

/** Scroll translations between a strategy's shell and the DOM slot it places. */
export function placementScroll(slot: Element, shell: Element, layoutScroller?: Element | null) {
  const scroll = { x: 0, y: 0, stickyX: false, stickyY: false };
  const view = slot.ownerDocument.defaultView;
  const inset = (value: string | undefined) => Boolean(value && value !== 'auto');
  const position = view?.getComputedStyle(slot).position;
  const containingBlock =
    'offsetParent' in slot && position === 'absolute' ? (slot as HTMLElement).offsetParent : null;
  let seekingFixedBlock = position === 'fixed';
  for (let ancestor = composedParent(slot); ancestor; ancestor = composedParent(ancestor)) {
    const style = view?.getComputedStyle(ancestor);
    if (ancestor !== shell && style?.position === 'sticky') {
      scroll.stickyX ||= inset(style.left) || inset(style.right);
      scroll.stickyY ||= inset(style.top) || inset(style.bottom);
    }
    if (
      seekingFixedBlock &&
      style?.display !== 'contents' &&
      style &&
      establishesPositionedBlock(ancestor, style)
    ) {
      seekingFixedBlock = false;
    }
    const { scrollLeft, scrollTop } = ancestor;
    // Absolute and fixed boxes skip scrolling below their containing blocks.
    if (
      !seekingFixedBlock &&
      ancestor !== layoutScroller &&
      (scrollLeft !== 0 || scrollTop !== 0) &&
      (!containingBlock || composedContains(ancestor, containingBlock))
    ) {
      const { a, b, c, d } = elementTransform(ancestor);
      scroll.x += a * scrollLeft + c * scrollTop;
      scroll.y += b * scrollLeft + d * scrollTop;
    }
    if (style?.position === 'fixed') seekingFixedBlock = true;
    if (ancestor === shell) break;
  }
  const { x, y, stickyX, stickyY } = scroll;
  return { x, y, ...(stickyX ? { stickyX } : {}), ...(stickyY ? { stickyY } : {}) };
}
