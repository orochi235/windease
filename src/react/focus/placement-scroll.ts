import { elementFrame, holdingAncestors, screenBox, scrollOffset } from '../../element-frame.js';
import type { PlacedRect } from '../../layout-types.js';
import type { ScreenRect } from '../../space.js';
import {
  composedParent,
  inverseFrame,
  type LinearTransform,
  placementTransform,
} from '../../view-dom.js';

export type StickyDirection = { axis: 'x' | 'y'; matrix: LinearTransform } | 'both';

export function stickyCorrection(direction: StickyDirection, dx: number, dy: number) {
  if (direction === 'both') return { x: dx, y: dy };
  const { axis, matrix } = direction;
  const inverse = inverseFrame({ ...matrix, x: 0, y: 0 });
  if (!inverse) return { x: 0, y: 0 };
  const { a, b, c, d } = matrix;
  if (axis === 'x') {
    const local = inverse.a * dx + inverse.c * dy;
    return { x: a * local, y: b * local };
  }
  const local = inverse.b * dx + inverse.d * dy;
  return { x: c * local, y: d * local };
}

const TRANSFORMS = ['transform', 'translate', 'rotate', 'scale', 'perspective', 'offset-path'];

/** Scroll, positioning frame and sticky axes between a strategy shell and its slot. */
export function placementScroll(
  slot: Element,
  shell: Element,
  layoutScroller?: Element | null,
  placement?: PlacedRect,
) {
  const moved = { x: 0, y: 0 };
  let sticky: StickyDirection | undefined;
  let basis: ReturnType<typeof elementFrame> | undefined;
  let layoutScrollMeasured = false;
  let layoutScrollEscaped = false;
  let outsideShell = false;
  const view = slot.ownerDocument.defaultView;
  const ownStyle = view?.getComputedStyle(slot);
  const positioned = ownStyle?.position === 'absolute' || ownStyle?.position === 'fixed';
  const addDirection = (matrix: LinearTransform, axis: 'x' | 'y') => {
    if (sticky === 'both') return;
    if (!sticky) {
      sticky = { axis, matrix };
      return;
    }
    const { a, b, c, d } = matrix;
    const was = sticky.matrix;
    const x = axis === 'x' ? a : c;
    const y = axis === 'x' ? b : d;
    const wx = sticky.axis === 'x' ? was.a : was.c;
    const wy = sticky.axis === 'x' ? was.b : was.d;
    if (Math.abs(wx * y - wy * x) > 1e-8) sticky = 'both';
  };
  const inset = (value: string | undefined) => Boolean(value && value !== 'auto');
  const noteSticky = (element: Element, style: CSSStyleDeclaration | undefined) => {
    if (style?.position !== 'sticky') return;
    const localX = inset(style.left) || inset(style.right);
    const localY = inset(style.top) || inset(style.bottom);
    if (!localX && !localY) return;
    let parent = composedParent(element);
    while (parent && view?.getComputedStyle(parent).display === 'contents')
      parent = composedParent(parent);
    if (!parent) return;
    const { matrix } = elementFrame(parent);
    if (localX) addDirection(matrix, 'x');
    if (localY) addDirection(matrix, 'y');
  };
  if (slot !== shell) noteSticky(slot, ownStyle);
  for (const { element, style, holds } of holdingAncestors(slot, ownStyle)) {
    if (holds && element !== shell) {
      noteSticky(element, style);
      if (
        !basis &&
        (positioned ||
          TRANSFORMS.some((name) => {
            const value = style.getPropertyValue(name);
            return value && value !== 'none';
          }))
      )
        basis = elementFrame(element);
    }
    if (element === layoutScroller) {
      if (!holds) layoutScrollEscaped = true;
      else if (basis) layoutScrollMeasured = true;
    }
    if (outsideShell && holds) break;
    if (holds && !basis && element !== layoutScroller) {
      const { x, y } = scrollOffset(element);
      if (x !== 0 || y !== 0) {
        const { a, b, c, d } = elementFrame(element).matrix;
        moved.x += a * x + c * y;
        moved.y += b * x + d * y;
      }
    }
    if (element === shell) {
      if (!positioned || basis || holds) break;
      outsideShell = true;
    }
  }
  const transform = placement && placementTransform(slot, ownStyle, placement);
  return {
    ...moved,
    ...(basis ? { basis: { frame: basis, layoutScrollMeasured } } : {}),
    ...(layoutScrollEscaped ? { layoutScrollEscaped } : {}),
    ...(outsideShell
      ? {
          outside: basis
            ? ('element' as const)
            : ownStyle?.position === 'fixed'
              ? ('viewport' as const)
              : ('page' as const),
        }
      : {}),
    ...(sticky ? { sticky } : {}),
    ...(transform ? { transform } : {}),
  };
}

/**
 * The box a parent drew to place `id`, seen from a shell rendered inside it.
 * Chrome within the pane can repeat the pane's id, so it is the outermost
 * match below the parent's own shell.
 */
export function placementSlot(
  shell: Element,
  id: string,
  parentId: string | undefined,
): { element: Element; box: ScreenRect } | undefined {
  const key = CSS.escape(id);
  const marker = `[data-placement-box="${key}"], [data-node="${key}"]`;
  let slot: { element: Element; box: ScreenRect } | undefined;
  for (let el = composedParent(shell); el; el = composedParent(el)) {
    if (
      el.hasAttribute('data-node-container-root') &&
      el.getAttribute('data-node-container') === parentId
    )
      return slot;
    if (!el.matches(marker)) continue;
    const box = screenBox(el);
    if (box.w > 0 || box.h > 0) slot = { element: el, box };
  }
  return undefined;
}

/** Whether moving the frame would also move this pane. */
export function followsPlacement(pane: Element, frame: Element): boolean {
  if (pane === frame) return true;
  for (const { element, holds } of holdingAncestors(pane)) {
    if (element === frame) return holds;
  }
  return false;
}
