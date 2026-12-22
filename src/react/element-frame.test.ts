import { describe, expect, it, vi } from 'vitest';
import { elementFrame, holdingAncestors } from '../element-frame.js';
import type { Rect } from '../layout-types.js';
import {
  type LayoutPoint,
  onScreen,
  type ScreenPoint,
  screenDelta,
  screenPoint,
  toPage,
} from '../space.js';

interface Metrics {
  rect: DOMRect;
  size?: [number, number];
  inset?: [number, number];
  scroll?: [number, number];
}

function box(css: string, { rect, size, inset, scroll }: Metrics, parent?: Element) {
  const el = document.createElement('div');
  el.style.cssText = css;
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect);
  const set = (key: string, value: number) =>
    Object.defineProperty(el, key, { value, configurable: true });
  const [w, h] = size ?? [rect.width, rect.height];
  const [left, top] = inset ?? [0, 0];
  set('offsetWidth', w);
  set('offsetHeight', h);
  set('clientLeft', left);
  set('clientTop', top);
  set('clientWidth', w - left * 2);
  set('clientHeight', h - top * 2);
  set('scrollLeft', scroll?.[0] ?? 0);
  set('scrollTop', scroll?.[1] ?? 0);
  parent?.append(el);
  return el;
}

const at = (x: number, y: number) => onScreen({ x, y });

/** A point and the screen box of a zero-size placement there must agree. */
function expectRoundTrip(el: Element, x: number, y: number) {
  const frame = elementFrame(el);
  const { x: sx, y: sy } = frame.toScreen({ x, y, z: 0, w: 0, h: 0 });
  const back = frame.toLayout(at(sx, sy));
  expect(back.x).toBeCloseTo(x);
  expect(back.y).toBeCloseTo(y);
}

describe('elementFrame', () => {
  it('takes the border off and adds the scroll', () => {
    const el = box('', {
      rect: new DOMRect(10, 20, 100, 80),
      inset: [5, 5],
      scroll: [30, 40],
    });
    const frame = elementFrame(el);
    expect(frame.toLayout(at(25, 35))).toEqual({ x: 40, y: 50 });
    expect(frame.toScreen({ x: 40, y: 50, z: 3, w: 10, h: 20 })).toEqual({
      x: 25,
      y: 35,
      z: 3,
      w: 10,
      h: 20,
    });
    expect(frame.client).toEqual({ x: 15, y: 25, z: 0, w: 90, h: 70 });
    expect(frame.scroll).toEqual({ x: 30, y: 40 });
  });

  it('divides by the scale it is shown at, but not the scroll, which is in its own pixels', () => {
    const el = box('', {
      rect: new DOMRect(0, 0, 200, 100),
      size: [100, 50],
      scroll: [30, 0],
    });
    const frame = elementFrame(el);
    expect(frame.scale).toEqual({ x: 2, y: 2 });
    expect(frame.toLayout(at(20, 10))).toEqual({ x: 40, y: 5 });
    expect(frame.toLayoutDelta(screenDelta(at(0, 0), at(20, 10)))).toEqual({ dx: 10, dy: 5 });
    expectRoundTrip(el, 12, 34);
  });

  it('turns a movement along with the element', () => {
    const el = box('rotate: 90deg; width: 200px; height: 100px', {
      rect: new DOMRect(10, 20, 100, 200),
      size: [200, 100],
    });
    const frame = elementFrame(el);
    const { dx, dy } = frame.toLayoutDelta(screenDelta(at(0, 0), at(0, 30)));
    expect(dx).toBeCloseTo(30);
    expect(dy).toBeCloseTo(0);
    expectRoundTrip(el, 20, 10);
  });

  it('measures from the mirrored edge of a reflected element', () => {
    const el = box('scale: -1 1; width: 100px; height: 40px', {
      rect: new DOMRect(10, 20, 100, 40),
      inset: [4, 0],
      scroll: [7, 0],
    });
    const frame = elementFrame(el);
    expect(frame.toLayout(at(100, 25))).toEqual({ x: 13, y: 5 });
    expect(frame.client).toEqual({ x: 14, y: 20, z: 0, w: 92, h: 40 });
    expectRoundTrip(el, 3, 4);
  });

  it('takes the border off the edge a turn moves it to', () => {
    const el = box('rotate: 90deg; width: 200px; height: 100px', {
      rect: new DOMRect(10, 20, 100, 200),
      size: [200, 100],
    });
    Object.defineProperty(el, 'clientLeft', { value: 20 });
    Object.defineProperty(el, 'clientWidth', { value: 180 });
    const { x, y, w, h } = elementFrame(el).client;
    expect(x).toBeCloseTo(10);
    expect(y).toBeCloseTo(40);
    expect(w).toBeCloseTo(100);
    expect(h).toBeCloseTo(180);
  });

  it('finds a child’s box in the scrolled content', () => {
    const el = box('', {
      rect: new DOMRect(0, 0, 200, 200),
      size: [100, 100],
      scroll: [5, 0],
    });
    const child = box('', { rect: new DOMRect(40, 20, 60, 40), size: [30, 20] }, el);
    expect(elementFrame(el).rectOf(child)).toEqual({ x: 25, y: 10, z: 0, w: 30, h: 20 });
  });

  it('draws a turned placement at the bounds of its turned box', () => {
    const el = box('', { rect: new DOMRect(0, 0, 200, 200) });
    const shown = elementFrame(el).toScreen({
      x: 0,
      y: 0,
      z: 0,
      w: 100,
      h: 100,
      turn: { deg: 90, w: 60, h: 20 },
    });
    expect(shown.x).toBeCloseTo(40);
    expect(shown.y).toBeCloseTo(20);
    expect(shown.w).toBeCloseTo(20);
    expect(shown.h).toBeCloseTo(60);
  });
});

