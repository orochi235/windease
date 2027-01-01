import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId } from '../index.js';
import { measure, sameRects } from './workspace-measure.js';

afterEach(() => document.body.replaceChildren());

function box(parent: Element, css: string, rect: DOMRect, client: Record<string, number> = {}) {
  const el = parent.appendChild(document.createElement('div'));
  el.style.cssText = css;
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect);
  for (const [key, value] of Object.entries(client)) Object.defineProperty(el, key, { value });
  return el;
}

it('clips at the padding edge on the side a quarter turn draws the border', () => {
  const workspace = box(document.body, 'width: 700px; height: 500px', new DOMRect(0, 0, 700, 500), {
    offsetWidth: 700,
    offsetHeight: 500,
    clientWidth: 700,
    clientHeight: 500,
  });
  const frame = box(
    workspace,
    'box-sizing: border-box; width: 300px; height: 100px; border-left: 60px solid; rotate: 90deg; overflow-x: hidden; overflow-y: hidden',
    new DOMRect(250, 100, 100, 300),
    { offsetWidth: 300, offsetHeight: 100, clientLeft: 60, clientWidth: 240, clientHeight: 100 },
  );
  const root = box(frame, 'width: 700px; height: 500px', new DOMRect(0, 0, 500, 700));
  const id = asNodeId('root');
  const clip = measure(workspace, new Map([[id, root]])).get(id)!.clip;
  // The left border is drawn along the top.
  expect(clip.x).toBeCloseTo(250);
  expect(clip.y).toBeCloseTo(160);
  expect(clip.w).toBeCloseTo(100);
  expect(clip.h).toBeCloseTo(240);
});

it('keeps a shared quarter turn out of the resize scale and reflected clip', () => {
  const workspace = box(
    document.body,
    'width: 600px; height: 400px; rotate: 90deg',
    new DOMRect(0, 0, 400, 600),
    { offsetWidth: 600, offsetHeight: 400, clientWidth: 600, clientHeight: 400 },
  );
  const frame = box(
    workspace,
    'box-sizing: border-box; width: 300px; height: 400px; border-left: 60px solid; scale: -1 1; overflow-x: hidden; overflow-y: hidden',
    new DOMRect(0, 0, 400, 300),
    { offsetWidth: 300, offsetHeight: 400, clientLeft: 60, clientWidth: 240, clientHeight: 400 },
  );
  const root = box(frame, 'width: 200px; height: 400px', new DOMRect(0, 0, 400, 200), {
    offsetWidth: 200,
    offsetHeight: 400,
  });
  const id = asNodeId('root');
  const measured = measure(workspace, new Map([[id, root]])).get(id)!;
  expect(measured.scaleX).toBe(1);
  expect(measured.scaleY).toBe(1);
  expect(measured.clip.x).toBeCloseTo(0);
  expect(measured.clip.w).toBeCloseTo(240);
});

it('clips a root to zero when a scrollbar consumes the frame’s full height', () => {
  const workspace = box(document.body, 'width: 300px; height: 200px', new DOMRect(0, 0, 300, 200), {
    clientWidth: 300,
    clientHeight: 200,
  });
  const frame = box(
    workspace,
    'width: 100px; height: 12px; overflow-x: scroll; overflow-y: scroll',
    new DOMRect(0, 0, 100, 12),
    { offsetWidth: 100, offsetHeight: 12, clientWidth: 88, clientHeight: 0, scrollHeight: 50 },
  );
  const root = box(frame, 'width: 100px; height: 50px', new DOMRect(0, 0, 100, 50));
  const id = asNodeId('root');
  expect(measure(workspace, new Map([[id, root]])).get(id)?.clip.h).toBe(0);
});

it.each([
  ['circle(40px at 100px 100px)', 45, 80, 80],
  ['circle(calc(20% - 100px))', 90, 0, 0],
  ['ellipse(calc(20% - 100px) 30px)', 90, 60, 0],
  ['xywh(50px 0 calc(10% - 30px) 100%)', 90, 0, 0],
  ['inset(0 50%)', 45, 0, 0],
  ['rect(50% 100% 50% 0)', 45, 0, 0],
  ['polygon(0 0, 100px 0, 0 100px)', 30, (100 * (Math.sqrt(3) + 1)) / 2, (100 * Math.sqrt(3)) / 2],
] as const)('bounds the transformed shape %s once', (clip, turn, width, height) => {
  const workspace = box(document.body, 'width: 600px; height: 600px', new DOMRect(0, 0, 600, 600), {
    clientWidth: 600,
    clientHeight: 600,
  });
  const side = 200 * (Math.cos((turn * Math.PI) / 180) + Math.sin((turn * Math.PI) / 180));
  const root = box(
    workspace,
    `width: 200px; height: 200px; rotate: ${turn}deg; clip-path: ${clip}`,
    new DOMRect(100, 100, side, side),
  );
  const id = asNodeId('root');
  const result = measure(workspace, new Map([[id, root]])).get(id)!.clip;
  expect(result.w).toBeCloseTo(width);
  expect(result.h).toBeCloseTo(height);
});

