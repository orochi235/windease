import { expect, it, vi } from 'vitest';
import { pointInVisibleBox } from '../clip-box.js';
import { onScreen } from '../space.js';
import { transformedBounds } from '../view-dom.js';

// jsdom does not expand the overflow shorthand.
/** `pane`, 300px wide, inside a 100px frame whose own top left corner is at (200, 100). */
function clipped(frameCss: string, { deg = 0, position = 'static' } = {}) {
  const cos = Math.cos((deg * Math.PI) / 180);
  const sin = Math.sin((deg * Math.PI) / 180);
  const bounds = (w: number, h: number) => {
    const box = transformedBounds({ a: cos, b: sin, c: -sin, d: cos }, { x: 0, y: 0, w, h });
    return new DOMRect(200 + box.x, 100 + box.y, box.w, box.h);
  };
  const frame = document.body.appendChild(document.createElement('div'));
  const pane = frame.appendChild(document.createElement('div'));
  frame.style.cssText = `width: 100px; height: 100px; ${deg ? `rotate: ${deg}deg;` : ''} ${frameCss}`;
  pane.style.cssText = `width: 300px; height: 50px; position: ${position}`;
  const boxes = [
    [frame, 100, 100],
    [pane, 300, 50],
  ] as const;
  for (const [el, w, h] of boxes) {
    vi.spyOn(el, 'offsetWidth', 'get').mockReturnValue(w);
    vi.spyOn(el, 'offsetHeight', 'get').mockReturnValue(h);
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(bounds(w, h));
  }
  return (x: number, y: number) =>
    pointInVisibleBox(onScreen({ x: 200 + cos * x - sin * y, y: 100 + sin * x + cos * y }), pane);
}

it.each([0, 30])('ends a pane where the frame around it cuts it off, turned %d degrees', (deg) => {
  const hit = clipped('overflow-x: hidden; overflow-y: hidden', { deg });
  expect(hit(50, 25)).toBe(true);
  expect(hit(150, 25)).toBe(false);
  expect(hit(50, 75)).toBe(false);
});

it.each([
  ['overflow: visible', true],
  ['overflow-x: visible; overflow-y: clip', true],
  ['overflow-x: clip; overflow-y: visible', false],
  ['contain: paint', false],
])('clips only as %s says', (css, shown) => {
  expect(clipped(css)(150, 25)).toBe(shown);
});

it('lets an absolute pane out of a frame that does not hold it', () => {
  expect(clipped('overflow-x: hidden; overflow-y: hidden', { position: 'absolute' })(150, 25)).toBe(
    true,
  );
  expect(
    clipped('overflow-x: hidden; overflow-y: hidden; position: relative', { position: 'absolute' })(
      150,
      25,
    ),
  ).toBe(false);
});

it('ignores overflow the body hands to the viewport', () => {
  document.body.style.cssText = 'overflow-x: hidden; overflow-y: hidden';
  expect(clipped('')(150, 25)).toBe(true);
  document.body.removeAttribute('style');
});
