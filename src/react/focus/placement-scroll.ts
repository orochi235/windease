import { elementFrame, holdingAncestors, screenBox, scrollOffset } from '../../element-frame.js';
import type { ScreenRect } from '../../space.js';
import { composedParent } from '../../view-dom.js';

export type StickyDirection = { x: number; y: number } | 'both';

/** Scroll translations, in client pixels, between a strategy's shell and the DOM slot it places. */
export function placementScroll(slot: Element, shell: Element, layoutScroller?: Element | null) {
  const moved = { x: 0, y: 0 };
  let sticky: StickyDirection | undefined;
  const addDirection = (x: number, y: number) => {
    const length = Math.hypot(x, y);
    if (length <= 1e-8 || sticky === 'both') return;
    x /= length;
    y /= length;
    if (!sticky) sticky = { x, y };
    else if (Math.abs(sticky.x * y - sticky.y * x) > 1e-8) sticky = 'both';
  };
  const inset = (value: string | undefined) => Boolean(value && value !== 'auto');
  const noteSticky = (element: Element, style: CSSStyleDeclaration | undefined) => {
    if (style?.position !== 'sticky') return;
    const localX = inset(style.left) || inset(style.right);
    const localY = inset(style.top) || inset(style.bottom);
    if (!localX && !localY) return;
    const { a, b, c, d } = elementFrame(element).matrix;
    if (localX) addDirection(a, b);
    if (localY) addDirection(c, d);
  };
  if (slot !== shell) noteSticky(slot, slot.ownerDocument.defaultView?.getComputedStyle(slot));
  for (const { element, style, holds } of holdingAncestors(slot)) {
    if (element !== shell) noteSticky(element, style);
    const { x, y } = scrollOffset(element);
    if (holds && element !== layoutScroller && (x !== 0 || y !== 0)) {
      const { a, b, c, d } = elementFrame(element).matrix;
      moved.x += a * x + c * y;
      moved.y += b * x + d * y;
    }
    if (element === shell) break;
  }
  return { ...moved, ...(sticky ? { sticky } : {}) };
}

/**
 * The box a parent drew to place `id`, seen from a shell rendered inside it.
 * Chrome within the pane can repeat the pane's id, so it is the outermost
 * match below the parent's own shell.
 */
export function placementSlotBox(
  shell: Element,
  id: string,
  parentId: string | undefined,
): ScreenRect | undefined {
  const key = CSS.escape(id);
  const marker = `[data-placement-box="${key}"], [data-node="${key}"]`;
  let slot: ScreenRect | undefined;
  for (let el = composedParent(shell); el; el = composedParent(el)) {
    if (
      el.hasAttribute('data-node-container-root') &&
      el.getAttribute('data-node-container') === parentId
    )
      break;
    if (!el.matches(marker)) continue;
    const box = screenBox(el);
    if (box.w > 0 || box.h > 0) slot = box;
  }
  return slot;
}