it('measures fixed margins at workspace scale and tracks changes to them', () => {
  const workspace = box(document.body, 'width: 600px; height: 400px', new DOMRect(0, 0, 600, 400));
  const root = box(
    workspace,
    'width: 100px; height: 100px; margin-left: auto; margin-right: 20px; margin-top: 5px',
    new DOMRect(0, 0, 200, 100),
    { offsetWidth: 100, offsetHeight: 100 },
  );
  const id = asNodeId('root');
  const roots = new Map([[id, root]]);
  const first = measure(workspace, roots);
  expect(first.get(id)).toMatchObject({ left: 0, right: 40, top: 5, bottom: 0 });
  root.style.marginRight = '10px';
  expect(sameRects(first, measure(workspace, roots))).toBe(false);
});

it.each([
  ['inline', 200],
  ['inline-block', 20],
] as const)('measures overflow clipping through a %s ancestor', (display, width) => {
  const workspace = box(document.body, 'width: 200px; height: 200px', new DOMRect(0, 0, 200, 200));
  const frame = box(
    workspace,
    `display: ${display}; overflow-x: hidden; overflow-y: hidden; width: 20px; height: 100px`,
    new DOMRect(0, 0, 20, 100),
  );
  const root = box(frame, 'width: 100px; height: 100px', new DOMRect(0, 0, 100, 100));
  const id = asNodeId('root');
  expect(measure(workspace, new Map([[id, root]])).get(id)?.clip.w).toBe(width);
});

it('keeps the resize measurements of CSS-hidden roots while clipping the seam', () => {
  const workspace = box(document.body, '', new DOMRect(0, 0, 300, 200), {
    clientWidth: 300,
    clientHeight: 200,
  });
  const wrapper = box(workspace, 'visibility: hidden', new DOMRect(0, 0, 300, 200));
  const root = box(wrapper, '', new DOMRect(0, 0, 150, 200));
  const id = asNodeId('root');
  const roots = new Map([[id, root]]);
  const hidden = measure(workspace, roots).get(id)!;
  expect(hidden.w).toBe(150);
  expect(hidden.clip).toMatchObject({ w: 0, h: 0 });
  wrapper.style.visibility = 'visible';
  expect(measure(workspace, roots).get(id)!.clip).toMatchObject({ w: 300, h: 200 });
});

it('clips workspace roots at an SVG viewport with hidden overflow', () => {
  const workspace = box(document.body, '', new DOMRect(0, 0, 300, 200), {
    clientWidth: 300,
    clientHeight: 200,
  });
  const svg = workspace.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  svg.style.cssText = 'width: 100px; height: 60px; overflow-x: hidden; overflow-y: hidden';
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 100, 60));
  svg.setAttribute('viewBox', '0 0 50 30');
  Object.defineProperty(svg, 'getScreenCTM', {
    value: () => ({ a: 2, b: 0, c: 0, d: 2, e: 10, f: 20 }),
  });
  const foreign = svg.appendChild(document.createElementNS(svg.namespaceURI, 'foreignObject'));
  foreign.setAttribute('style', 'overflow: visible');
  const root = box(foreign, '', new DOMRect(10, 20, 150, 120));
  const id = asNodeId('root');
  const roots = new Map([[id, root]]);
  expect(measure(workspace, roots).get(id)!.clip).toEqual({ x: 10, y: 20, w: 100, h: 60 });
  svg.style.overflowX = 'visible';
  svg.style.overflowY = 'visible';
  expect(measure(workspace, roots).get(id)!.clip).toEqual({ x: 0, y: 0, w: 300, h: 200 });
});

it('keeps the visible edge of an absolute root in workspace padding', () => {
  const workspace = box(
    document.body,
    'box-sizing: border-box; width: 300px; height: 200px; padding: 24px 0; position: relative',
    new DOMRect(0, 0, 300, 200),
    { clientWidth: 300, clientHeight: 200 },
  );
  const root = box(
    workspace,
    'position: absolute; inset: 0 150px 0 0',
    new DOMRect(0, 0, 150, 200),
  );
  const id = asNodeId('root');
  const measured = measure(workspace, new Map([[id, root]])).get(id)!;
  expect(measured).toMatchObject({ y: 0, h: 200, clip: { y: 0, h: 200 } });
});
