import { expect, it, vi } from 'vitest';
import { pointInVisibleBox, shapeClipBounds } from '../clip-box.js';
import { clipPathBounds } from '../clip-path.js';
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
  const hit = (x: number, y: number) =>
    pointInVisibleBox(onScreen({ x: 200 + cos * x - sin * y, y: 100 + sin * x + cos * y }), pane);
  return Object.assign(hit, { frame, pane });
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

it('clips a measured zero-width scrollport', () => {
  const hit = clipped('overflow-x: hidden; overflow-y: hidden');
  vi.spyOn(hit.frame, 'scrollWidth', 'get').mockReturnValue(300);
  vi.spyOn(hit.frame, 'clientHeight', 'get').mockReturnValue(100);
  expect(hit(50, 25)).toBe(false);
});

it('rejects pointers in content skipped by an ancestor', () => {
  const hit = clipped('content-visibility: hidden');
  expect(hit(50, 25)).toBe(false);
});

it.each([{ position: 'fixed' }, { deg: 30 }])(
  'uses the clip-path in its own frame (%j)',
  (options) => {
    const hit = clipped('clip-path: inset(0 50% 0 0)', options);
    expect(hit(25, 25)).toBe(true);
    expect(hit(75, 25)).toBe(false);
  },
);

it('clips a captured pointer to the viewport', () => {
  const hit = clipped('');
  const width = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(300);
  try {
    expect(hit(50, 25)).toBe(true);
    expect(hit(150, 25)).toBe(false);
  } finally {
    width.mockRestore();
  }
});

it('clips a descendant to the SVG viewport', () => {
  const { frame, pane } = clipped('');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.cssText = 'width: 100px; height: 100px; overflow-x: hidden; overflow-y: hidden';
  frame.replaceWith(svg);
  svg.appendChild(pane);
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(200, 100, 100, 100));
  expect(pointInVisibleBox(onScreen({ x: 250, y: 125 }), pane)).toBe(true);
  expect(pointInVisibleBox(onScreen({ x: 350, y: 125 }), pane)).toBe(false);
});

it('clips to body paint containment even when the root allows overflow', () => {
  const hit = clipped('');
  document.body.style.cssText = 'content-visibility: auto; width: 300px; height: 300px;';
  try {
    expect(hit(150, 25)).toBe(false);
  } finally {
    document.body.removeAttribute('style');
  }
});

it.each([
  ['nonzero', 'M100 100 L130 130 L160 160 Z'],
  ['nonzero', 'M100 100 H140 V140 H100 Z M100 100 V140 H140 V100 Z'],
  ['evenodd', 'M100 100 H140 V140 H100 Z M100 100 H120 H140 V140 H100 Z'],
  ['evenodd', 'M100 100 C100 60 140 60 140 100 Z M140 100 C140 60 100 60 100 100 Z'],
])('bounds the filled area after %s cancellation in %s', (rule, cancelled) => {
  const square = 'M0 0 H20 V20 H0 Z';
  const reference = () => ({ x: 0, y: 0, w: 200, h: 200 });
  const angle = Math.PI / 6;
  const turned = {
    a: Math.cos(angle),
    b: Math.sin(angle),
    c: -Math.sin(angle),
    d: Math.cos(angle),
  };
  for (const matrix of [undefined, turned]) {
    const plain = clipPathBounds(`path("${square}")`, reference, matrix);
    expect(clipPathBounds(`path(${rule}, "${square} ${cancelled}")`, reference, matrix)).toEqual(
      plain,
    );
  }
});

it('keeps the surviving ends of partially overlapping even-odd contours', () => {
  const reference = () => ({ x: 0, y: 0, w: 200, h: 200 });
  const data = 'M0 0 H40 V40 H0 Z M20 0 H40 V40 H20 Z';
  expect(clipPathBounds(`path(evenodd, "${data}")`, reference)).toEqual({
    x: 0,
    y: 0,
    w: 20,
    h: 40,
  });
});

it.each([0, 30])('applies a pane’s own shape when turned %d degrees', (deg) => {
  const hit = clipped('', { deg });
  hit.pane.style.clipPath = 'inset(0 50% 0 0)';
  expect(hit(125, 25)).toBe(true);
  expect(hit(175, 25)).toBe(false);
});

it.each(['hidden', 'collapse'])('excludes a pane with visibility %s', (visibility) => {
  const hit = clipped('');
  hit.pane.style.visibility = visibility;
  expect(hit(25, 25)).toBe(false);
});

it('lets a modal escape ancestor clipping while preserving its own clip', () => {
  const hit = clipped('overflow: hidden; clip-path: inset(0)');
  const dialog = hit.frame.appendChild(document.createElement('dialog'));
  dialog.open = true;

  dialog.appendChild(hit.pane);
  vi.spyOn(dialog, 'matches').mockImplementation((selector) => selector === 'dialog:modal');
  hit.pane.style.clipPath = 'inset(0 25% 0 0)';
  expect(hit(200, 25)).toBe(true);
  expect(hit(250, 25)).toBe(false);
  hit.frame.style.contentVisibility = 'hidden';
  expect(hit(200, 25)).toBe(false);
});

it('uses the pane’s inherited visibility and permits an explicit override', () => {
  const hit = clipped('visibility: hidden');
  expect(hit(25, 25)).toBe(false);
  hit.pane.style.visibility = 'visible';
  expect(hit(25, 25)).toBe(true);
});

it.each(['ellipse(0px 40px at 25px 25px)', 'polygon(0 0, 0 0, 100% 100%, 100% 100%)'])(
  'keeps %s empty in local and turned frames',
  (shape) => {
    const hit = clipped(`clip-path: ${shape}`, { deg: 45 });
    expect(hit(25, 25)).toBe(false);
    const reference = () => ({ x: 0, y: 0, w: 100, h: 100 });
    const q = Math.SQRT1_2;
    for (const matrix of [undefined, { a: q, b: q, c: -q, d: q }])
      expect(clipPathBounds(shape, reference, matrix)).toMatchObject({ w: 0, h: 0 });
  },
);

it('clips a turned circle to its screen bounds too', () => {
  const hit = clipped('clip-path: circle(20px at 40px 25px)', { deg: 45 });
  expect(hit(40, 25)).toBe(true);
  expect(hit(55, 10)).toBe(false);
});

it('uses the SVG stroke footprint for stroke and border reference boxes', () => {
  const svg = document.body.appendChild(
    document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
  );
  const rect = svg.appendChild(
    document.createElementNS(svg.namespaceURI, 'rect'),
  ) as SVGRectElement;
  rect.style.cssText = 'stroke:red;stroke-width:20px';
  Object.defineProperty(rect, 'getBBox', { value: () => new DOMRect(5, 5, 100, 80) });
  for (const name of ['stroke-box', 'border-box', 'margin-box']) {
    rect.style.clipPath = name;
    expect(shapeClipBounds(rect, getComputedStyle(rect))).toEqual({
      x: -10,
      y: -10,
      w: 120,
      h: 100,
    });
  }
  rect.style.clipPath = 'fill-box';
  expect(shapeClipBounds(rect, getComputedStyle(rect))).toEqual({ x: 0, y: 0, w: 100, h: 80 });
  svg.remove();
});
