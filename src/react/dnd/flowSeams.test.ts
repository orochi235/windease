// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { onScreen } from '../../space.js';
import { flowInline, seamInLines } from './flowSeams.js';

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
