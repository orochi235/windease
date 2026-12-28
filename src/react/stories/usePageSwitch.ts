import { type RefObject, useEffect } from 'react';
import { useDragController } from '../index.js';

export const PAGE_BUTTON = 'button[data-affordance^="page:"]';

export function isOverPageButton(
  story: HTMLElement | null,
  point: { x: number; y: number },
): boolean {
  if (!story) return false;
  for (const button of story.querySelectorAll(PAGE_BUTTON)) {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (point.x >= left && point.x < right && point.y >= top && point.y < bottom) return true;
  }
  return false;
}

/** Move focus to the current page's button, which no page switch takes away. */
export function focusPageButton(story: HTMLElement | null): void {
  (story?.querySelector<HTMLElement>(`${PAGE_BUTTON}[aria-current="page"]`) ?? story)?.focus();
}

/** End a held drag when a page button inside `scope` switches pages: it was
 *  aimed at the page being left. */
export function useDragEndsOnPageSwitch(scope: RefObject<HTMLElement | null>): void {
  const drag = useDragController();
  useEffect(() => {
    const story = scope.current;
    if (!story) return;
    const onPageClick = (event: MouseEvent) => {
      const button = (event.target as Element | null)?.closest?.(PAGE_BUTTON);
      if (button && button.getAttribute('aria-current') !== 'page') drag.cancel();
    };
    story.addEventListener('click', onPageClick, true);
    return () => story.removeEventListener('click', onPageClick, true);
  }, [drag, scope]);
}
