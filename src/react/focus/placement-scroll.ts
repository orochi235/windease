import { elementFrame, holdingAncestors, screenBox, scrollOffset } from '../../element-frame.js';
import type { ScreenRect } from '../../space.js';
import { composedParent, inverseFrame, type LinearTransform } from '../../view-dom.js';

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
export function placementScroll(slot: Element, shell: Element, layoutScroller?: Element | null) {
  const moved = { x: 0, y: 0 };
  let sticky: StickyDirection | undefined;
  let candidate: Element | undefined;
  let basis:
    | { frame: ReturnType<typeof elementFrame>; x: number; y: number; layoutScroll: boolean }
    | undefined;
  let beforeX = 0;
  let beforeY = 0;
  const view = slot.ownerDocument.defaultView;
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
  const offsetParent = (slot as HTMLElement).offsetParent;
  if (slot !== shell) noteSticky(slot, view?.getComputedStyle(slot));
  for (const { element, style, holds } of holdingAncestors(slot)) {
    if (element !== shell) {
      noteSticky(element, style);
      if (holds && !basis) {
        const transformed = TRANSFORMS.some((name) => {
          const value = style.getPropertyValue(name);
          return value && value !== 'none';
        });
        if (!candidate && (element === offsetParent || transformed)) {
          candidate = element;
          beforeX = moved.x;
          beforeY = moved.y;
        }
        // The containing block's live frame provides the transform and its
        // anchor. The slot's live position can still be settling.
        if (transformed && candidate) {
          basis = {
            frame: elementFrame(candidate),
            x: beforeX,
            y: beforeY,
            layoutScroll: candidate === layoutScroller,
          };
        }
      }
    }
    const { x, y } = scrollOffset(element);
    if (holds && !basis && element !== layoutScroller && (x !== 0 || y !== 0)) {
      const { a, b, c, d } = elementFrame(element).matrix;
      moved.x += a * x + c * y;
      moved.y += b * x + d * y;
    }
    if (element === shell) break;
  }
  return {
    x: basis?.x ?? moved.x,
    y: basis?.y ?? moved.y,
    ...(basis ? { basis } : {}),
    ...(sticky ? { sticky } : {}),
  };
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
