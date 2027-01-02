// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { onScreen } from '../../space.js';
import { flowDirection, flowInline, seamInLines } from './flowSeams.js';

it('uses the inline role of the children of a boxless positioned pane', () => {
  const pane = document.body.appendChild(document.createElement('div'));
  pane.style.display = 'contents';
  pane.style.position = 'absolute';
  pane.appendChild(document.createElement('span')).style.display = 'inline';
  try {
    expect(flowInline(pane, getComputedStyle(pane))).toBe(true);
  } finally {
    pane.remove();
  }
});

it('measures wrapped row candidates in linear time', () => {
  let reads = 0;
  const count = 100;
  const panes = Array.from({ length: count }, (_, i) => ({
    id: String(i),
    rect: onScreen({
      x: i * 20,
      get y() {
        reads++;
        return i % 2 ? 11 : 0;
      },
      z: 0,
      w: 10,
      h: 20,
    }),
  }));
  expect(
    seamInLines(panes, undefined, onScreen({ x: 500, y: 10 }), 'x', {
      oneLine: false,
      gutter: 10,
      spanningGutter: 0,
      descending: false,
      backwards: false,
    }),
  ).toBe(25);
  expect(reads).toBeLessThan(count * 12);
});

it('uses the full computed length of a calculated flex gutter', () => {
  const row = document.body.appendChild(document.createElement('div'));
  Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', rowGap: 'calc(10% + 8px)' });
  Object.defineProperty(row, 'clientHeight', { value: 200 });
  try {
    const direction = flowDirection(
      row,
      getComputedStyle(row),
      undefined,
      'x',
      'x',
      () => 1,
      undefined,
    );
    expect(direction.gutter).toBe(28);
  } finally {
    row.remove();
  }
});

it('keeps a nearer spanning pane from losing its seam to a row gutter', () => {
  const panes = [
    { id: 's', rect: onScreen({ x: 0, y: 0, z: 0, w: 100, h: 110 }) },
    { id: 't', rect: onScreen({ x: 110, y: 0, z: 0, w: 100, h: 110 }) },
    { id: 'a', rect: onScreen({ x: 220, y: 0, z: 0, w: 100, h: 50 }) },
    { id: 'b', rect: onScreen({ x: 220, y: 60, z: 0, w: 100, h: 50 }) },
  ];
  const direction = {
    oneLine: false,
    gutter: 10,
    spanningGutter: 10,
    descending: false,
    backwards: false,
  };
  expect(seamInLines(panes, undefined, onScreen({ x: 105, y: 55 }), 'x', direction)).toBe(1);
  expect(seamInLines(panes, undefined, onScreen({ x: 215, y: 55 }), 'x', direction)).toBe(3);
  expect(seamInLines(panes, undefined, onScreen({ x: 216, y: 55 }), 'x', direction)).toBe(3);
});
