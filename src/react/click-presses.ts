/** A click may follow pointerup, even in a later task. Retire unmatched releases
 * on the next press, while keeping simultaneously held pointers independent. */
export function clickPresses<T>() {
  const presses = new Map<
    number | undefined,
    { element: Element; pointerType: string | undefined; value: T; released: boolean }
  >();
  let view: Window | null = null;

  const stop = () => {
    view?.removeEventListener('pointerdown', onPress, true);
    view?.removeEventListener('pagehide', clear);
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
  function onPress(event: PointerEvent) {
    for (const [id, press] of presses) {
      if (
        !press.element.isConnected ||
        (!press.released &&
          (id === event.pointerId ||
            (event.isPrimary && press.pointerType && event.pointerType === press.pointerType)))
      ) {
        presses.delete(id);
      }
    }
    stopIfReleased();
  }
  function release(event: PointerEvent) {
    for (const [id, press] of presses) if (!press.element.isConnected) presses.delete(id);
    const press = presses.get(event.pointerId);
    if (event.type === 'pointercancel') presses.delete(event.pointerId);
    else if (press) press.released = true;
    stopIfReleased();
  }
  return {
    start(element: Element, pointer: number, value: T, pointerType?: string) {
      for (const [id, press] of presses) if (press.released) presses.delete(id);
      presses.delete(pointer);
      presses.set(pointer, { element, pointerType, value, released: false });
      if (view) return;
      view = element.ownerDocument.defaultView;
      view?.addEventListener('pointerdown', onPress, true);
      view?.addEventListener('pagehide', clear);
      view?.addEventListener('pointerup', release, true);
      view?.addEventListener('pointercancel', release, true);
      view?.addEventListener('blur', clear);
    },
    consume(pointer: number | undefined): T | undefined {
      // Legacy mouse clicks omit the pointer ID.
      if (pointer === undefined) for (const id of presses.keys()) pointer = id;
      const press = presses.get(pointer);
      if (presses.delete(pointer)) stopIfReleased();
      return press?.value;
    },
    clear,
  };
}
