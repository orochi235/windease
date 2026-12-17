/**
 * What transactions may cost: over 20% slower than this baseline on any of these stops the work for a decision.
 *
 * Medians in µs of three runs before any transaction work, at 8c3f18fc, alone on msb-uai with node 26.8.1:
 *
 *   setMeta 0.79 0.75 0.75 · moveNode 65.54 65.58 64.54 · tick 18.54 18.54 18.00
 *
 * Run as `npx vitest bench --run --project 'node (bench)' src/store.bench.ts` through `onto do --solo --node msb-uai`.
 * The seam fixture now gives both panes space to resize. Its former timings used a zero-width row.
 * Vitest's module runner adds overhead to each imported call, so compare only runs made this way.
 */
import { test } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';

const REGISTRY = new Map<string, LayoutStrategy<unknown>>([['strip', stripStrategy as never]]);
const ZONES = 10;
const PANELS = 99;
const zone = (z: number): NodeId => asNodeId(`z${z}`);
const panel = (z: number, p: number): NodeId => asNodeId(`z${z}p${p}`);

/** 1,000 nodes: ten zones of 99 panels, all shown. */
function build(): Store {
  const store = new Store();
  for (let z = 0; z < ZONES; z++) {
    store.registerNode(
      createNode({
        kind: 'zone',
        id: zone(z),
        container: {
          strategyId: 'strip',
          config: { axis: 'x', fill: true, resizeMode: 'neighbor' },
        },
      }),
    );
    for (let p = 0; p < PANELS; p++) {
      store.registerNode(
        createNode({ kind: 'panel', id: panel(z, p), parentId: zone(z), focus: true }),
      );
      store.showNode(panel(z, p));
    }
  }
  store.flushNow();
  return store;
}

/** vitest's table leaves the median out, and that is what a change is judged by. */
function median(name: string, ms: number): void {
  console.log(`median ${name}: ${(ms * 1000).toFixed(2)} µs`);
}

test('setMeta', async ({ bench }) => {
  const store = build();
  let n = 0;
  const result = await bench('setMeta', () =>
    store.setMeta(panel(5, 50), { title: `${n++}` }),
  ).run();
  median('setMeta', result.latency.p50);
});

test('moveNode between two parents', async ({ bench }) => {
  const store = build();
  let away = false;
  const result = await bench('moveNode', () => {
    away = !away;
    store.moveNode(panel(5, 50), zone(away ? 6 : 5), 50);
  }).run();
  median('moveNode', result.latency.p50);
});

test('tick with 50 turns running', async ({ bench }) => {
  const store = build();
  // Long enough that none finishes while the benchmark runs.
  for (let p = 0; p < 50; p++) store.turnTo(panel(5, p), 360, { ms: 1e9, ease: (t) => t });
  let now = 0;
  store.tick(now);
  const result = await bench('tick', () => {
    now += 16;
    store.tick(now);
  }).run();
  median('tick', result.latency.p50);
});

test('a seam drag through a host', async ({ bench }) => {
  const store = build();
  const host = new ContainerHost(store, zone(5), REGISTRY);
  host.setViewport({ w: 20_000, h: 400 });
  const seam = host.layout().affordances[0]!;
  const first = panel(5, 0);
  const before = host.layout().placements.get(first)?.w;
  host.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dx: 1 } });
  if (host.layout().placements.get(first)?.w === before)
    throw new Error('Benchmark seam did not resize');
  let dx = 1;
  const result = await bench('seam drag', () => {
    dx = -dx;
    host.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dx } });
    host.layout();
  }).run();
  median('seam drag', result.latency.p50);
  host.destroy();
});
