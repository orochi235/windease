/** A click may follow pointerup, even in a later task. Retire unmatched releases
 * on the next press, while keeping simultaneously held pointers independent. */
export function clickPresses<T>() {
  const presses = new Map<number, { value: T; released: boolean }>();
  let view: Window | null = null;

  const stop = () => {
    view?.removeEventListener('pointerup', release, true);
    view?.removeEventListener('pointercancel', release, true);
    view?.removeEventListener('blur', clear);
    view = null;
  };
  const stopIfReleased = () => {
    for (const press of presses.values()) if (!press.released) return;
    stop();
  };
  const clear = () => {
    presses.clear();
    stop();
  };
  function release(event: PointerEvent) {
    const press = presses.get(event.pointerId);
    if (event.type === 'pointercancel') presses.delete(event.pointerId);
    else if (press) press.released = true;
    stopIfReleased();
  }
  return {
    start(element: Element, pointer: number, value: T) {
      for (const [id, press] of presses) if (press.released) presses.delete(id);
      presses.delete(pointer);
      presses.set(pointer, { value, released: false });
      if (view) return;
      view = element.ownerDocument.defaultView;
      view?.addEventListener('pointerup', release, true);
      view?.addEventListener('pointercancel', release, true);
      view?.addEventListener('blur', clear);
    },
    consume(pointer: number | undefined): T | undefined {
      // Legacy mouse clicks omit the pointer ID.
      if (pointer === undefined) for (const id of presses.keys()) pointer = id;
      if (pointer === undefined) return;
      const press = presses.get(pointer);
      if (presses.delete(pointer)) stopIfReleased();
      return press?.value;
    },
    clear,
  };
}
