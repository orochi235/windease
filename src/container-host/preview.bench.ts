/**
 * What a drop preview costs on a 200-item grid, before and after the preview became the layout of a trial:
 * - fast path: the items projected and `gridStrategy.getDropPreview` for the insert, once per pointer sample;
 * - plan change: a trial of the insert (`runTrial` over `applyDrop`) and `previewLayout` over it, once per new plan;
 * - plan holds: `previewLayout` over the cached trial, once per pointer sample while the plan holds.
 * The design's budget is 2 ms at p95 (docs/superpowers/plans/2026-12-17-drop-projection-step4.md, task 7).
 *
 * Run as `npx vitest bench --run --project 'node (bench)' src/container-host/preview.bench.ts` through
 * `onto do --kind bench --quiet --max-cores 1`. The cases interleave, one round of each per sample. Every sample
 * of every case, with the machine's conditions, goes to the JSON file it prints (PREVIEW_BENCH_OUT, else
 * `windease-preview-bench.json` in the temp directory, overwritten by each run).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'vitest';
import { createNode } from '../constructors.js';
import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import type { DropPlan } from '../dnd/DragEngine/commit/plan.js';
import { gridStrategy } from '../layout/grid/index.js';
import { stripStrategy } from '../layout/strip/index.js';
import { projectContainerChildren } from '../layout-node-adapter.js';
import { publishedTree } from '../layout-tree.js';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { runTrial } from '../store/trial.js';
import { previewLayout } from './outcome-preview.js';

const ITEMS = 200;
const WARMUP = 300;
const SAMPLES = Number(process.env.PREVIEW_BENCH_SAMPLES ?? 3000);
const GRID = asNodeId('grid');
const SOURCE = asNodeId('source');
const PANE = asNodeId('pane');
const OPTIONS = { cols: 20 };
const viewport = { w: 1600, h: 1000 };
const registry = new Map<string, LayoutStrategy<unknown, string, unknown>>([
  ['grid', gridStrategy as never],
  ['strip', stripStrategy as never],
]);

function build(): Store {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', id: GRID, container: { strategyId: 'grid', config: OPTIONS } }),
  );
  for (let i = 0; i < ITEMS; i++) {
    const id = asNodeId(`p${i}`);
    store.registerNode(createNode({ kind: 'panel', id, parentId: GRID }));
    store.showNode(id);
  }
  store.registerNode(
    createNode({ kind: 'zone', id: SOURCE, container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(createNode({ kind: 'panel', id: PANE, parentId: SOURCE }));
  store.showNode(PANE);
  store.flushNow();
  return store;
}

const quantile = (sorted: readonly number[], q: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;

test('a drop preview on a 200-item grid', () => {
  const store = build();
  const index = ITEMS / 2;
  const plan: DropPlan = {
    kind: 'insert',
    draggingId: PANE,
    targetId: GRID,
    index,
    clearCell: false,
  };
  const world = {
    store,
    getStrategy: (id: string) => registry.get(id),
    newStackConfig: undefined,
    orderControlFor: () => undefined,
  };
  const cursor = { x: viewport.w / 2, y: viewport.h / 2 };
  const inputs = { sourceId: PANE, parentId: GRID, viewport, registry };
  const trialOf = () => {
    const trial = runTrial(store, () => applyDrop(world, plan, { admits: () => true }));
    if (!trial.ok) throw trial.refusal;
    if (!trial.result) throw new Error('the insert is refused');
    return trial;
  };
  const held = trialOf();
  const laidOut = (trial: ReturnType<typeof trialOf>) => {
    const result = previewLayout(store, trial, inputs);
    if (!result?.placements.has(PANE)) throw new Error('the preview does not place the insert');
  };
  const cases = {
    'fast path: getDropPreview': () => {
      const { items } = projectContainerChildren(publishedTree(store), GRID);
      const out = gridStrategy.getDropPreview!({
        items,
        container: viewport,
        options: OPTIONS,
        insertId: PANE,
        insertIndex: index,
        insertItem: { id: PANE },
        cursor,
      });
      if (!out?.accepted || !out.placements.has(PANE)) throw new Error('the fast path refuses');
    },
    'plan change: trial + layout': () => laidOut(trialOf()),
    'plan holds: layout of a cached trial': () => laidOut(held),
  };
  const names = Object.keys(cases) as (keyof typeof cases)[];
  const ms = Object.fromEntries(names.map((name) => [name, [] as number[]]));
  const out = process.env.PREVIEW_BENCH_OUT ?? join(tmpdir(), 'windease-preview-bench.json');
  mkdirSync(dirname(out), { recursive: true });
  const conditions = {
    node: process.version,
    host: hostname(),
    cpu: cpus()[0]?.model,
    items: ITEMS,
    samples: SAMPLES,
  };
  const save = (done: number) =>
    writeFileSync(
      out,
      JSON.stringify({
        ...conditions,
        loadavg: loadavg(),
        rounds: done,
        runs: names.map((name) => ({ name, ms: ms[name] })),
      }),
    );
  for (let i = 0; i < WARMUP; i++) for (const name of names) cases[name]();
  for (let i = 0; i < SAMPLES; i++) {
    for (const name of names) {
      const start = performance.now();
      cases[name]();
      ms[name]!.push(performance.now() - start);
    }
    if ((i + 1) % 500 === 0) {
      save(i + 1);
      console.log(`${i + 1}/${SAMPLES} rounds`);
    }
  }
  save(SAMPLES);
  for (const name of names) {
    const sorted = [...ms[name]!].sort((a, b) => a - b);
    const [p50, p95, p99] = [0.5, 0.95, 0.99].map((q) => quantile(sorted, q) * 1000);
    console.log(
      `${name.padEnd(38)} p50 ${p50!.toFixed(1).padStart(8)} µs  p95 ${p95!.toFixed(1).padStart(8)} µs  p99 ${p99!.toFixed(1).padStart(8)} µs`,
    );
  }
  console.log(`raw samples: ${out}`);
});
