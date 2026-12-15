// @vitest-environment jsdom

import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { watchRelease } from './gesture-dom.js';

describe('watchRelease', () => {
  it.each(['pointerup', 'pointercancel'] as const)(
    'sees %s before a descendant stops propagation',
    (type) => {
      const target = document.createElement('button');
      document.body.append(target);
      onTestFinished(() => target.remove());
      target.addEventListener(type, (event) => event.stopPropagation());
      const handlers = { up: vi.fn(), cancel: vi.fn() };
      const observed = type === 'pointerup' ? handlers.up : handlers.cancel;

      const stop = watchRelease(7, handlers);
      onTestFinished(stop);
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9 }));
      expect(observed).not.toHaveBeenCalled();

      target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7 }));
      expect(observed).toHaveBeenCalledTimes(1);

      stop();
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7 }));
      expect(observed).toHaveBeenCalledTimes(1);
    },
  );

  it('supports explicitly listening during bubbling', () => {
    const target = document.createElement('button');
    document.body.append(target);
    onTestFinished(() => target.remove());
    target.addEventListener('pointerup', (event) => event.stopPropagation());
    const up = vi.fn();
    const stop = watchRelease(7, { up, cancel: vi.fn() }, { capture: false });
    onTestFinished(stop);

    target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
    expect(up).not.toHaveBeenCalled();
  });
});
