import { describe, expect, it } from 'vitest';
import { asNodeId, type NodeId } from './node.js';
import { columnExtent, type SharedGroup, type SizedRoot, solveSizes } from './workspace-sizes.js';

const member = (id: string, measured = 0) => ({
  id: asNodeId(id),
  measured,
  along: 0,
  outside: 0,
  after: false,
  start: 0,
  end: 100,
});
const group = (id: string, least: number, most: number, ...columns: string[][]): SharedGroup => ({
  flexible: asNodeId(id),
  axis: 'x',
  total: 400,
  least,
  most,
  columns: columns.map((column) => column.map((name) => member(name))),
});
const saved = (entries: Record<string, [number, number, number?]>): Map<NodeId, SizedRoot> =>
  new Map(
    Object.entries(entries).map(
      ([id, [size, max, min = 0]]) =>
        [
          asNodeId(id),
          {
            size: Math.max(size, min),
            savedAtZero: size === 0,
            min,
            max,
            locked: false,
          } satisfies SizedRoot,
        ] as const,
    ),
  );
const extent = (row: SharedGroup, sizes: ReturnType<typeof solveSizes>) =>
  row.columns.reduce((sum, column) => sum + columnExtent(column, sizes), 0);

describe('shared workspace ceilings', () => {
  it.each([
    ['upper', 'lower'],
    ['a', 'b'],
  ])('fits the row needing the most growth first (%s, %s)', (upper, lower) => {
    const rows = [group(upper, 300, 500, ['s'], ['u']), group(lower, 400, 500, ['s'], ['l'])];
    const sizes = solveSizes(rows, saved({ s: [100, 500], u: [100, 500], l: [100, 500] }));
    expect(['s', 'u', 'l'].map((id) => sizes.get(asNodeId(id)))).toEqual([200, 100, 200]);
  });

  it.each([0, 50])('fits connected ceilings with only a lower-tier root saved at %s', (size) => {
    const root = asNodeId('s');
    const roots = saved({ s: [size, 300] });
    if (size > 0) roots.get(root)!.locked = true;
    const rows = [group('a', 100, 300, ['s']), group('b', 100, 300, ['s'])];
    expect(solveSizes(rows, roots).get(root)).toBe(100);
    expect(
      solveSizes(
        rows.map((row) => ({ ...row, least: 0 })),
        roots,
      ).get(root),
    ).toBe(size);
  });

  it('trades room between positive saved roots before growing a zero-saved root at its floor', () => {
    const top = group('top', 300, 400, ['zero'], ['shared']);
    const lower = group('lower', 0, 200, ['shared'], ['other']);
    const result = solveSizes(
      [top, lower],
      saved({ zero: [0, 300, 100], shared: [100, 200], other: [100, 100] }),
    );
    expect(result.get(asNodeId('zero'))).toBe(100);
    expect(result.get(asNodeId('shared'))).toBe(200);
    expect(result.get(asNodeId('other'))).toBe(0);
  });

  it('widens inside a column even when its row already exceeds the floor budget', () => {
    const top = group('top', 180, 400, ['s']);
    const lower = group('lower', 0, 150, ['s', 'stacked']);
    const result = solveSizes([top, lower], saved({ s: [100, 400], stacked: [200, 200, 200] }));
    expect(result.get(asNodeId('s'))).toBe(180);
    expect(extent(lower, result)).toBe(200);
  });

  it('charges a stacked root’s full growth where it serves a second row alone', () => {
    const top = group('top', 220, 400, ['s', 'left'], ['r', 'right']);
    const lower = group('lower', 0, 180, ['s'], ['r']);
    const result = solveSizes(
      [top, lower],
      saved({
        s: [50, 110],
        r: [50, 110],
        left: [100, 100],
        right: [100, 100],
      }),
    );
    expect(extent(lower, result)).toBeLessThanOrEqual(180);
    expect(extent(top, result)).toBe(210);
  });

  it('redistributes earlier growth to meet both ceilings in either seam order', () => {
    const rows = [
      group('a', 200, 400, ['s'], ['x']),
      group('b', 0, 170, ['s'], ['y']),
      group('c', 200, 400, ['y'], ['z']),
    ];
    const roots = saved({ s: [50, 400], x: [50, 120], y: [50, 400], z: [50, 120] });
    const result = solveSizes(rows, roots);
    expect(solveSizes([...rows].reverse(), new Map([...roots].reverse()))).toEqual(result);
    expect(rows.map((row) => extent(row, result))).toEqual([200, 170, 200]);
  });

  it('can trade saved width down to a root’s own minimum', () => {
    const rows = [group('a', 0, 150, ['s'], ['y']), group('b', 150, 400, ['y'], ['z'])];
    const result = solveSizes(rows, saved({ s: [100, 400], y: [50, 400], z: [50, 50] }));
    expect(rows.map((row) => extent(row, result))).toEqual([150, 150]);
    expect(result.get(asNodeId('s'))).toBe(50);
  });

  it('meets feasible limits in small stacked and shared layouts checked by enumeration', () => {
    const roots = saved({ a: [1, 3], b: [1, 3], c: [1, 3], d: [1, 3] });
    const candidates = Array.from(
      { length: 4 ** roots.size },
      (_, index) => new Map([...roots.keys()].map((id, i) => [id, Math.floor(index / 4 ** i) % 4])),
    );
    for (let least = 1; least <= 6; least++) {
      for (let most = 2; most <= 6; most++) {
        const rows = [
          group('top', least, 6, ['a', 'b'], ['c']),
          group('middle', 0, most, ['a'], ['d']),
          group('bottom', 7 - least, 6, ['b'], ['d']),
        ];
        const fits = (sizes: ReturnType<typeof solveSizes>) =>
          rows.every((row) => {
            const held = extent(row, sizes);
            return held >= row.least - 1e-6 && held <= row.most + 1e-6;
          });
        if (candidates.some(fits)) expect(fits(solveSizes(rows, roots))).toBe(true);
      }
    }
  });
});
