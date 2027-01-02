import { expect, it } from 'vitest';
import { pathBounds } from './path-bounds.js';

it.each([
  ['M 10 10 h 20 v 30 Z l -5 0 v 10', { x: 5, y: 10, w: 25, h: 30 }],
  ['M 0 0 C 0 40 100 40 100 0', { x: 0, y: 0, w: 100, h: 30 }],
  ['M 0 0 Q 50 40 100 0 T 200 0', { x: 0, y: -20, w: 200, h: 40 }],
  ['M 0 50 A 50 50 0 0 1 100 50', { x: 0, y: 0, w: 100, h: 50 }],
  ['M0 0 A50 50 0 0150 50 L0 50 Z', { x: 0, y: 0, w: 50, h: 50 }],
  ['M0 50a50 50 0 01100 0a50 50 0 01-100 0', { x: 0, y: 0, w: 100, h: 100 }],
  ['M 20 350 A 10 10 0 0 0 20 350', { x: 0, y: 0, w: 0, h: 0 }],
  ['M 0 0 H 40 V 30 Z M 20 350 A 10 10 0 0 0 20 350', { x: 0, y: 0, w: 40, h: 30 }],
  ['M 20 350 H 300 M 0 0 H 40 V 30 Z L 0 90', { x: 0, y: 0, w: 40, h: 30 }],
])('bounds the path %s by what it fills', (data, expected) => {
  const bounds = pathBounds(data)!;
  for (const key of ['x', 'y', 'w', 'h'] as const) expect(bounds[key]).toBeCloseTo(expected[key]);
});

const square = 'M0 0 H10 V10 H0 Z';
const line = 'M0 0 L100 29 Z';
const splitLine = 'M0 0 L100 29 L50 14.5 Z';
const curve = 'M0 0 C0 64 64 64 64 0 Z';
const splitCurve = 'M0 0 C0 32 16 48 32 48 C48 48 64 32 64 0 Z';
const reverseCurve = 'M64 0 C64 32 48 48 32 48 C16 48 0 32 0 0 Z';
const arc = 'M0 50 A50 50 0 0 1 100 50 Z';
const splitArc = 'M0 50 A50 50 0 0 1 50 0 A50 50 0 0 1 100 50 Z';
const reverseArc = 'M100 50 A50 50 0 0 0 50 0 A50 50 0 0 0 0 50 Z';
const matrix = { a: 0.8, b: 0.6, c: -0.6, d: 0.8 };
const empty = { x: 0, y: 0, w: 0, h: 0 };

it.each([line, splitLine])('cancels a retraced line before projecting: %s', (trail) => {
  for (const rule of ['evenodd', 'nonzero'] as const) {
    expect(pathBounds(`${square} ${trail}`, undefined, rule)).toEqual(pathBounds(square));
    expect(pathBounds(`${square} ${trail}`, matrix, rule)).toEqual(pathBounds(square, matrix));
  }
});

it.each([
  ['evenodd', curve, splitCurve],
  ['nonzero', curve, reverseCurve],
  ['evenodd', arc, splitArc],
  ['nonzero', arc, reverseArc],
] as const)(
  'cancels coincident %s contours with different segment boundaries',
  (rule, whole, split) => {
    expect(pathBounds(`${whole} ${split}`, undefined, rule)).toEqual(empty);
    expect(pathBounds(`${whole} ${split}`, matrix, rule)).toEqual(empty);
  },
);

it.each(['evenodd', 'nonzero'] as const)(
  'keeps the surviving half of a partially retraced %s cubic',
  (rule) => {
    const rest = 'M0 0 C0 32 16 48 32 48 L64 0 Z';
    const removed = 'M64 0 C64 32 48 48 32 48 Z';
    const bounds = pathBounds(`${curve} ${removed}`, matrix, rule)!;
    const expected = pathBounds(rest, matrix, rule)!;
    for (const key of ['x', 'y', 'w', 'h'] as const) expect(bounds[key]).toBeCloseTo(expected[key]);
  },
);
