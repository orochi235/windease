import { describe, expect, it, vi } from 'vitest';
import { elementScale, observeFit } from '../view-dom.js';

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
