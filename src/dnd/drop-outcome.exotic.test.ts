import { describe, expect, it } from 'vitest';
import {
  layoutOutcome,
  previewLayout,
  usableOutcomeFor,
} from '../container-host/outcome-preview.js';
import { dropOutcomeFor } from '../drag-engine/accept/trial.js';
import { applyDrop } from '../drag-engine/commit/apply.js';
import { planDrop } from '../drag-engine/commit/plan.js';
import type { DropCandidate } from '../drag-engine/types.js';
import { Machine } from '../fsm.js';
import { asNodeId, createNode, Store, stackStrategy, stripStrategy } from '../index.js';
import { gridStrategy } from '../layout/grid/index.js';
import type { LayoutStrategy, PlacedRect, Size } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { prng } from '../nuts/invariants.js';
import { coreOf } from '../store/core.js';
import type { TruthView } from '../store/view.js';
import { createDropWorld } from './hand-preview.js';

/**
 * Random drops on random trees. For each drop the trial accept runs must leave
 * exactly the store the commit does, and every destination host's preview must
 * place its panes where the layout after the commit does.
 *
 * `WINDEASE_DROP_SEED=<n>` replays one seed; `WINDEASE_DROP_SEEDS=<n>` sets how many run.
 */

type Rand = (lo: number, hi: number) => number;

const registry = new Map<string, LayoutStrategy<unknown, string, unknown>>([
  ['strip', stripStrategy as never],
  ['stack', stackStrategy as never],
  ['grid', gridStrategy as never],
]);
const viewport: Size = { w: 480, h: 320 };
const ONLY = process.env.WINDEASE_DROP_SEED;
const SEEDS = ONLY === undefined ? Number(process.env.WINDEASE_DROP_SEEDS ?? 2000) : 1;
const BATCH = 250;

const pick = <T>(r: Rand, list: readonly T[]): T => list[r(0, list.length - 1)]!;

/** A store of two strip roots, `z` and `o`, holding panes, strip groups, stacks, and grids. */
function randomTree(r: Rand): Store {
  const store = new Store();
  let seq = 0;
  const add = (parentId: NodeId | undefined, depth: number): void => {
    const id = asNodeId(`n${++seq}`);
    const roll = parentId === undefined ? 0 : r(0, 9);
    if (parentId !== undefined && (roll <= 4 || depth >= 3)) {
      const sized = r(0, 2) === 0 ? { preferredSize: { w: r(40, 200), h: r(30, 150) } } : {};
      const floored = r(0, 2) === 0 ? { minSize: { w: r(20, 160), h: r(20, 120) } } : {};
      const hints = { ...sized, ...floored };
      store.registerNode(createNode({ id, parentId: parentId!, hints, focus: true }));
    } else {
      const strategyId = roll === 5 ? 'stack' : roll === 6 ? 'grid' : 'strip';
      const config =
        strategyId === 'strip'
          ? { axis: r(0, 1) ? 'x' : 'y', fill: r(0, 1) === 1, gap: r(0, 2) * 4 }
          : strategyId === 'grid'
            ? { cols: r(1, 3) }
            : { headerSize: 20 };
      store.registerNode(
        createNode({
          id,
          ...(parentId ? { parentId } : {}),
          container: { strategyId, config },
        }),
      );
      if (strategyId === 'strip' && parentId && r(0, 1)) store.setAutoUnsplit(id, true);
      for (let k = r(strategyId === 'stack' ? 1 : 0, 3); k > 0; k--) add(id, depth + 1);
    }
    if (parentId) store.showNode(id);
    if (parentId && r(0, 7) === 0) {
      const order = store.truth.getNode(parentId)?.container?.childOrder ?? [];
      store.setPinned(id, r(0, Math.max(0, order.length - 1)));
    }
  };
  for (const root of ['z', 'o']) {
    const id = asNodeId(root);
    store.registerNode(
      createNode({ id, container: { strategyId: 'strip', config: { axis: 'x', fill: true } } }),
    );
    for (let k = r(1, 4); k > 0; k--) add(id, 1);
  }
  return store;
}

