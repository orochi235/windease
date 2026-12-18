/**
 * Whether a drop trial fits the pointer's frame: the drop-projection design's budget is 1 ms at p95 for the
 * 500-node trial on the fleet's slowest node (docs/superpowers/specs/2026-12-16-drop-projection-design.md).
 *
 * Run as `WINDEASE_TRIAL_BENCH=1 npx vitest run --project trial-bench` through `onto do --kind bench --quiet --max-cores 1`.
 * Every sample of every case goes to the JSON file it prints (TRIAL_BENCH_OUT, else the temp directory), so a
 * digest can be recomputed from the raw times.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from './store.js';
import { runTrial } from './trial.js';

const WARMUP = 300;
const SAMPLES = 3000;
const Z = asNodeId('z');
const SOURCE = asNodeId('source');
const C = asNodeId('c');
const W = asNodeId('wrapper');
const group = (g: number): NodeId => asNodeId(`g${g}`);
const panel = (g: number, p: number): NodeId => asNodeId(`g${g}p${p}`);

/**
 * About `size` nodes: a zone of groups that unsplit at one child, each holding two panels, and a source group that
 * prunes when its one panel leaves.
 */
function build(size: number): { store: Store; groups: number } {
  const store = new Store();
  const strip = (axis: 'x' | 'y') => ({ strategyId: 'strip', config: { axis } });
  const groups = Math.round((size - 3) / 3);
  store.registerNode(createNode({ kind: 'zone', id: Z, container: strip('x') }));
  store.showNode(Z);
  for (let g = 0; g < groups; g++) {
    store.registerNode(
      createNode({ kind: 'group', id: group(g), parentId: Z, container: strip('y') }),
    );
    store.setAutoUnsplit(group(g), true);
    store.showNode(group(g));
    for (let p = 0; p < 2; p++) {
      store.registerNode(
        createNode({ kind: 'panel', id: panel(g, p), parentId: group(g), focus: true }),
      );
      store.showNode(panel(g, p));
    }
  }
  store.registerNode(createNode({ kind: 'group', id: SOURCE, parentId: Z, container: strip('y') }));
  store.setAutoPrune(SOURCE, true);
  store.showNode(SOURCE);
  store.registerNode(createNode({ kind: 'panel', id: C, parentId: SOURCE, focus: true }));
  store.showNode(C);
  store.flushNow();
  return { store, groups };
}

const CASES: Record<string, (store: Store, mid: number) => void> = {
  'moveNode, unsplitting its group': (store, mid) => store.moveNode(panel(mid, 0), Z, 0),
  'stackNodes, pruning the source': (store, mid) => store.stackNodes(C, panel(mid, 1), { id: W }),
  'splitInto, pruning the source': (store, mid) =>
    store.splitInto(C, panel(mid, 1), { id: W, axis: 'x', edge: 'start' }),
};

const quantile = (sorted: readonly number[], q: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;

test('a drop trial', () => {
  const runs: unknown[] = [];
  const plan = [50, 500].flatMap((size) => Object.keys(CASES).map((name) => ({ size, name })));
  const out =
    process.env.TRIAL_BENCH_OUT ?? join(tmpdir(), `windease-trial-bench-${Date.now()}.json`);
  mkdirSync(dirname(out), { recursive: true });
  for (const [at, { size, name }] of plan.entries()) {
    const { store, groups } = build(size);
    const mid = Math.floor(groups / 2);
    const operate = CASES[name]!;
    const trial = () => {
      const outcome = runTrial(store, () => operate(store, mid));
      if (!outcome.ok) throw outcome.refusal;
    };
    for (let i = 0; i < WARMUP; i++) trial();
    const ms: number[] = [];
    for (let i = 0; i < SAMPLES; i++) {
      const start = performance.now();
      trial();
      ms.push(performance.now() - start);
    }
    const sorted = [...ms].sort((a, b) => a - b);
    const [p50, p95, p99] = [0.5, 0.95, 0.99].map((q) => quantile(sorted, q) * 1000);
    runs.push({ size, nodes: store.truth.nodes.size, name, ms });
    writeFileSync(out, JSON.stringify({ node: process.version, runs }));
    const label = `${store.truth.nodes.size} nodes, ${name}`.padEnd(44);
    console.log(
      `${at + 1}/${plan.length} ${label} p50 ${p50!.toFixed(1).padStart(7)} µs  p95 ${p95!.toFixed(1).padStart(7)} µs  p99 ${p99!.toFixed(1).padStart(7)} µs`,
    );
  }
  console.log(`raw samples: ${out}`);
});
