import { trace } from './trace.js';

/**
 * Cancel a gesture when Escape is pressed anywhere in the window, until the
 * returned function is called. Bound only while a pointer gesture is in
 * flight: the pressed element may not hold focus, so its own key handler
 * would never see the key.
 *
 * @group Drag and drop
 */
export function cancelOnEscape(
  cancel: (event: KeyboardEvent) => void,
  targetWindow: Window | null | undefined = typeof window === 'undefined' ? undefined : window,
): () => void {
  if (!targetWindow) return () => {};
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') cancel(e);
  };
  targetWindow.addEventListener('keydown', onKey, true);
  return () => targetWindow.removeEventListener('keydown', onKey, true);
}

/** What {@link watchRelease} calls on the watched pointer's release or cancel.
 *  @group Drag and drop */
export interface ReleaseHandlers {
  up(e: PointerEvent): void;
  cancel(e: PointerEvent): void;
}

/**
 * Read one pointer's release and cancel off the window until the returned
 * function is called, so a lost pointer capture cannot strand a gesture.
 * Uses capture by default so a descendant stopping propagation cannot hide
 * the release. Pass `capture: false` to listen during bubbling.
 * Either side not naming a pointer counts as a match; any other pointer's
 * events are ignored.
 *
 * @group Drag and drop
 */
export function watchRelease(
  pointerId: number | undefined,
  on: ReleaseHandlers,
  options?: { capture?: boolean; targetWindow?: Window | null },
): () => void {
  const targetWindow =
    options?.targetWindow === undefined
      ? typeof window === 'undefined'
        ? undefined
        : window
      : options.targetWindow;
  if (!targetWindow) return () => {};
  const capture = options?.capture ?? true;
  const ours = (e: PointerEvent) => {
    const id = e.pointerId;
    if (pointerId === undefined || id === undefined || id === pointerId) return true;
    trace('dnd', `window ${e.type} from pointer ${id} ignored (watching pointer ${pointerId})`);
    return false;
  };
  const onUp = (e: PointerEvent) => {
    if (ours(e)) on.up(e);
  };
  const onCancel = (e: PointerEvent) => {
    if (ours(e)) on.cancel(e);
  };
  targetWindow.addEventListener('pointerup', onUp, capture);
  targetWindow.addEventListener('pointercancel', onCancel, capture);
  return () => {
    targetWindow.removeEventListener('pointerup', onUp, capture);
    targetWindow.removeEventListener('pointercancel', onCancel, capture);
  };
}