/** Every node's record and parent, keyed by id. */
function census(store: Store) {
  const nodes = [...coreOf(store).nodes.values()];
  return {
    ids: nodes.map((n) => n.id),
    containers: nodes.filter((n) => n.container).map((n) => n.id),
    parentOf: new Map(nodes.map((n) => [n.id, n.membership?.parentId])),
  };
}

function within(store: Store, id: NodeId, ancestorId: NodeId): boolean {
  for (let p = store.truth.getNode(id)?.membership?.parentId; p; ) {
    if (p === ancestorId) return true;
    p = store.truth.getNode(p)?.membership?.parentId;
  }
  return false;
}

/** A hover over a random container: an insert, a split or stack onto a child inside it, or a cell. */
function randomDrop(r: Rand, store: Store): { draggingId: NodeId; drop: DropCandidate } {
  const { ids, containers } = census(store);
  const draggingId = pick(
    r,
    ids.filter((id) => store.truth.getNode(id)?.membership),
  );
  const targetId = pick(r, containers);
  const order = store.truth.getNode(targetId)?.container?.childOrder ?? [];
  const inside = ids.filter(
    (id) => id !== draggingId && (within(store, id, targetId) || order.includes(id)),
  );
  const kind = r(0, 3);
  if ((kind === 1 || kind === 2) && inside.length > 0) {
    const ontoId = pick(r, inside);
    const intent =
      kind === 1
        ? ({
            kind: 'split',
            ontoId,
            edge: r(0, 1) ? 'start' : 'end',
            axis: r(0, 1) ? 'x' : 'y',
          } as const)
        : ({ kind: 'stack', ontoId } as const);
    return { draggingId, drop: { targetId, intent } };
  }
  if (kind === 3 && store.truth.getNode(targetId)?.container?.strategyId === 'grid') {
    const cell = { col: r(0, 2), row: r(0, 2) };
    return { draggingId, drop: { targetId, intent: { kind: 'cell', cell } } };
  }
  if (r(0, 3) === 0) return { draggingId, drop: { targetId } };
  const index = r(0, order.length);
  return { draggingId, drop: { targetId, insertIndex: index, asked: index } };
}

/** `value` with each live machine replaced by the state `stateOf` reads for it. */
function settled(value: unknown, stateOf: (m: Machine<string>) => string): unknown {
  if (value instanceof Machine) return { machine: stateOf(value) };
  if (Array.isArray(value)) return value.map((v) => settled(v, stateOf));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, settled(v, stateOf)] as const),
    );
  }
  return value;
}

function truthOfTrial(reader: TruthView) {
  return {
    nodes: [...reader.nodes].map(([id, n]) => [id, settled(n, (m) => reader.stateOf(m))]),
    rootIds: [...reader.rootIds],
    focusedId: reader.focusedId,
  };
}

function truthOfStore(store: Store) {
  const c = coreOf(store);
  return {
    nodes: [...c.nodes].map(([id, n]) => [id, settled(n, (m) => m.state)]),
    rootIds: [...c.rootIds],
    focusedId: c.focusedId,
  };
}

/**
 * Where `parentId`'s host draws each pane after the commit, keyed as
 * `previewLayout` keys them: a wrapper the drop created is laid out in its
 * rect, and a survivor of a dissolved group goes by the group's id.
 */
function drawnAfter(
  store: Store,
  parentId: NodeId,
  sourceId: NodeId,
  created: ReadonlySet<NodeId>,
  parentBefore: ReadonlyMap<NodeId, NodeId | undefined>,
) {
  const tree = store.published;
  const out = new Map<NodeId, PlacedRect>();
  const drawn = (id: NodeId) => {
    const was = id === sourceId ? undefined : parentBefore.get(id);
    return was !== undefined && was !== parentId && !store.truth.getNode(was) ? was : id;
  };
  const place = (id: NodeId, rect: PlacedRect) => {
    if (!created.has(id)) {
      out.set(drawn(id), rect);
      return;
    }
    const inner = layoutOutcome(tree, id, { viewport: { w: rect.w, h: rect.h }, registry });
    for (const [child, c] of inner.placements)
      place(child, { ...c, x: rect.x + c.x, y: rect.y + c.y, z: rect.z });
  };
  for (const [id, rect] of layoutOutcome(tree, parentId, { viewport, registry }).placements)
    place(id, rect);
  return out;
}

