import { expect, it } from 'vitest';
import { clickPresses } from './click-presses.js';

function release(pointerId: number, type = 'pointerup') {
  window.dispatchEvent(Object.assign(new Event(type), { pointerId }));
}

it('drops unmatched releases and associates a legacy click with the newest press', () => {
  const presses = clickPresses<string>();
  const control = document.createElement('button');
  for (let id = 1; id <= 10; id++) {
    presses.start(control, id, 'old pane');
    release(id);
  }
  presses.start(control, 11, 'new pane');
  release(11);

  expect(presses.consume(1)).toBeUndefined();
  expect(presses.consume(10)).toBeUndefined();
  expect(presses.consume(undefined)).toBe('new pane');
});

it('keeps held pointers independent when another pointer is canceled', () => {
  const presses = clickPresses<string>();
  const control = document.createElement('button');
  presses.start(control, 1, 'first');
  presses.start(control, 2, 'second');
  release(2, 'pointercancel');
  release(1);

  expect(presses.consume(2)).toBeUndefined();
  expect(presses.consume(1)).toBe('first');
});
