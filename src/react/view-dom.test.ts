import { describe, expect, it, vi } from 'vitest';
import { toLayoutDelta } from '../view.js';
import {
  contentRectMapper,
  elementScale,
  elementTransform,
  layoutPointIn,
  observeFit,
  transformedBounds,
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

describe('DOM view measurements', () => {
  it('keeps fractional widths when comparing rendered and CSS dimensions', () => {
    const bar = document.createElement('div');
    bar.style.width = '4.5px';
    bar.style.height = '20px';
    vi.spyOn(bar, 'offsetWidth', 'get').mockReturnValue(5);
    vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 4.5, 20));
    expect(elementScale(bar)).toEqual({ x: 1, y: 1 });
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
      expect(layoutPointIn({ x: 170, y: 25 }, layout)).toEqual({ x: 20, y: 5 });
      expect(contentRectMapper(layout)(new DOMRect(130, 25, 40, 10))).toEqual({
        x: 20,
        y: 5,
        w: 20,
        h: 10,
      });
    } finally {
      vi.unstubAllGlobals();
    }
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
});
