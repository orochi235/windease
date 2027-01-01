import { describe, expect, it, vi } from 'vitest';
import { elementFrame } from '../element-frame.js';
import { onScreen, screenDelta } from '../space.js';
import { toLayoutDelta } from '../view.js';
import {
  elementScale,
  establishesPositionedBlock,
  fixedMargins,
  isTopLayer,
  type LinearTransform,
  linearTransform,
  observeFit,
  placementTransform,
  pointInElementBox,
  transformedBounds,
  transformedPlacementBounds,
} from '../view-dom.js';

class Matrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  constructor(css: string) {
    [this.a = 1, this.b = 0, this.c = 0, this.d = 1] = (css.match(/-?[0-9.]+/g) ?? []).map(Number);
  }
}

const layoutPointIn = (el: Element, point: { x: number; y: number }) =>
  elementFrame(el).toLayout(onScreen(point));

function elementTransform(el: Element) {
  const { matrix, origin } = elementFrame(el);
  return { ...matrix, x: origin.x, y: origin.y };
}

/** Where a child drawn at `rect` on screen lies in the element's content. */
function childRectIn(el: Element, rect: DOMRect, css = '') {
  const child = document.createElementNS(el.namespaceURI, 'g') as HTMLElement | SVGElement;
  child.style.cssText = css;
  vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(rect);
  el.append(child);
  return elementFrame(el).rectOf(child);
}

