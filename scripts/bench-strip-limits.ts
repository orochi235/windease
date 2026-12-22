// Times a resizable strip's layout() on rows like the presets and stories build,
// one line per case: the median microseconds a layout takes, seam bounds included.
//
//   npx tsx scripts/bench-strip-limits.ts [--iterations 400]
import { stripStrategy } from '../src/layout/strip/index.js';
import type { LayoutItem } from '../src/layout-types.js';

const args = process.argv.slice(2);
const at = args.indexOf('--iterations');
const ITERATIONS = at >= 0 ? Number(args[at + 1]) : 400;

const pane = (i: number, extra: Partial<LayoutItem> = {}): LayoutItem => ({
  id: `p${i}`,
  hints: {
    minSize: { w: 60 + (i % 3) * 20, h: 0 },
    ...(i % 4 === 3 ? { maxSize: { w: 420, h: 0 } } : {}),
  },
  ...extra,
});
const row = (n: number, place: (i: number) => Partial<LayoutItem> = () => ({})) =>
  Array.from({ length: n }, (_, i) => pane(i, place(i)));
const shares = (i: number) => ({ placement: { share: { w: 1 + (i % 3) } } });
const pixels = (i: number) => ({ placement: { size: { w: 120 + (i % 4) * 30 } } });

const cases: { name: string; items: LayoutItem[]; options: Record<string, unknown> }[] = [
  { name: 'shares-4', items: row(4, shares), options: {} },
  { name: 'shares-8', items: row(8, shares), options: {} },
  { name: 'pixels-6', items: row(6, pixels), options: {} },
  { name: 'neighbor-6', items: row(6, shares), options: { resizeMode: 'neighbor' } },
  { name: 'step-6', items: row(6, shares), options: { step: 8 } },
  { name: 'center-5', items: row(5, pixels), options: { justify: 'center' } },
  { name: 'end-5', items: row(5, pixels), options: { justify: 'end' } },
  { name: 'unplaced-12', items: row(12, pixels), options: { overflowMode: 'unplaced' } },
  {
    name: 'unplaced-step-12',
    items: row(12, pixels),
    options: { overflowMode: 'unplaced', step: 10 },
  },
  { name: 'overlap-8', items: row(8, pixels), options: { overflowMode: 'overlap' } },
  { name: 'scroll-10', items: row(10, pixels), options: { overflowMode: 'scroll' } },
  { name: 'shares-20', items: row(20, shares), options: {} },
];

const container = { w: 1200, h: 600 };
for (const c of cases) {
  const run = () =>
    stripStrategy.layout({ items: c.items, container, state: undefined, options: c.options });
  for (let i = 0; i < 20; i++) run();
  const times: number[] = [];
  for (let i = 0; i < ITERATIONS; i++) {
    const t = performance.now();
    run();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)]!;
  console.log(`${c.name.padEnd(18)} ${(median * 1000).toFixed(0).padStart(7)} µs`);
}

// The same rows with every seam's bounds read, as a host drawing them does.
console.log('-- bounds read');
for (const c of cases) {
  const run = () => {
    const result = stripStrategy.layout({
      items: c.items,
      container,
      state: undefined,
      options: c.options,
    });
    for (const seam of result.affordances) void seam.bounds;
  };
  for (let i = 0; i < 20; i++) run();
  const times: number[] = [];
  for (let i = 0; i < ITERATIONS; i++) {
    const t = performance.now();
    run();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)]!;
  console.log(`${c.name.padEnd(18)} ${(median * 1000).toFixed(0).padStart(7)} µs`);
}
