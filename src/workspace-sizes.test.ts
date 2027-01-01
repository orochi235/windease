import { describe, expect, it } from 'vitest';
import { asNodeId, type NodeId } from './node.js';
import { fitCeilings } from './workspace-ceilings.js';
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

  const withLock = (roots: Map<NodeId, SizedRoot>, ...ids: string[]) => {
    for (const id of ids) roots.get(asNodeId(id))!.locked = true;
    return roots;
  };

  const priorityCases = [
    {
      name: 'uses positive saved width before zero-saved width',
      rows: [group('top', 200, 300, ['a'], ['b']), group('lower', 0, 300, ['b'])],
      roots: saved({ a: [0, 200], b: [100, 150] }),
      expected: { a: 50, b: 150 },
    },
    {
      name: 'shares positive growth proportionally when another row needs a zero-saved root',
      rows: [
        group('top', 150, 400, ['a'], ['b']),
        group('middle', 0, 400, ['b'], ['z']),
        group('lower', 50, 400, ['z']),
      ],
      roots: saved({ a: [50, 200], b: [50, 200], z: [0, 200] }),
      expected: { a: 75, b: 75, z: 50 },
    },
    {
      name: 'holds locked roots to the movement needed for coverage',
      rows: [
        group('top', 150, 400, ['l']),
        group('middle', 400, 400, ['l'], ['a'], ['m']),
        group('lower', 300, 400, ['l'], ['b']),
      ],
      roots: withLock(
        saved({ l: [100, 200], m: [100, 200], a: [100, 200], b: [100, 200] }),
        'l',
        'm',
      ),
      expected: { l: 150, m: 100, a: 150, b: 150 },
    },
    {
      name: 'picks the stacked supplier that needs less relative resizing',
      rows: [group('top', 100, 400, ['a', 'b']), group('lower', 0, 150, ['b'], ['c'])],
      roots: saved({ a: [50, 200], b: [90, 200], c: [60, 200] }),
      expected: { a: 50, b: 100, c: 50 },
    },
  ];

  it.each(priorityCases)('$name', ({ rows, roots, expected }) => {
    for (const permuted of [false, true]) {
      const rename = (id: NodeId) =>
        asNodeId(permuted ? `${id === 'a' ? 'zz' : id === 'b' ? 'aa' : id}-renamed` : id);
      const ordered = permuted ? [...rows].reverse() : rows;
      const result = solveSizes(
        ordered.map((row) => ({
          ...row,
          flexible: rename(row.flexible),
          columns: row.columns.map((column) =>
            (permuted ? [...column].reverse() : column).map((item, start) => ({
              ...item,
              id: rename(item.id),
              start: permuted ? column.length - 1 - start : start,
            })),
          ),
        })),
        new Map([...roots].map(([id, root]) => [rename(id), root])),
      );
      for (const [id, width] of Object.entries(expected))
        expect(result.get(rename(asNodeId(id))), id).toBeCloseTo(width);
    }
  });

  it('agrees with proportional raising for one row of single-pane columns', () => {
    for (const a of [0, 20, 50])
      for (const b of [0, 30, 60])
        for (const lock of [[], ['a'], ['a', 'b']]) {
          const roots = withLock(saved({ a: [a, 60], b: [b, 80], c: [10, 20] }), ...lock);
          const floored = new Map([...roots].map(([id, root]) => [id, root.size]));
          const held = a + b + 10;
          for (const target of [held + 10, held + 50, 160]) {
            const row = group('one', target, 200, ['a'], ['b'], ['c']);
            const linear = fitCeilings(
              [{ columns: row.columns, target, budget: 200, held }],
              roots,
              floored,
            );
            const proportional = solveSizes([row], roots);
            for (const [id, width] of proportional) expect(linear.get(id)).toBeCloseTo(width);
          }
        }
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

it('keeps proportional sizing independent across a fixed shared sidebar', () => {
  const rows = [
    group('stacked', 250, 400, ['sidebar'], ['top', 'bottom']),
    group('plain', 250, 400, ['sidebar'], ['left'], ['right']),
  ];
  const roots = saved({
    sidebar: [100, 100, 100],
    top: [100, 100],
    bottom: [100, 100],
    left: [50, 200],
    right: [50, 200],
  });
  for (const ordered of [rows, [...rows].reverse()]) {
    const together = solveSizes(ordered, roots);
    for (const row of rows) {
      const alone = solveSizes([row], roots);
      for (const { id } of row.columns.flat()) expect(together.get(id)).toBe(alone.get(id));
    }
  }
  const sidebar = roots.get(asNodeId('sidebar'))!;
  sidebar.max = 200;
  expect(solveSizes(rows, roots).get(asNodeId('sidebar'))).toBeGreaterThan(100);
});

it('keeps a locked sidebar when the same unlocked supplier can serve both rows', () => {
  const locked = asNodeId('locked');
  const unlocked = asNodeId('unlocked');
  const roots = saved({ locked: [100, 200], unlocked: [0, 200] });
  roots.get(locked)!.locked = true;
  const rows = Array.from({ length: 2 }, () => ({
    columns: [[member('locked', 100), member('unlocked', 90)]],
    held: 100,
    target: 150,
    budget: 150,
  }));
  const fit = fitCeilings(
    rows,
    roots,
    new Map([
      [locked, 100],
      [unlocked, 90],
    ]),
  );
  expect(fit.get(locked)).toBeCloseTo(100);
  expect(fit.get(unlocked)).toBeCloseTo(150);
});
