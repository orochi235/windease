// @vitest-environment jsdom

import { expect, it, onTestFinished, vi } from 'vitest';
import { elementFrame } from './element-frame.js';
import { onScreen } from './space.js';

it('counts page scrolling once when converting through the document scroller', () => {
  const el = document.documentElement;
  const prior = Object.getOwnPropertyDescriptor(document, 'scrollingElement');
  Object.defineProperty(document, 'scrollingElement', { configurable: true, value: el });
  const measure = vi
    .spyOn(el, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, -200, 400, 800));
  el.scrollTop = 200;
  onTestFinished(() => {
    measure.mockRestore();
    el.scrollTop = 0;
    if (prior) Object.defineProperty(document, 'scrollingElement', prior);
    else Reflect.deleteProperty(document, 'scrollingElement');
  });
  const frame = elementFrame(el);
  expect(frame.scroll.y).toBe(200);
  expect(frame.toLayout(onScreen({ x: 0, y: 10 })).y).toBe(210);
  expect(frame.toScreen({ x: 0, y: 210, z: 0, w: 10, h: 10 }).y).toBe(10);
});
