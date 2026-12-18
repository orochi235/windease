import { elementFrame, holdingAncestors, scrollOffset } from '../../element-frame.js';

/** Scroll translations, in client pixels, between a strategy's shell and the DOM slot it places. */
export function placementScroll(slot: Element, shell: Element, layoutScroller?: Element | null) {
  const moved = { x: 0, y: 0, stickyX: false, stickyY: false };
  const inset = (value: string | undefined) => Boolean(value && value !== 'auto');
  const noteSticky = (style: CSSStyleDeclaration | undefined) => {
    if (style?.position !== 'sticky') return;
    moved.stickyX ||= inset(style.left) || inset(style.right);
    moved.stickyY ||= inset(style.top) || inset(style.bottom);
  };
  if (slot !== shell) noteSticky(slot.ownerDocument.defaultView?.getComputedStyle(slot));
  for (const { element, style, holds } of holdingAncestors(slot)) {
    if (element !== shell) noteSticky(style);
    const { x, y } = scrollOffset(element);
    if (holds && element !== layoutScroller && (x !== 0 || y !== 0)) {
      const { a, b, c, d } = elementFrame(element).matrix;
      moved.x += a * x + c * y;
      moved.y += b * x + d * y;
    }
    if (element === shell) break;
  }
  const { x, y, stickyX, stickyY } = moved;
  return { x, y, ...(stickyX ? { stickyX } : {}), ...(stickyY ? { stickyY } : {}) };
}
