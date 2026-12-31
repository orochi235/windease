// @vitest-environment jsdom

import { expect, it, onTestFinished, vi } from 'vitest';
import { dropRect, elementFrame, holdingAncestors, scrollClip } from './element-frame.js';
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

it.each(['dialog:modal', ':popover-open', ':fullscreen'])('stops holding above %s', (selector) => {
  const wrapper = document.body.appendChild(document.createElement('div'));
  onTestFinished(() => wrapper.remove());
  wrapper.style.position = 'relative';
  const layer = wrapper.appendChild(
    document.createElement(selector === 'dialog:modal' ? 'dialog' : 'div'),
  );
  if (selector === ':popover-open') layer.setAttribute('popover', '');
  if (selector === ':fullscreen') {
    const prior = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: layer });
    onTestFinished(() => {
      if (prior) Object.defineProperty(document, 'fullscreenElement', prior);
      else Reflect.deleteProperty(document, 'fullscreenElement');
    });
  }
  vi.spyOn(layer, 'matches').mockImplementation((query) => query === selector);
  const child = layer.appendChild(document.createElement('div'));
  const ancestors = [...holdingAncestors(child)];
  expect(ancestors[0]).toMatchObject({ element: layer, holds: true });
  expect(ancestors[1]).toMatchObject({ element: wrapper, holds: false });
  expect([...holdingAncestors(layer)][0]).toMatchObject({ element: wrapper, holds: false });
});

it('measures the border of an SVG viewport independently of viewBox alignment', () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '200');
  svg.setAttribute('height', '100');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
  Object.defineProperty(svg, 'getScreenCTM', {
    value: () => ({ a: 1, b: 0, c: 0, d: 1, e: 50, f: 0 }),
  });
  const frame = elementFrame(svg);
  const left = onScreen({ x: 0, y: 0 });
  expect(frame.origin).toEqual(left);
  expect(frame.within(left)).toEqual({ x: 0, y: 0 });
  expect(frame.toLayout(left)).toEqual({ x: -50, y: 0 });
});

it('keeps a modal frame independent of transforms above the top layer', () => {
  const wrapper = document.body.appendChild(document.createElement('div'));
  onTestFinished(() => wrapper.remove());
  wrapper.style.rotate = '10deg';
  wrapper.style.perspective = '400px';
  const layer = wrapper.appendChild(document.createElement('dialog'));
  layer.style.translate = '10px';
  vi.spyOn(layer, 'matches').mockImplementation((selector) => selector === 'dialog:modal');
  const child = layer.appendChild(document.createElement('div'));
  expect(elementFrame(child).matrix).toMatchObject({ a: 1, b: 0, c: 0, d: 1 });
});

it('keeps a measured zero extent on the axis that clips', () => {
  const el = document.body.appendChild(document.createElement('div'));
  onTestFinished(() => el.remove());
  Object.defineProperty(el, 'clientHeight', { value: 80 });
  el.style.overflowX = 'visible';
  expect(scrollClip(el)).toBeNull();
  el.style.overflowX = 'hidden';
  expect(scrollClip(el)).toEqual({ w: 0, h: 80 });
});

it('ignores positioning on a boxless drop target when finding its clips', () => {
  const wrapper = document.body.appendChild(document.createElement('div'));
  onTestFinished(() => wrapper.remove());
  wrapper.style.overflow = 'hidden';
  const target = wrapper.appendChild(document.createElement('div'));
  target.style.cssText = 'display: contents; position: absolute';
  expect([...holdingAncestors(target)][0]).toMatchObject({ element: wrapper, holds: true });
});

it('converts coordinates for hosts that only measure rectangle edges', () => {
  const el = document.createElement('div');
  const child = el.appendChild(document.createElement('div'));
  el.getBoundingClientRect = () => ({ left: 20, top: 30, right: 120, bottom: 130 }) as DOMRect;
  child.getBoundingClientRect = () => ({ left: 30, top: 50, right: 50, bottom: 80 }) as DOMRect;
  const frame = elementFrame(el);
  expect(frame.box).toMatchObject({ x: 20, y: 30, w: 100, h: 100 });
  expect(frame.origin).toEqual(onScreen({ x: 20, y: 30 }));
  expect(frame.toScreen({ x: 0, y: 0, z: 0, w: 10, h: 10 })).toMatchObject({ x: 20, y: 30 });
  expect(frame.toLayout(onScreen({ x: 30, y: 50 }))).toEqual({ x: 10, y: 20 });
  expect(frame.rectOf(child)).toEqual({ x: 10, y: 20, z: 0, w: 20, h: 30 });
});

it('measures the assigned element and text of a boxless shadow slot', () => {
  const host = document.createElement('div');
  const slot = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('slot'));
  slot.style.display = 'contents';
  const pane = host.appendChild(document.createElement('div'));
  const text = host.appendChild(document.createTextNode('label'));
  const range = document.createRange();
  Object.defineProperty(range, 'getBoundingClientRect', {
    value: () => {
      if (range.startContainer !== host) return new DOMRect();
      if (host.childNodes[range.startOffset] === pane) return new DOMRect(10, 20, 100, 40);
      if (host.childNodes[range.startOffset] === text) return new DOMRect(5, 65, 30, 10);
      return new DOMRect();
    },
  });
  const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
  onTestFinished(() => createRange.mockRestore());
  expect(dropRect(slot)).toMatchObject({ x: 5, y: 20, width: 105, height: 55 });
});