describe('HTML inside an svg', () => {
  // Numbers a browser reported: an svg turned 15 degrees inside a frame turned 30, a stretched
  // viewBox nested in it, and a group turned 10 around the foreignObject.
  const turn = (deg: number) => {
    const angle = (deg * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return { a: cos, b: sin, c: -sin, d: cos };
  };
  const times = (m: LinearTransform, n: LinearTransform) => ({
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
  });

  it.each([
    ['none', { x: 4, y: 2 }],
    ['xMidYMid meet', { x: 2, y: 2 }],
    ['xMidYMid slice', { x: 4, y: 4 }],
  ])('maps rotated HTML through a viewBox fitted with %s', (fit, scale) => {
    const frame = document.createElement('div');
    frame.style.rotate = '30deg';
    frame.innerHTML =
      `<svg viewBox="0 0 100 100" preserveAspectRatio="${fit}" style="rotate: 15deg">` +
      '<svg><g style="rotate: 80deg"><foreignObject><div></div></foreignObject></g></svg></svg>';
    const svg = frame.querySelector('svg')!;
    svg.style.cssText += '; width: 400px; height: 200px';
    Object.defineProperty(svg, 'viewBox', { value: { baseVal: { width: 100, height: 100 } } });
    vi.spyOn(svg, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(svg, 'clientHeight', 'get').mockReturnValue(200);
    const html = frame.querySelector('foreignObject div') as HTMLElement;
    html.style.rotate = '45deg';
    const viewBox = { a: scale.x, b: 0, c: 0, d: scale.y };
    // The nested viewport stretches x by two, and the group turns by ten.
    const nested = times({ a: 2, b: 0, c: 0, d: 1 }, turn(10));
    const outer = times(turn(45), viewBox);
    Object.assign(svg, { getScreenCTM: () => outer });
    const holder = frame.querySelector('foreignObject')!;
    Object.assign(holder, { getScreenCTM: () => times(outer, nested) });

    const expected = times(times(outer, nested), turn(45));
    const actual = linearTransform(html);
    for (const key of ['a', 'b', 'c', 'd'] as const) expect(actual[key]).toBeCloseTo(expected[key]);
    // The viewBox does not scale the svg's own CSS box.
    expect(linearTransform(svg).a).toBeCloseTo(turn(45).a);
  });
});

describe('an element on a motion path', () => {
  const styled = (el: Element, offset: Record<string, string>) => {
    const { getComputedStyle } = window;
    vi.spyOn(window, 'getComputedStyle').mockImplementation((node) => {
      const css = getComputedStyle.call(window, node);
      if (node !== el) return css;
      return new Proxy(css, {
        get: (target, key) =>
          key === 'getPropertyValue'
            ? (name: string) => offset[name] ?? target.getPropertyValue(name)
            : Reflect.get(target, key),
      });
    });
  };
  const angleIn = (el: Element) => {
    const { a, b } = linearTransform(el);
    return (Math.atan2(b, a) * 180) / Math.PI;
  };

  it.each([
    ['30deg', 'path("M 0 0 L 100 100")', 30],
    ['auto', 'ray(30deg)', -60],
    ['auto 30deg', 'url(#missing)', 30],
    ['reverse 30deg', 'url(#missing)', -150],
  ])('turns with offset-rotate %s on %s', (rotate, path, degrees) => {
    const parent = document.createElement('div');
    const child = parent.appendChild(document.createElement('div'));
    const offset = { 'offset-path': path, 'offset-rotate': rotate, 'offset-distance': '50%' };
    styled(parent, offset);
    expect(angleIn(parent)).toBeCloseTo(degrees);
    expect(angleIn(child)).toBeCloseTo(degrees);
    vi.restoreAllMocks();
  });

  it('holds its fixed descendants', () => {
    const block = document.createElement('div');
    const style = { getPropertyValue: (key: string) => (key === 'offset-path' ? 'ray(1deg)' : '') };
    expect(establishesPositionedBlock(block, style as never)).toBe(true);
  });
});

describe('DOM view measurements', () => {
  it('uses only effective CSS transforms when locating fixed containing blocks', () => {
    const block = document.createElement('div');
    block.style.transformStyle = 'preserve-3d';
    const span = document.createElement('span');
    span.style.cssText = 'display: inline; transform: scale(2); transform-style: preserve-3d';
    expect(establishesPositionedBlock(block, block.style)).toBe(true);
    expect(establishesPositionedBlock(span, span.style)).toBe(false);
  });

  it('keeps fractional widths when comparing rendered and CSS dimensions', () => {
    const bar = document.createElement('div');
    bar.style.width = '4.5px';
    bar.style.height = '20px';
    vi.spyOn(bar, 'offsetWidth', 'get').mockReturnValue(5);
    vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 4.5, 20));
    expect(elementScale(bar)).toEqual({ x: 1, y: 1 });
  });

  it('maps from the fractional inner border edge without losing a left scrollbar', () => {
    const target = document.createElement('div');
    target.style.cssText =
      'box-sizing: border-box; width: 100px; height: 80px; border: 1.5px solid';
    vi.spyOn(target, 'offsetWidth', 'get').mockReturnValue(100);
    vi.spyOn(target, 'offsetHeight', 'get').mockReturnValue(80);
    vi.spyOn(target, 'clientLeft', 'get').mockReturnValue(17);
    vi.spyOn(target, 'clientTop', 'get').mockReturnValue(2);
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 100, 80));
    expect(layoutPointIn(target, { x: 27.75, y: 22.75 })).toEqual({ x: 1.25, y: 1.25 });
    expect(childRectIn(target, new DOMRect(27.75, 22.75, 20, 30))).toEqual({
      x: 1.25,
      y: 1.25,
      z: 0,
      w: 20,
      h: 30,
    });
  });

  it('measures a fractional layout box even when both offsets round to zero', () => {
    const shell = document.createElement('div');
    const bar = document.createElement('div');
    shell.style.scale = '5';
    bar.style.cssText = 'width: 0.4px; height: 0.4px';
    shell.append(bar);
    vi.spyOn(bar, 'offsetWidth', 'get').mockReturnValue(0);
    vi.spyOn(bar, 'offsetHeight', 'get').mockReturnValue(0);
    vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 2, 2));
    expect(elementScale(bar)).toEqual({ x: 5, y: 5 });
  });

  it('projects a CSS-collapsed axis at zero width and keeps the inverse fallback finite', () => {
    const shell = document.createElement('div');
    shell.style.cssText = 'width: 80px; height: 40px; scale: 0 2';
    vi.spyOn(shell, 'offsetWidth', 'get').mockReturnValue(80);
    vi.spyOn(shell, 'offsetHeight', 'get').mockReturnValue(40);
    vi.spyOn(shell, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 0, 80));
    const matrix = elementTransform(shell);
    expect(matrix).toEqual({ a: 0, b: 0, c: 0, d: 2, x: 10, y: 20 });
    expect(transformedBounds(matrix, { x: 0, y: 0, w: 80, h: 40 }).w).toBe(0);
    expect(layoutPointIn(shell, { x: 10, y: 30 })).toEqual({ x: 0, y: 5 });
  });

  it('retains ancestor CSS zoom on a zero-width layout axis', () => {
    const shell = document.createElement('div');
    shell.style.zoom = '2';
    const child = shell.appendChild(document.createElement('div'));
    child.style.cssText = 'width: 0px; height: 30px;';
    vi.spyOn(child, 'offsetHeight', 'get').mockReturnValue(30);
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 0, 60));
    expect(elementScale(child)).toEqual({ x: 2, y: 2 });
    expect(layoutPointIn(child, { x: 30, y: 40 })).toEqual({ x: 10, y: 10 });
  });

  it('does not count the gap beside a wrapped inline fragment as a pointer hit', () => {
    const child = document.createElement('span');
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 40));
    vi.spyOn(child, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 100, 20),
      new DOMRect(0, 20, 40, 20),
    ] as unknown as DOMRectList);
    expect(pointInElementBox(onScreen({ x: 80, y: 30 }), child)).toBe(false);
    expect(pointInElementBox(onScreen({ x: 20, y: 30 }), child)).toBe(true);
  });

  it.each(['progress', 'meter', 'fieldset'])('scales an inline %s, which has a box', (tag) => {
    const el = document.createElement(tag);
    el.style.cssText = 'display: inline; width: 100px; height: 40px; scale: 2';
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 80));
    expect(elementFrame(el).matrix).toEqual({ a: 2, b: 0, c: 0, d: 2 });
  });

  it('puts the client box where its content starts and ends at a fractional border', () => {
    const target = document.createElement('div');
    target.style.cssText = 'box-sizing: border-box; width: 60px; height: 40px; border: 1.5px solid';
    const metrics = { offsetWidth: 60, offsetHeight: 40, clientLeft: 2, clientTop: 2 };
    // A 15px scrollbar on the right.
    for (const [key, value] of Object.entries({ ...metrics, clientWidth: 42, clientHeight: 37 }))
      Object.defineProperty(target, key, { value });
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 240, 160));
    const frame = elementFrame(target);
    const corner = frame.toScreen({ x: 0, y: 0, z: 0, w: 42, h: 37 });
    expect(corner).toMatchObject({ x: 16, y: 26 });
    expect(frame.client).toEqual(corner);
  });

  it('maps each fragment of a rotated inline before finding its layout bounds', () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'width: 200px; height: 100px; rotate: 30deg';
    vi.spyOn(frame, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(frame, 'offsetHeight', 'get').mockReturnValue(100);
    const child = frame.appendChild(document.createElement('span'));
    child.style.display = 'inline';
    const angle = Math.PI / 6;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const matrix = { a: cos, b: sin, c: -sin, d: cos };
    const project = (x: number, y: number, w: number, h: number) => {
      const box = transformedBounds(matrix, { x, y, w, h });
      return new DOMRect(box.x + 200, box.y + 100, box.w, box.h);
    };
    const first = project(14, 20, 100, 18);
    const second = project(14, 38, 40, 18);
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(project(0, 0, 200, 100));
    vi.spyOn(child, 'getClientRects').mockReturnValue([first, second] as unknown as DOMRectList);
    const x = Math.min(first.left, second.left);
    const y = Math.min(first.top, second.top);
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(
        x,
        y,
        Math.max(first.right, second.right) - x,
        Math.max(first.bottom, second.bottom) - y,
      ),
    );
    const { x: left, y: top, w, h } = elementFrame(frame).rectOf(child);
    expect(left).toBeCloseTo(14);
    expect(top).toBeCloseTo(20);
    expect(w).toBeCloseTo(100);
    expect(h).toBeCloseTo(36);
  });

  it.each([
    ['horizontal-tb', 45],
    ['horizontal-tb', 44.9],
    ['vertical-rl', 45],
  ])('recovers %s fragments whose %f degree bounds are square', (mode, turn) => {
    const angle = (turn * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const project = (x: number, y: number, w: number, h: number) => {
      const box = transformedBounds({ a: cos, b: sin, c: -sin, d: cos }, { x, y, w, h });
      // Engines snap layout to a 64th of a pixel.
      const snap = (value: number) => Math.round(value * 64) / 64;
      return new DOMRect(snap(box.x + 200), snap(box.y + 100), snap(box.w), snap(box.h));
    };
    const vertical = mode === 'vertical-rl';
    // Two lines 18px deep and 20px apart, 100 and 40 long.
    const lines: [number, number, number, number][] = vertical
      ? [
          [34, 20, 18, 100],
          [14, 20, 18, 40],
        ]
      : [
          [14, 20, 100, 18],
          [14, 40, 40, 18],
        ];
    const frame = document.createElement('div');
    frame.style.cssText = `width: 200px; height: 200px; rotate: ${turn}deg`;
    vi.spyOn(frame, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(frame, 'offsetHeight', 'get').mockReturnValue(200);
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(project(0, 0, 200, 200));
    const child = frame.appendChild(document.createElement('span'));
    child.style.cssText = `display: inline; writing-mode: ${mode}`;
    vi.spyOn(child, 'offsetWidth', 'get').mockReturnValue(vertical ? 38 : 100);
    vi.spyOn(child, 'offsetHeight', 'get').mockReturnValue(vertical ? 100 : 38);
    vi.spyOn(child, 'getClientRects').mockReturnValue(
      lines.map((line) => project(...line)) as unknown as DOMRectList,
    );
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400));

    const { x, y, w, h } = elementFrame(frame).rectOf(child);
    expect(x).toBeCloseTo(14, 0);
    expect(y).toBeCloseTo(20, 0);
    expect(w).toBeCloseTo(vertical ? 38 : 100, 0);
    expect(h).toBeCloseTo(vertical ? 100 : 38, 0);

    const hit = (lx: number, ly: number) =>
      pointInElementBox(
        onScreen({ x: 200 + cos * lx - sin * ly, y: 100 + sin * lx + cos * ly }),
        child,
      );
    // Along the short line, and past its end but inside its screen bounds.
    expect(vertical ? hit(23, 57) : hit(51, 49)).toBe(true);
    expect(vertical ? hit(23, 64) : hit(58, 49)).toBe(false);
  });

  it.each([
    ['horizontal-tb', 45],
    ['horizontal-tb', 44.9],
    ['vertical-rl', 45],
    ['vertical-rl', 44.9],
  ])('keeps a %s block split across columns to its fragments at %f degrees', (mode, turn) => {
    const angle = (turn * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const vertical = mode === 'vertical-rl';
    // Two columns 80px wide: the block fills the first and takes 30px of the second.
    const boxes: [number, number, number, number][] = vertical
      ? [
          [0, 0, 100, 80],
          [70, 90, 30, 80],
        ]
      : [
          [0, 0, 80, 100],
          [90, 0, 80, 30],
        ];
    const block = document.createElement('div');
    block.style.cssText = `writing-mode: ${mode}; rotate: ${turn}deg; width: ${
      vertical ? 130 : 80
    }px; height: ${vertical ? 80 : 130}px`;
    vi.spyOn(block, 'getClientRects').mockReturnValue(
      boxes.map(([x, y, w, h]) => {
        const box = transformedBounds({ a: cos, b: sin, c: -sin, d: cos }, { x, y, w, h });
        return new DOMRect(box.x + 200, box.y + 100, box.w, box.h);
      }) as unknown as DOMRectList,
    );
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 500, 500));
    const hit = (x: number, y: number) =>
      pointInElementBox(
        onScreen({ x: 200 + cos * x - sin * y, y: 100 + sin * x + cos * y }),
        block,
      );
    const [x, y, w, h] = boxes[1]!;
    expect(hit(x + w / 2, y + h / 2)).toBe(true);
    expect(hit(x + w - 2, y + h - 2)).toBe(true);
    // Beside the short fragment, inside its screen bounds.
    expect(vertical ? hit(x - 8, y + h / 2) : hit(x + w / 2, y + h + 8)).toBe(false);
  });

  it.each([
    ['horizontal-tb', 45],
    ['horizontal-tb', 44.9],
    ['vertical-rl', 45],
  ])('recovers a %s block split across columns and turned %f degrees', (mode, turn) => {
    const angle = (turn * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const project = (x: number, y: number, w: number, h: number) => {
      const box = transformedBounds({ a: cos, b: sin, c: -sin, d: cos }, { x, y, w, h });
      return new DOMRect(box.x + 200, box.y + 100, box.w, box.h);
    };
    const vertical = mode === 'vertical-rl';
    // Two columns 80px across, the block filling 100px of the first and 30px of the second.
    const columns: [number, number, number, number][] = vertical
      ? [
          [0, 0, 100, 80],
          [70, 90, 30, 80],
        ]
      : [
          [0, 0, 80, 100],
          [90, 0, 80, 30],
        ];
    const frame = document.createElement('div');
    frame.style.cssText = `width: 200px; height: 200px; rotate: ${turn}deg`;
    vi.spyOn(frame, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(frame, 'offsetHeight', 'get').mockReturnValue(200);
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(project(0, 0, 200, 200));
    const child = frame.appendChild(document.createElement('div'));
    child.style.cssText = `writing-mode: ${mode}; box-sizing: border-box; ${
      vertical ? 'height: 80px; width: 130px' : 'width: 80px; height: 130px'
    }`;
    vi.spyOn(child, 'getClientRects').mockReturnValue(
      columns.map((column) => project(...column)) as unknown as DOMRectList,
    );
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 400));

    const { x, y, w, h } = elementFrame(frame).rectOf(child);
    expect(x).toBeCloseTo(0, 0);
    expect(y).toBeCloseTo(0, 0);
    expect(w).toBeCloseTo(vertical ? 100 : 170, 0);
    expect(h).toBeCloseTo(vertical ? 170 : 100, 0);

    const hit = (lx: number, ly: number) =>
      pointInElementBox(
        onScreen({ x: 200 + cos * lx - sin * ly, y: 100 + sin * lx + cos * ly }),
        child,
      );
    // In the short column, and past its end but inside its screen bounds.
    expect(vertical ? hit(75, 130) : hit(130, 25)).toBe(true);
    expect(vertical ? hit(65, 130) : hit(130, 35)).toBe(false);
  });

  it('measures an inline span from the rendered inline box', () => {
    const span = document.createElement('span');
    span.style.cssText = 'display: inline; width: 100px; height: 100px';
    vi.spyOn(span, 'offsetWidth', 'get').mockReturnValue(40);
    vi.spyOn(span, 'offsetHeight', 'get').mockReturnValue(20);
    vi.spyOn(span, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 40, 20));
    expect(elementScale(span)).toEqual({ x: 1, y: 1 });
  });

  it.each([
    ['span', 1],
    ['img', -1],
  ] as const)(
    'applies a CSS reflection to an inline %s only when its box accepts it',
    (kind, x) => {
      vi.stubGlobal('DOMMatrixReadOnly', Matrix);
      try {
        const el = document.createElement(kind);
        el.style.cssText = 'display: inline; transform: matrix(-1, 0, 0, 1, 0, 0)';
        vi.spyOn(el, 'offsetWidth', 'get').mockReturnValue(40);
        vi.spyOn(el, 'offsetHeight', 'get').mockReturnValue(20);
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 40, 20));
        expect(elementScale(el)).toEqual({ x, y: 1 });
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('maps an ancestor CSS rotate after scaling along the layout axes', () => {
    const parent = document.createElement('div');
    const layout = document.createElement('div');
    parent.style.cssText = 'rotate: 90deg; scale: 2 3';
    parent.append(layout);
    vi.spyOn(layout, 'offsetWidth', 'get').mockReturnValue(80);
    vi.spyOn(layout, 'offsetHeight', 'get').mockReturnValue(30);
    vi.spyOn(layout, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 90, 160));

    expect(elementTransform(layout)).toEqual({ a: 0, b: 2, c: -3, d: 0, x: 100, y: 20 });
  });

  it('maps SVG drop coordinates through the group’s own screen transform', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const group = document.createElementNS(svg.namespaceURI, 'g');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.append(group);
    vi.spyOn(group, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 200, 200));
    Object.defineProperty(group, 'getScreenCTM', {
      value: () => ({ a: 2, b: 0, c: 0, d: 2, e: 20, f: 30 }),
    });

    expect(layoutPointIn(group, { x: 60, y: 70 })).toEqual({ x: 20, y: 20 });
  });

  it('maps native SVG viewport coordinates without subtracting the CSS border again', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.style.border = '5px solid';
    Object.defineProperty(svg, 'getScreenCTM', {
      value: () => ({ a: 2, b: 0, c: 0, d: 2, e: 15, f: 25 }),
    });

    expect(layoutPointIn(svg, { x: 15, y: 25 })).toEqual({ x: 0, y: 0 });
    expect(childRectIn(svg, new DOMRect(15, 25, 20, 10))).toEqual({
      x: 0,
      y: 0,
      z: 0,
      w: 10,
      h: 5,
    });
  });

  it.each([2, -2])('scales an SVG by its own viewBox, reflected or not (%s)', (a) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    document.createElement('div').append(svg);
    Object.defineProperty(svg, 'getScreenCTM', {
      value: () => ({ a, b: 0, c: 0, d: 3, e: 200, f: 0 }),
    });
    const { scale, toLayoutDelta } = elementFrame(svg);
    expect(scale).toEqual({ x: a, y: 3 });
    expect(toLayoutDelta(screenDelta(onScreen({ x: 0, y: 0 }), onScreen({ x: a, y: 3 })))).toEqual({
      dx: 1,
      dy: 1,
    });
  });

  it('maps pointer coordinates from the SVG shape’s own bounding box', () => {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    Object.defineProperty(rect, 'getBBox', { value: () => new DOMRect(40, 30, 100, 60) });
    Object.defineProperty(rect, 'getScreenCTM', {
      value: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    });

    expect(layoutPointIn(rect, { x: 50, y: 40 })).toEqual({ x: 10, y: 10 });
  });

  it('measures a rotated SVG viewport in CSS pixels irrespective of its viewBox', () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'width: 300px; height: 200px; rotate: 90deg';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.style.cssText = 'width: 100px; height: 100px';
    svg.setAttribute('viewBox', '0 0 50 50');
    frame.append(svg);
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 300));
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(80, 20, 100, 100));
    Object.defineProperty(svg, 'getScreenCTM', {
      value: () => ({ a: 0, b: 2, c: -2, d: 0, e: 180, f: 20 }),
    });

    expect(elementFrame(frame).rectOf(svg)).toEqual({ x: 20, y: 20, z: 0, w: 100, h: 100 });
  });

  it.each([
    ['stretched', 4, 2],
    ['uniform', 2, 2],
  ])('measures a nested SVG viewport in a rotated %s viewBox', (_name, sx, sy) => {
    const outer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const nested = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    outer.style.cssText = 'width: 400px; height: 200px; rotate: 30deg';
    nested.style.cssText = 'x: 10px; y: 15px; width: 40px; height: 20px';
    nested.setAttribute('x', '10');
    nested.setAttribute('y', '15');
    document.createElement('div').append(outer);
    outer.append(nested);
    const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    const matrix = { a: sx * cos, b: sx * sin, c: -sy * sin, d: sy * cos };
    Object.defineProperty(outer, 'getScreenCTM', { value: () => ({ ...matrix, e: 50, f: 60 }) });
    // Its own viewBox scales only what it holds.
    Object.defineProperty(nested, 'getScreenCTM', {
      value: () => ({ a: 9 * matrix.a, b: 9 * matrix.b, c: matrix.c, d: matrix.d, e: 0, f: 0 }),
    });
    const at = (x: number, y: number) =>
      onScreen({ x: 50 + matrix.a * x + matrix.c * y, y: 60 + matrix.b * x + matrix.d * y });
    const box = transformedBounds(matrix, { x: 20, y: 25, w: 65, h: 20 });
    vi.spyOn(nested, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(50 + box.x, 60 + box.y, box.w, box.h),
    );

    const rect = elementFrame(outer).rectOf(nested);
    expect(rect.x).toBeCloseTo(10);
    expect(rect.y).toBeCloseTo(15);
    expect(rect.w).toBeCloseTo(40);
    expect(rect.h).toBeCloseTo(20);
    expect(pointInElementBox(at(12, 16), nested)).toBe(true);
    expect(pointInElementBox(at(8, 25), nested)).toBe(false);
  });

  it('maps a rotated child from its center and untransformed size', () => {
    const frame = document.createElement('div');
    const child = document.createElement('div');
    frame.style.cssText = 'width: 300px; height: 300px; rotate: 45deg';
    child.style.cssText = 'width: 100px; height: 100px';
    frame.append(child);
    const k = Math.SQRT1_2;
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100 - 300 * k, 80, 600 * k, 600 * k),
    );
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100 - 120 * k, 80 + 60 * k, 200 * k, 200 * k),
    );

    const { x, y, w, h } = elementFrame(frame).rectOf(child);

    expect(x).toBeCloseTo(20);
    expect(y).toBeCloseTo(40);
    expect({ w, h }).toEqual({ w: 100, h: 100 });
  });

  it('maps a scaled pane through a rotated frame in the frame’s coordinates', () => {
    const frame = document.createElement('div');
    const child = document.createElement('div');
    frame.style.cssText = 'width: 300px; height: 200px; rotate: 90deg';
    child.style.cssText = 'width: 100px; height: 40px; scale: 2';
    frame.append(child);
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 300));
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(new DOMRect(80, 20, 80, 200));

    expect(elementFrame(frame).rectOf(child)).toEqual({ x: 20, y: 40, z: 0, w: 200, h: 80 });
  });

  it('keeps the transform gain along a collapsed axis', () => {
    const frame = document.createElement('div');
    const child = document.createElement('div');
    frame.style.scale = '2';
    child.style.cssText = 'width: 0px; height: 30px';
    frame.append(child);
    vi.spyOn(child, 'offsetHeight', 'get').mockReturnValue(30);
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 0, 60));

    expect(layoutPointIn(child, { x: 30, y: 40 })).toEqual({ x: 10, y: 10 });
  });

  it('inherits transform gain with both axes collapsed', () => {
    const frame = document.createElement('div');
    const child = document.createElement('div');
    frame.style.scale = '2';
    child.style.cssText = 'width: 0px; height: 0px';
    frame.append(child);
    vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 0, 0));

    expect(elementScale(child)).toEqual({ x: 2, y: 2 });
    expect(layoutPointIn(child, { x: 30, y: 40 })).toEqual({ x: 10, y: 10 });
  });

  it('measures an SVG handle through its nearest HTML ancestor', () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'width: 40px; height: 20px;';
    vi.spyOn(frame, 'offsetWidth', 'get').mockReturnValue(40);
    vi.spyOn(frame, 'offsetHeight', 'get').mockReturnValue(20);
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 30));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const handle = document.createElementNS(svg.namespaceURI, 'rect');
    frame.append(svg);
    svg.append(handle);
    expect(elementScale(handle)).toEqual({ x: 2, y: 1.5 });
  });

  it('measures an offset-based headless binding without a document view', () => {
    const handle = {
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => new DOMRect(30, 20, 100, 50),
    };
    expect(elementScale(handle as unknown as Element)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('composes a parent turn with a child scale and maps an offset pane', () => {
    vi.stubGlobal('DOMMatrixReadOnly', Matrix);
    try {
      const parent = document.createElement('div');
      const shell = document.createElement('div');
      parent.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
      shell.style.transform = 'matrix(2, 0, 0, 2, 0, 0)';
      parent.append(shell);
      vi.spyOn(shell, 'offsetWidth', 'get').mockReturnValue(80);
      vi.spyOn(shell, 'offsetHeight', 'get').mockReturnValue(30);
      vi.spyOn(shell, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 60, 160));
      const transform = elementTransform(shell);
      expect(transform).toEqual({ a: 0, b: 2, c: -2, d: 0, x: 70, y: 20 });
      expect(transformedBounds(transform, { x: 40, y: 0, w: 40, h: 30 })).toEqual({
        x: -60,
        y: 80,
        w: 60,
        h: 80,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('maps opposing nested turns before flattening the pane to bounds', () => {
    const angle = Math.PI / 6;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const span = (cos + sin) * 40;
    const bounds = transformedPlacementBounds(
      { a: cos, b: sin, c: -sin, d: cos },
      { x: 10, y: 20, w: span, h: span, z: 0, turn: { deg: -30, w: 40, h: 40 } },
    );
    expect(bounds.w).toBeCloseTo(40);
    expect(bounds.h).toBeCloseTo(40);
    expect(bounds.x + bounds.w / 2).toBeCloseTo(cos * (10 + span / 2) - sin * (20 + span / 2));
    expect(bounds.y + bounds.h / 2).toBeCloseTo(sin * (10 + span / 2) + cos * (20 + span / 2));
  });

  it('preserves the sign of an ancestor reflection for pointer and rect mapping', () => {
    vi.stubGlobal('DOMMatrixReadOnly', Matrix);
    try {
      const parent = document.createElement('div');
      const layout = document.createElement('div');
      parent.style.transform = 'matrix(-2, 0, 0, 1, 0, 0)';
      parent.append(layout);
      vi.spyOn(layout, 'offsetWidth', 'get').mockReturnValue(100);
      vi.spyOn(layout, 'offsetHeight', 'get').mockReturnValue(40);
      vi.spyOn(layout, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 200, 40));
      const scale = elementScale(layout);
      expect(scale).toEqual({ x: -2, y: 1 });
      expect(toLayoutDelta(20, 4, scale)).toEqual({ dx: -10, dy: 4 });
      expect(layoutPointIn(layout, { x: 170, y: 25 })).toEqual({ x: 20, y: 5 });
      expect(childRectIn(layout, new DOMRect(130, 25, 40, 10))).toEqual({
        x: 20,
        y: 5,
        z: 0,
        w: 20,
        h: 10,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('converts a turned frame’s rectangle and point with the same inverse', () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'rotate: 90deg; width: 200px; height: 100px';
    vi.spyOn(frame, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(frame, 'offsetHeight', 'get').mockReturnValue(100);
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 100, 200));

    expect(
      childRectIn(frame, new DOMRect(80, 40, 20, 40), 'display: block; width: 40px; height: 20px'),
    ).toEqual({
      x: 20,
      y: 10,
      z: 0,
      w: 40,
      h: 20,
    });
    expect(layoutPointIn(frame, { x: 100, y: 40 })).toEqual({ x: 20, y: 10 });
  });

  it('finds the reflected origin on SVG graphics without HTML offsets', () => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.style.cssText = 'display: inline; scale: -1 1';
    const box = new DOMRect(0, 0, 100, 40);
    Object.defineProperty(group, 'getBBox', { value: () => box });
    vi.spyOn(group, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 100, 40));

    expect(layoutPointIn(group, { x: 30, y: 45 })).toEqual({ x: 90, y: 15 });
  });

  it('reads the direction from the individual CSS scale property', () => {
    const parent = document.createElement('div');
    const layout = document.createElement('div');
    parent.style.scale = '-1 1';
    parent.append(layout);
    vi.spyOn(layout, 'offsetWidth', 'get').mockReturnValue(80);
    vi.spyOn(layout, 'offsetHeight', 'get').mockReturnValue(40);
    vi.spyOn(layout, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 40));
    expect(elementScale(layout)).toEqual({ x: -1, y: 1 });
  });

  it('ignores transforms on display-contents wrappers', () => {
    vi.stubGlobal('DOMMatrixReadOnly', Matrix);
    try {
      const parent = document.createElement('div');
      const layout = document.createElement('div');
      parent.style.display = 'contents';
      parent.style.transform = 'matrix(-1, 0, 0, 1, 0, 0)';
      parent.append(layout);
      vi.spyOn(layout, 'offsetWidth', 'get').mockReturnValue(80);
      vi.spyOn(layout, 'offsetHeight', 'get').mockReturnValue(40);
      vi.spyOn(layout, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 40));
      expect(elementScale(layout)).toEqual({ x: 1, y: 1 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('includes a shadow host reflection in the layout scale and projection', () => {
    vi.stubGlobal('DOMMatrixReadOnly', Matrix);
    try {
      const host = document.createElement('div');
      const shell = document.createElement('div');
      host.style.transform = 'matrix(-1, 0, 0, 1, 0, 0)';
      host.attachShadow({ mode: 'open' }).append(shell);
      vi.spyOn(shell, 'offsetWidth', 'get').mockReturnValue(80);
      vi.spyOn(shell, 'offsetHeight', 'get').mockReturnValue(40);
      vi.spyOn(shell, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 80, 40));
      expect(elementScale(shell)).toEqual({ x: -1, y: 1 });
      expect(elementTransform(shell)).toEqual({ a: -1, b: 0, c: 0, d: 1, x: 90, y: 20 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('recovers CSS zoom from a rotated layout box', () => {
    vi.stubGlobal('DOMMatrixReadOnly', Matrix);
    try {
      const wrapper = document.createElement('div');
      wrapper.style.setProperty('zoom', '2');
      const shell = document.createElement('div');
      wrapper.append(shell);
      shell.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
      vi.spyOn(shell, 'offsetWidth', 'get').mockReturnValue(80);
      vi.spyOn(shell, 'offsetHeight', 'get').mockReturnValue(30);
      vi.spyOn(shell, 'getBoundingClientRect').mockReturnValue(new DOMRect(15, 20, 60, 160));
      const transform = elementTransform(shell);
      expect(transform).toEqual({ a: 0, b: 2, c: -2, d: 0, x: 75, y: 20 });
      expect(transformedBounds(transform, { x: 0, y: 0, w: 40, h: 20 })).toMatchObject({
        w: 40,
        h: 80,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('anchors a reflected box at its exact fractional border-box width', () => {
    vi.stubGlobal('DOMMatrixReadOnly', Matrix);
    try {
      const shell = document.createElement('div');
      shell.style.cssText = 'width: 90.5px; height: 40px; padding: 0 4px; border: 1px solid;';
      shell.style.transform = 'matrix(-2, 0, 0, 1, 0, 0)';
      vi.spyOn(shell, 'offsetWidth', 'get').mockReturnValue(101);
      vi.spyOn(shell, 'offsetHeight', 'get').mockReturnValue(42);
      vi.spyOn(shell, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 201, 42));
      expect(elementTransform(shell)).toEqual({ a: -2, b: 0, c: 0, d: 1, x: 211, y: 20 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('starts fit at identity while the frame has no layout box', () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'display: none; width: 300.25px';
    const seen = vi.fn();
    const stop = observeFit(frame, { w: 300, h: 200 }, 'width', seen);

    expect(seen).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 0, scale: 1 });
    stop();
  });

  it('fits SVG graphics to their initial bounding box', () => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const box = new DOMRect(0, 0, 300, 200);
    Object.defineProperty(group, 'getBBox', { value: () => box });
    const rects = vi.spyOn(group, 'getClientRects');
    rects.mockReturnValue([box] as unknown as DOMRectList);
    const seen = vi.fn();
    const stop = observeFit(group, { w: 150, h: 100 }, 'contain', seen);

    expect(seen).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 0, scale: 2 });
    stop();
  });

  it('starts fit at identity while an SVG frame is not rendered', () => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    // Some engines still report the geometry of a graphic that is never drawn.
    Object.defineProperty(group, 'getBBox', { value: () => new DOMRect(0, 0, 300, 200) });
    const seen = vi.fn();
    observeFit(group, { w: 150, h: 100 }, 'contain', seen)();
    expect(seen).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 0, scale: 1 });
  });

  it('ignores CSS fit dimensions on ordinary inline boxes', () => {
    const inline = document.createElement('span');
    inline.style.cssText = 'display: inline; width: 300.25px; height: 200px';
    vi.spyOn(inline, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 40, 20),
    ] as unknown as DOMRectList);
    const seen = vi.fn();
    const stop = observeFit(inline, { w: 100, h: 100 }, 'width', seen);

    expect(seen).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 0, scale: 1 });
    stop();
  });

  it('preserves fractional CSS content dimensions in the first fit report', () => {
    const frame = document.createElement('div');
    frame.style.cssText =
      'box-sizing: border-box; width: 344.5px; height: 244px; padding: 20px; border: 2px solid';
    vi.spyOn(frame, 'clientWidth', 'get').mockReturnValue(341);
    vi.spyOn(frame, 'clientHeight', 'get').mockReturnValue(240);
    const seen = vi.fn();
    const stop = observeFit(frame, { w: 300, h: 200 }, 'width', seen);

    expect(seen).toHaveBeenCalledOnce();
    expect(seen.mock.lastCall?.[0].scale).toBeCloseTo(300.5 / 300, 10);
    stop();
  });

  it('fits to the content box before the observer delivers its first value', () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'padding: 20px;';
    vi.spyOn(frame, 'clientWidth', 'get').mockReturnValue(340);
    vi.spyOn(frame, 'clientHeight', 'get').mockReturnValue(240);
    const seen = vi.fn();
    const stop = observeFit(frame, { w: 300, h: 200 }, 'contain', seen);
    expect(seen).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 0, scale: 1 });
    stop();
  });

  it('observes fit updates with the measured element’s own window', () => {
    const iframe = document.body.appendChild(document.createElement('iframe'));
    const frame = iframe.contentDocument!.createElement('div');
    const observe = vi.fn();
    const disconnect = vi.fn();
    let receive: ResizeObserverCallback | undefined;
    class Observer {
      constructor(cb: ResizeObserverCallback) {
        receive = cb;
      }
      observe = observe;
      disconnect = disconnect;
    }
    Object.defineProperty(iframe.contentWindow, 'ResizeObserver', { value: Observer });
    try {
      const seen = vi.fn();
      const stop = observeFit(frame, { w: 300, h: 200 }, 'width', seen);
      expect(observe).toHaveBeenCalledExactlyOnceWith(frame);
      receive?.(
        [{ contentRect: new DOMRect(0, 0, 150, 100) } as ResizeObserverEntry],
        {} as ResizeObserver,
      );
      expect(seen).toHaveBeenLastCalledWith({ x: 0, y: 0, scale: 0.5 });
      stop();
      expect(disconnect).toHaveBeenCalledOnce();
    } finally {
      iframe.remove();
    }
  });
});

it.each([
  ['round(down, 50%, 10px)', 50],
  ['mod(50%, 20px)', 15],
  ['rem(50%, 20px)', 15],
])('resolves %s against the destination width', (value, expected) => {
  const pane = document.createElement('div');
  pane.style.translate = value;
  const rect = { x: 0, y: 0, z: 0, w: 110, h: 100 };
  expect(placementTransform(pane, pane.style, rect)?.x).toBeCloseTo(expected);
  pane.style.translate = '';
  pane.style.scale = '2';
  pane.style.transformOrigin = `${value} 0`;
  expect(placementTransform(pane, pane.style, rect)?.x).toBeCloseTo(-expected);
});

it('resolves computed math inside both axes of a translate transform', () => {
  const parsed = vi.fn();
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      readonly a = 1;
      readonly b = 0;
      readonly c = 0;
      readonly d = 1;
      readonly e = 0;
      readonly f = 0;
      constructor(css: string) {
        parsed(css);
      }
    },
  );
  try {
    const pane = document.createElement('div');
    pane.style.transform = 'translate(round(down, 50%, 10px), mod(50%, 23px))';
    placementTransform(pane, pane.style, { x: 0, y: 0, z: 0, w: 110, h: 100 });
    expect(parsed).toHaveBeenCalledWith('translate(50px, 4px)');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('excludes an auto margin resolved to pixels without Typed OM', () => {
  const root = document.body.appendChild(document.createElement('div'));
  root.style.marginLeft = 'auto';
  root.style.marginRight = '12px';
  const used = document.createElement('div').style;
  used.marginLeft = '120px';
  used.marginRight = '12px';
  try {
    expect(fixedMargins(root, used)).toEqual([0, 12, 0, 0]);
    expect(root.nextSibling).toBeNull();
  } finally {
    root.remove();
  }
});

it('keeps a fullscreen shadow host in its ordinary transform tree', () => {
  const ancestor = document.body.appendChild(document.createElement('div'));
  ancestor.style.scale = '-1 1';
  const host = ancestor.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  const video = root.appendChild(document.createElement('video'));
  Object.defineProperty(root, 'fullscreenElement', { value: video });
  const matches = vi
    .spyOn(host, 'matches')
    .mockImplementation((selector) => selector === ':fullscreen');
  const videoMatches = vi
    .spyOn(video, 'matches')
    .mockImplementation((selector) => selector === ':fullscreen');
  try {
    expect(isTopLayer(host, host)).toBe(false);
    expect(isTopLayer(video, host)).toBe(true);
  } finally {
    matches.mockRestore();
    videoMatches.mockRestore();
    ancestor.remove();
  }
});