const sorted = (m: ReadonlyMap<NodeId, PlacedRect>) =>
  [...m].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

interface Tally {
  tried: number;
  refused: number;
  hosts: number;
  unpreviewed: number;
  failures: string[];
}

async function runSeed(seed: number, tally: Tally): Promise<void> {
  const r = prng(seed);
  const store = randomTree(r);
  const { draggingId, drop } = randomDrop(r, store);
  const world = createDropWorld(store, registry);
  const label = `seed ${seed}: ${draggingId} → ${JSON.stringify(drop)}`;
  tally.tried++;
  let outcome: ReturnType<typeof dropOutcomeFor>;
  try {
    outcome = dropOutcomeFor(world, draggingId, drop);
  } catch (error) {
    tally.failures.push(`${label}: the trial threw ${error}`);
    return;
  }
  if (!outcome) {
    tally.refused++;
    return;
  }
  const before = census(store);
  const created = new Set([...outcome.touched].filter((id) => !store.truth.getNode(id)));
  const path = outcome.reader.getAncestors(outcome.targetId).map((n) => n.id);
  const hosts = [...path.slice(path.indexOf(outcome.hoveredId)), outcome.targetId].filter(
    (id, k, all) => all.indexOf(id) === k,
  );
  const previews = new Map<NodeId, Map<NodeId, PlacedRect> | undefined>();
  for (const parentId of hosts) {
    if (!usableOutcomeFor(store, parentId, registry, outcome)) continue;
    const laid = previewLayout(store, outcome, {
      viewport,
      registry,
      sourceId: draggingId,
      parentId,
      preview: { insertId: draggingId, cursor: { x: 0, y: 0 } },
    });
    previews.set(parentId, laid && new Map(laid.placements));
  }
  const tried = truthOfTrial(outcome.reader);

  const plan = planDrop(world, draggingId, drop);
  if (!plan || !applyDrop(world, plan, { admits: () => true })) {
    tally.failures.push(`${label}: the trial accepted a drop the commit refused`);
    return;
  }
  await Promise.resolve();
  try {
    expect(tried).toEqual(truthOfStore(store));
  } catch {
    tally.failures.push(`${label}: the trial's outcome differs from the store after the commit`);
  }
  for (const [parentId, preview] of previews) {
    tally.hosts++;
    if (!preview) {
      tally.unpreviewed++;
      continue;
    }
    const after = drawnAfter(store, parentId, draggingId, created, before.parentOf);
    try {
      expect(sorted(preview)).toEqual(sorted(after));
    } catch {
      tally.failures.push(
        `${label}: ${parentId}'s preview ${JSON.stringify(sorted(preview))} ≠ after ${JSON.stringify(sorted(after))}`,
      );
    }
  }
}

describe('a drop’s trial and preview against its commit', () => {
  const first = ONLY === undefined ? 1 : Number(ONLY);
  const tally: Tally = { tried: 0, refused: 0, hosts: 0, unpreviewed: 0, failures: [] };
  for (let start = 0; start < SEEDS; start += BATCH) {
    const seeds = Array.from(
      { length: Math.min(BATCH, SEEDS - start) },
      (_, k) => first + start + k,
    );
    it(`seeds ${seeds[0]}–${seeds.at(-1)}`, async () => {
      const failed = tally.failures.length;
      for (const seed of seeds) await runSeed(seed, tally);
      console.log(
        `${start + seeds.length}/${SEEDS}: ${tally.tried} tried, ${tally.refused} refused, ${tally.hosts} hosts, ${tally.unpreviewed} unpreviewed, ${tally.failures.length} failed`,
      );
      expect(tally.failures.slice(failed)).toEqual([]);
    });
  }
});
