import type { DragEvent as ReactDragEvent } from 'react';

/**
 * Refuse the browser's own drag-and-drop on a pointer-driven handle.
 *
 * WebKit starts a native drag on a plain element partway through a pointer
 * gesture and then stops delivering pointer events entirely — no further
 * `pointermove`, no `pointerup`, no `pointercancel` — so a drag freezes
 * wherever it was and the handle never learns the gesture ended.
 *
 * @internal
 */
export function preventNativeDrag(event: ReactDragEvent<Element>): void {
  event.preventDefault();
}

const EDITOR = 'input, textarea, select';
const EDITING_HOST =
  '[contenteditable=""], [contenteditable="true" i], [contenteditable="false" i], [contenteditable="plaintext-only" i]';

export function isEditable(path: readonly Element[], wrapper: Element): boolean {
  if (wrapper.matches(EDITOR) || path.some((element) => element.matches(EDITOR))) return true;
  const pressed = path[0] ?? wrapper;
  if ('isContentEditable' in pressed) return pressed.isContentEditable === true;
  for (let element: Element | null = pressed; element; element = element.parentElement) {
    if (element.matches(EDITING_HOST)) {
      return element.getAttribute('contenteditable')?.toLowerCase() !== 'false';
    }
  }
  return pressed.ownerDocument.designMode?.toLowerCase() === 'on';
}