describe('spaces', () => {
  it('keeps a page box still while the window scrolls', () => {
    const rect = onScreen({ x: 1, y: 2, z: 0, w: 3, h: 4 });
    expect(toPage(rect, { scrollX: 10, scrollY: 20 })).toEqual({ x: 11, y: 22, z: 0, w: 3, h: 4 });
  });

  it('refuses a point from another space', () => {
    const layout = (point: LayoutPoint) => point;
    const screen = (point: ScreenPoint) => point;
    const place = (rect: Rect) => rect;
    const pointer = screenPoint({ clientX: 1, clientY: 2 });
    expect(pointer).toEqual({ x: 1, y: 2 });
    layout({ x: 1, y: 2 });
    screen(pointer);
    // @ts-expect-error a screen point is not a layout point
    layout(pointer);
    // @ts-expect-error a plain literal does not say it is on screen
    screen({ x: 1, y: 2 });
    // @ts-expect-error a screen box is not a placement
    place(onScreen({ x: 1, y: 2, z: 0, w: 3, h: 4 }));
  });
});

describe('holdingAncestors', () => {
  const held = (el: Element) =>
    [...holdingAncestors(el)].filter(({ holds }) => holds).map(({ element }) => element.id);

  function nest(...styles: string[]): Element {
    let el: Element = document.body;
    for (const [index, css] of styles.entries()) {
      const child = document.createElement('div');
      child.id = `n${index}`;
      child.style.cssText = css;
      el.append(child);
      el = child;
    }
    return el;
  }

  it('lists every ancestor of a box in normal flow', () => {
    expect(held(nest('', '', ''))).toEqual(['n1', 'n0', '', '']);
  });

  it('skips what an absolute box escapes, up to its positioned ancestor', () => {
    expect(held(nest('position: relative', '', 'position: absolute'))).toEqual(['n0', '', '']);
  });

  it('carries on from a fixed ancestor, not from the element', () => {
    expect(held(nest('will-change: transform', 'overflow: auto', 'position: fixed', ''))).toEqual([
      'n2',
      'n0',
      '',
      '',
    ]);
  });

  it('skips an ancestor that makes no box', () => {
    expect(held(nest('', 'display: contents', ''))).toEqual(['n0', '', '']);
  });
});
