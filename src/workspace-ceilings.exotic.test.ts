import { expect, it } from 'vitest';
import { asNodeId, type NodeId } from './node.js';
import { saveTraceSink, setTraceSink } from './trace.js';
import { fitCeilings } from './workspace-ceilings.js';
import type { SizedRoot } from './workspace-sizes.js';

it('bounds the ceiling search for stacks with unreachable extra width', () => {
  const restoreTrace = saveTraceSink();
  const roots = new Map<NodeId, SizedRoot>();
  const floored = new Map<NodeId, number>();
  const columns = Array.from({ length: 8 }, (_, column) =>
    Array.from({ length: 2 }, (_, row) => {
      const id = asNodeId(`sidebar-${column}-${row}`);
      roots.set(id, { size: 100, min: 0, max: 100, savedAtZero: false, locked: false });
      floored.set(id, 100);
      return {
        id,
        measured: 100,
        outside: 2,
        after: false,
        along: column * 102,
        start: row,
        end: row + 1,
      };
    }),
  );
  const held = 102 * columns.length;
  const solves: unknown[] = [];
  setTraceSink(
    (_, message, count) => {
      if (message === 'ceiling fit solves') solves.push(count);
    },
    ['workspace'],
  );
  try {
    const result = fitCeilings(
      [
        { columns, held, target: held + 1, budget: held + 100 },
        { columns: [[columns[0]![0]!]], held: 102, target: 0, budget: 200 },
      ],
      roots,
      floored,
    );
    expect(result).toEqual(floored);
    expect(solves).toEqual([0]);
  } finally {
    restoreTrace();
  }
});

it('limits stacked supplier improvement to single-column swaps', () => {
  const restoreTrace = saveTraceSink();
  const roots = new Map<NodeId, SizedRoot>();
  const floored = new Map<NodeId, number>();
  const columns = Array.from({ length: 12 }, (_, column) =>
    Array.from({ length: 2 }, (_, row) => {
      const id = asNodeId(`sidebar-${column}-${row}`);
      const size = row ? 100 : 50;
      roots.set(id, { size, min: 0, max: 200, savedAtZero: false, locked: false });
      floored.set(id, size);
      return {
        id,
        measured: size,
        outside: 0,
        after: false,
        along: column * 200,
        start: row,
        end: row + 1,
      };
    }),
  );
  const held = 100 * columns.length;
  let solves = 0;
  setTraceSink(
    (_, message, count) => {
      if (message === 'ceiling fit solves') solves = count as number;
    },
    ['workspace'],
  );
  try {
    const result = fitCeilings(
      [{ columns, held, target: held + 120, budget: held + 120 }],
      roots,
      floored,
    );
    for (const [narrow, wide] of columns) {
      expect(result.get(narrow!.id)).toBeCloseTo(50);
      expect(result.get(wide!.id)).toBeCloseTo(110);
    }
    expect(solves).toBeGreaterThan(0);
    expect(solves).toBeLessThan(500);
  } finally {
    restoreTrace();
  }
});

it('bounds stacked reach by budgets from other rows', () => {
  const roots = new Map<NodeId, SizedRoot>();
  const floored = new Map<NodeId, number>();
  const columns = Array.from({ length: 5 }, (_, along) =>
    Array.from({ length: 2 }, (_, start) => {
      const id = asNodeId(`stack-${along}-${start}`);
      roots.set(id, { size: 80, min: 0, max: 100, savedAtZero: false, locked: false });
      floored.set(id, 80);
      return { id, measured: 80, outside: 0, after: false, along, start, end: start + 1 };
    }),
  );
  const restore = saveTraceSink();
  const solves: unknown[] = [];
  setTraceSink(
    (_, message, value) => {
      if (message === 'ceiling fit solves') solves.push(value);
    },
    ['workspace'],
  );
  try {
    const result = fitCeilings(
      [
        { columns, held: 400, target: 500, budget: 500 },
        ...columns
          .flat()
          .map((member) => ({ columns: [[member]], held: 80, target: 0, budget: 90 })),
      ],
      roots,
      floored,
    );
    expect(
      columns.reduce(
        (sum, column) => sum + Math.max(...column.map(({ id }) => result.get(id)!)),
        0,
      ),
    ).toBeCloseTo(450);
    expect(solves[0]).toBeLessThan(100);
  } finally {
    restore();
  }
});

it('counts a negative margin before ranking a ceiling fit', () => {
  const a = asNodeId('a');
  const b = asNodeId('b');
  const member = (id: NodeId, measured: number, outside: number) => ({
    id,
    measured,
    outside,
    after: false,
    along: id === a ? 0 : 20,
    start: 0,
    end: 1,
  });
  const root = (size: number): SizedRoot => ({
    size,
    min: 0,
    max: 100,
    savedAtZero: false,
    locked: false,
  });
  const result = fitCeilings(
    [
      { columns: [[member(a, 10, -20)], [member(b, 50, 0)]], held: 50, target: 100, budget: 100 },
      { columns: [[member(a, 10, -20)]], held: 0, target: 0, budget: 0 },
    ],
    new Map([
      [a, root(10)],
      [b, root(50)],
    ]),
    new Map([
      [a, 10],
      [b, 50],
    ]),
  );
  expect(result.get(b)).toBeCloseTo(100);
  expect(Math.max(0, result.get(a)! - 20)).toBe(0);
});
