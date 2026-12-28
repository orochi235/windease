import { expect, it } from 'vitest';
import { pathBounds } from './path-bounds.js';

it.each([
  ['M 10 10 h 20 v 30 Z l -5 0', { x: 5, y: 10, w: 25, h: 30 }],
  ['M 0 0 C 0 40 100 40 100 0', { x: 0, y: 0, w: 100, h: 30 }],
  ['M 0 0 Q 50 40 100 0 T 200 0', { x: 0, y: -20, w: 200, h: 40 }],
  ['M 0 50 A 50 50 0 0 1 100 50', { x: 0, y: 0, w: 100, h: 50 }],
  ['M0 0 A50 50 0 0150 50 L0 50 Z', { x: 0, y: 0, w: 50, h: 50 }],
  ['M0 50a50 50 0 01100 0a50 50 0 01-100 0', { x: 0, y: 0, w: 100, h: 100 }],
])('bounds the path %s by what it draws', (data, expected) => {
  const bounds = pathBounds(data)!;
  for (const key of ['x', 'y', 'w', 'h'] as const) expect(bounds[key]).toBeCloseTo(expected[key]);
});
