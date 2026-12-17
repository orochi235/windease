# Drop projection step 4: preview from the outcome — implementation plan

> **Unbuilt.** Written 2026-12-17 on Mike's "go" for step 4; nothing below is built yet. Delete this file once step 4
> is recorded as done in the [design](../specs/2026-12-16-drop-projection-design.md).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A container's drop preview is its ordinary layout run over the trial's outcome, so the preview shows what
the commit will leave, and the preview's tree projections and the `getDropPreview` hook are deleted.

**Architecture:** Step 3 already runs a trial of every hovered drop (`checkAccept`). This step caches that trial per
plan, hands its `TruthReader` to the hosts the drop touches, and makes the layout input builders read a `LayoutTree`
(the published store, or the outcome laid over it) instead of the store directly. A host with an outcome lays out its
container from the outcome. Ids the outcome has but the DOM lacks (a new wrapper, an unsplit survivor) are mapped onto
mounted elements. The cursor-dependent parts (ghost, insertion marker) stay per sample.

**Tech stack:** TypeScript, vitest (node and react projects), Playwright over Ladle, Biome.

**Reader:** an agent or Mike, fluent in windease's vocabulary (`docs/concepts.md`), not in this session. Read the
design's sections "The preview lays out the outcome" and "Caching and cost" first.

---

## Where things go

| File | Change | Responsibility |
|---|---|---|
| `src/dnd/DragEngine/accept/outcomes.ts` | create | Per-drag cache of trial outcomes and verdicts, keyed by plan and store version |
| `src/dnd/DragEngine/accept/check.ts` | modify | `checkAccept` reads and fills the cache |
| `src/layout-tree.ts` | create | `LayoutTree`: the reads layout input needs, over the published store or an outcome |
| `src/layout-node-adapter.ts` | modify, then shrink | Input builders take a `LayoutTree`; the preview projections are deleted |
| `src/container-host/outcome-preview.ts` | create | Lay out a container over an outcome and map outcome ids onto mounted ones |
| `src/container-host/compute.ts` | modify | Use the outcome when one touches this container; the fast path and departure projection go |
| `src/container-host/inputs.ts`, `state.ts`, `wire.ts` | modify | `setOutcome`, and removal of `departureAncestors` / `promotedPreviewChild` |
| `src/layout-types.ts`, `src/layout/grid/strategy.ts`, `src/layout/forward.ts`, `src/layout/warp.ts` | modify | Delete `getDropPreview` |
| `src/dnd/DragEngine/tree.ts` | modify | `landingPreviewFor` reads the landed order from the outcome |
| `src/react/useContainerLayout.ts` | modify | Pass the drag's outcome to the host |

`layout-node-adapter.ts` is 1,029 lines. The deletions take most of its preview code out; if what is left is still
past a few hundred lines, split `runStrategyWithOptions` and its helpers into `src/layout-run.ts` in task 6.

## Decisions this plan makes (Mike can overrule)

- **Only the destination side previews.** A host gets the outcome when its container is the plan's target, the hovered
  container, or an ancestor of the target up to the hovered one. The source's own container keeps showing the dragged
  pane until release, as today. Showing the gap at the source would be a visible behavior change nobody asked for.
- **The preview reads truth**, as the design says (divergence 10), not the throttled published tree.
- **A tear keeps today's preview** until step 6, which splits the tear trial in two.

---

### Task 1: Cache trial outcomes per plan

Accept and preview must read one trial. Today `checkAccept` runs a fresh trial on every hover sample.

**Files:**
- Create: `src/dnd/DragEngine/accept/outcomes.ts`
- Modify: `src/dnd/DragEngine/accept/check.ts`, `src/dnd/DragEngine/engine.ts`, `src/dnd/DragEngine/types.ts`
- Test: `src/dnd/DragEngine.outcomes.test.ts`

- [ ] **Step 1: Write the failing test.** A strategy's `land` hook counts trials: two samples that map to the same
  plan run one trial, and a store write between them runs another.

```ts
import { describe, expect, it } from 'vitest';
import { ContainerHost } from '../container-host/index.js';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { DragEngine } from './DragEngine/index.js';

const bounds = { x: 0, y: 0, z: 0, w: 200, h: 200 };

function scene() {
  const store = new Store();
  for (const id of ['zone', 'other'])
    store.registerNode(createNode({ id: asNodeId(id), container: { strategyId: 'counted', config: {} } }));
  store.registerNode(createNode({ id: asNodeId('pane'), parentId: asNodeId('other') }));
  store.showNode(asNodeId('pane'));
  let lands = 0;
  const counted = { ...stripStrategy, name: 'counted', land: ({ state }: { state: unknown }) => (lands++, state) };
  const host = new ContainerHost(store, asNodeId('zone'), new Map([['counted', counted as never]]));
  host.setViewport({ w: 200, h: 200 });
  const engine = new DragEngine(store, { getStrategy: () => counted as never });
  engine.addDropTarget(asNodeId('zone'), {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'insert', index: 0 }),
  });
  return { store, engine, host, lands: () => lands };
}

describe('trial outcomes', () => {
  it('runs one trial for samples that plan the same drop', () => {
    const { engine, host, lands } = scene();
    engine.tryBegin(asNodeId('pane'));
    engine.updateHoverByPoint(50, 50);
    const after = lands();
    engine.updateHoverByPoint(60, 50);
    expect(lands()).toBe(after);
    host.destroy();
  });

  it('runs a fresh trial once the store changes', () => {
    const { store, engine, host, lands } = scene();
    engine.tryBegin(asNodeId('pane'));
    engine.updateHoverByPoint(50, 50);
    const after = lands();
    store.patchPlacement(asNodeId('pane'), { tag: 1 });
    engine.updateHoverByPoint(60, 50);
    expect(lands()).toBeGreaterThan(after);
    host.destroy();
  });
});
```

- [ ] **Step 2: Run it.** `npx vitest run src/dnd/DragEngine.outcomes.test.ts`. Expected: the first test FAILS (each
  sample runs its own trial); the second passes.

- [ ] **Step 3: Write the cache.** The key is the plan's JSON with its kind, ids, index, cell, axis, edge and wrapper
  id; a tear plan is never cached (its input moves every sample). The store's version is `coreOf(store).version`,
  which `runTrial` leaves as it was and a commit moves on.

```ts
// src/dnd/DragEngine/accept/outcomes.ts
import type { Store } from '../../../store/index.js';
import { coreOf } from '../../../store/core.js';
import type { TrialOutcome } from '../../../store/trial.js';
import type { DropPlan } from '../commit/plan.js';

/** A trial of one plan and what the policies answered about it. */
export interface DropTrial {
  readonly outcome: TrialOutcome<boolean>;
  readonly plan: DropPlan;
}

/** The trials of one drag, reused while the plan and the store's version hold. */
export class DropTrials {
  #version = -1;
  readonly #byKey = new Map<string, DropTrial>();

  constructor(private readonly store: Store) {}

  /** The cached trial of `plan`, or `run`'s, kept unless the plan is a tear. */
  trialOf(plan: DropPlan, run: () => TrialOutcome<boolean>): DropTrial {
    const version = coreOf(this.store).version;
    if (version !== this.#version) {
      this.#byKey.clear();
      this.#version = version;
    }
    if (plan.kind === 'tear') return { outcome: run(), plan };
    const key = keyOf(plan);
    let trial = this.#byKey.get(key);
    if (!trial) {
      trial = { outcome: run(), plan };
      this.#byKey.set(key, trial);
    }
    return trial;
  }

  clear(): void {
    this.#byKey.clear();
    this.#version = -1;
  }
}

function keyOf(plan: DropPlan): string {
  return JSON.stringify(plan, (_key, value) => (value instanceof Map ? [...value] : value));
}
```

- [ ] **Step 4: Use it from `checkAccept`.** Add `readonly trials?: DropTrials` to `DropWorld` in
  `src/dnd/DragEngine/types.ts`. In `check.ts`, replace the `runTrial(world.store, () => applyDrop(...))` call with
  `(world.trials?.trialOf(plan, run) ?? { outcome: run() }).outcome`, where `run` is the existing trial call. Keep the
  `hostError` re-throw outside the cache (a throw is not cached). In `engine.ts`, construct one
  `new DropTrials(store)` beside `AcceptVerdicts`, put it on `this.world`, and call `trials.clear()` in `clear()`.

- [ ] **Step 5: Run the test and the dnd tests.** `npx vitest run src/dnd/DragEngine.outcomes.test.ts`, then
  `src/dnd/DragEngine.accept.test.ts`, `DragEngine.intent.test.ts`, `DragEngine.live-admission.test.ts`, one file at a
  time. Expected: all PASS.

- [ ] **Step 6: Mutation-check** the first test: make `trialOf` always call `run()`; it must fail. Restore.

- [ ] **Step 7: Commit.** `git commit -m "reuse a drop's trial while its plan and the store hold"`

---

### Task 2: Layout reads a `LayoutTree`

The layout input builders call `store.getNode`, `getPublishedChildren(store, …)` and `store.getPinnedIndex`. To lay
out an outcome they must read through an interface both the store and a `TruthReader` can fill. This task changes no
behavior.

**Files:**
- Create: `src/layout-tree.ts`
- Modify: `src/layout-node-adapter.ts` (`childToLayoutItem`, `projectLayoutChildren`, `projectContainerChildren`,
  `measuredPreviewSize`, `isLayoutStrip`, `hasLockedStripDescendant`, `runStrategyWithOptions`), `src/collapse.ts`
  (`resolveCollapse` and `resolveLiveCollapse` take the node read from the tree), and their callers
- Test: `src/layout-tree.test.ts`

- [ ] **Step 1: Write the type and its two makers.**

```ts
// src/layout-tree.ts
import type { Node, NodeId } from './node.js';
import type { Store } from './store/index.js';
import type { TruthReader } from './store/trial.js';
import { getPublishedChildren } from './layout-node-adapter.js';

/**
 * The tree a layout is computed from: the store as published, or a trial's
 * outcome laid over it. `store` stays for what the tree does not hold: the
 * collapse policy, mounted hosts, and suspended locks.
 */
export interface LayoutTree {
  readonly store: Store;
  getNode(id: NodeId): Node | undefined;
  getChildren(parentId: NodeId): readonly Node[];
  getPinnedIndex(id: NodeId): number | null;
}

/** The store as its subscribers last saw it. */
export function publishedTree(store: Store): LayoutTree {
  return {
    store,
    getNode: (id) => store.getNode(id),
    getChildren: (id) => getPublishedChildren(store, id),
    getPinnedIndex: (id) => store.getPinnedIndex(id),
  };
}

/** The store as a trial left it. */
export function outcomeTree(store: Store, reader: TruthReader): LayoutTree {
  return {
    store,
    getNode: (id) => reader.getNode(id),
    getChildren: (id) => reader.getChildren(id),
    getPinnedIndex: (id) => reader.getPinnedIndex(id),
  };
}
```

`getPublishedChildren` moves into `layout-tree.ts` if importing it from the adapter makes a cycle; the adapter then
imports it from here.

- [ ] **Step 2: Write the test.** It pins the one thing the type promises: an outcome tree answers as the store will
  after the commit.

```ts
// src/layout-tree.test.ts
import { expect, it } from 'vitest';
import { asNodeId, createNode, Store } from './index.js';
import { outcomeTree, publishedTree } from './layout-tree.js';
import { runTrial } from './store/trial.js';

it('reads an outcome as the store reads after the same operation', () => {
  const store = new Store();
  const [z, y, a] = ['z', 'y', 'a'].map(asNodeId);
  for (const id of [z, y]) store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: a, parentId: y }));
  store.showNode(a);
  const trial = runTrial(store, () => store.moveNode(a, z, 0));
  const tree = outcomeTree(store, trial.reader);
  store.moveNode(a, z, 0);
  const after = publishedTree(store);
  for (const id of [z, y])
    expect(tree.getChildren(id).map((n) => n.id)).toEqual(after.getChildren(id).map((n) => n.id));
});
```

Run: `npx vitest run src/layout-tree.test.ts`. Expected: PASS once step 1 is in (`publishedTree` reads the published
tree, which `moveNode` outside a transaction publishes on a microtask; if it fails for that reason, `await` a
microtask before reading `after`).

- [ ] **Step 3: Thread `LayoutTree` through the builders.** Each builder's first parameter `store: Store` becomes
  `tree: LayoutTree`. Inside, `store.getNode(x)` → `tree.getNode(x)`, `getPublishedChildren(store, x)` →
  `tree.getChildren(x)`, `store.getPinnedIndex(x)` → `tree.getPinnedIndex(x)`, and any other store use (`focusHost`,
  `coreOf(...).locksSuspended`, `collapsePolicy`) → `tree.store`. `resolveCollapseFor` already takes a node read; pass
  `tree.getNode`. Callers that hold a store wrap it once: `publishedTree(store)`. `runStrategyForContainer` keeps its
  public `store` parameter and wraps it.

- [ ] **Step 4: Run the layout and host tests** one file at a time: `src/layout-node-adapter*.test.ts`,
  `src/container-host*.test.ts`, `src/collapse*.test.ts`. Expected: PASS, unchanged.

- [ ] **Step 5: Run lint, typecheck and the unit suite on the fleet.**
  `onto do --task drop-step4-tree --kind test --expect 5m --about "step 4 task 2: LayoutTree refactor" -- sh -c 'npm run lint && npm run typecheck && npx vitest run'`.
  Expected: all pass; this task changed no behavior.

- [ ] **Step 6: Commit.** `git commit -m "read layout input through a LayoutTree"`

---

### Task 3: Lay out a container over an outcome

The core function the host will call. Pure: no DOM, testable headless.

**Files:**
- Create: `src/container-host/outcome-preview.ts`
- Test: `src/container-host/outcome-preview.test.ts`

- [ ] **Step 1: Write the failing test.** The invariant: laying out the target over the trial's outcome gives the
  placements the same layout gives after the commit. Cover an insert among pinned siblings (pin settling was "written
  six ways"), and an insert whose departure unsplits the source's group into the target.

```ts
// src/container-host/outcome-preview.test.ts
import { describe, expect, it } from 'vitest';
import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { outcomeTree, publishedTree } from '../layout-tree.js';
import { runTrial } from '../store/trial.js';
import { layoutOutcome } from './outcome-preview.js';

const viewport = { w: 400, h: 100 };
const registry = new Map([['strip', stripStrategy as never]]);
const world = (store: Store) => ({
  store,
  getStrategy: (id: string) => registry.get(id),
  newStackConfig: undefined,
  orderControlFor: () => undefined,
});

function pinned() {
  const store = new Store();
  const [z, o] = ['z', 'o'].map(asNodeId);
  for (const id of [z, o]) store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  store.setAllowsPinning(z, true);
  for (const id of ['a', 'b', 'c']) {
    store.registerNode(createNode({ id: asNodeId(id), parentId: z }));
    store.showNode(asNodeId(id));
  }
  store.setPinned(asNodeId('b'), 1);
  store.registerNode(createNode({ id: asNodeId('p'), parentId: o }));
  store.showNode(asNodeId('p'));
  return { store, z };
}

describe('layoutOutcome', () => {
  it('places an insert among pins where the commit leaves it', async () => {
    const { store, z } = pinned();
    const plan = { kind: 'insert', draggingId: asNodeId('p'), targetId: z, index: 1, clearCell: false } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, { admits: () => true }));
    const preview = layoutOutcome(outcomeTree(store, trial.reader), z, viewport, registry);
    applyDrop(world(store), plan, { admits: () => true });
    await Promise.resolve();
    const after = layoutOutcome(publishedTree(store), z, viewport, registry);
    expect([...preview.placements]).toEqual([...after.placements]);
  });
});
```

Add a second case in the same `describe` for the unsplit: `z ▸ [g ▸ [p, s]]` with `g` set `autoUnsplit`, dropping `p`
into another container `o`; lay out `z` over the outcome and after the commit, and compare. Write it in the shape of
the first case.

- [ ] **Step 2: Run it.** `npx vitest run src/container-host/outcome-preview.test.ts`. Expected: FAIL,
  `layoutOutcome` is not defined.

- [ ] **Step 3: Write `layoutOutcome`.** It is `runStrategyWithOptions` with no preview: after task 2, the ordinary
  path over an outcome tree is the post-drop layout.

```ts
// src/container-host/outcome-preview.ts
import type { LayoutResult, LayoutStrategy, Size } from '../layout-types.js';
import { runStrategyWithOptions } from '../layout-node-adapter.js';
import type { LayoutTree } from '../layout-tree.js';
import type { NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';

/** Lay out `parentId` as `tree` holds it: the post-drop layout when `tree` is a trial's outcome. */
export function layoutOutcome(
  tree: LayoutTree,
  parentId: NodeId,
  viewport: Size,
  registry: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>,
  natural?: ReadonlyMap<string, Size>,
  includeChild?: (node: import('../node.js').Node) => boolean,
): LayoutResult<NodeId, unknown> {
  const container = tree.getNode(parentId)?.container;
  const strategy = container && registry.get(container.strategyId);
  if (!container || !strategy) return { placements: new Map(), affordances: [] };
  const state = container.state ?? strategy.initialState?.([], strategyOptions(container.config));
  return runStrategyWithOptions(
    tree, parentId, viewport, strategy, state, strategyOptions(container.config),
    undefined, natural, undefined, undefined, undefined, includeChild,
  );
}
```

`initialState` takes the items; if a strategy needs them, build them with `projectLayoutChildren(tree, …)` first, as
`compute.ts` does.

- [ ] **Step 4: Run it.** Expected: PASS.

- [ ] **Step 5: Commit.** `git commit -m "lay out a container over a drop's trial outcome"`

---

### Task 4: Map outcome ids onto mounted elements

The outcome holds ids the DOM doesn't have yet: a new stack or split wrapper, and an unsplit survivor that is still
rendered inside its group. A host can only place elements it renders.

**Files:**
- Modify: `src/container-host/outcome-preview.ts`
- Test: `src/container-host/outcome-preview.test.ts`

- [ ] **Step 1: Write the failing test.** A split preview places the onto-child and the source where the commit puts
  them, in the target's coordinates.

```ts
it('places a split wrapper’s panes where the commit puts them', async () => {
  const store = new Store();
  const [z, o, a, p] = ['z', 'o', 'a', 'p'].map(asNodeId);
  for (const id of [z, o]) store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: a, parentId: z }));
  store.registerNode(createNode({ id: p, parentId: o }));
  for (const id of [a, p]) store.showNode(id);
  const plan = {
    kind: 'split', draggingId: p, parentId: z, ontoId: a, wrapperId: asNodeId('w'),
    axis: 'x', edge: 'start', config: undefined,
  } as const;
  const trial = runTrial(store, () => applyDrop(world(store), plan as never, { admits: () => true }));
  const preview = previewPlacements(store, trial, z, viewport, registry);
  applyDrop(world(store), plan as never, { admits: () => true });
  await Promise.resolve();
  const outer = layoutOutcome(publishedTree(store), z, viewport, registry).placements.get(asNodeId('w'))!;
  const inner = layoutOutcome(publishedTree(store), asNodeId('w'), { w: outer.w, h: outer.h }, registry).placements;
  for (const id of [a, p]) {
    const rect = inner.get(id)!;
    expect(preview.get(id)).toMatchObject({ x: outer.x + rect.x, y: outer.y + rect.y, w: rect.w, h: rect.h });
  }
});
```

Read `DropPlan`'s split shape in `src/dnd/DragEngine/commit/plan.ts` and match its field names before running; the
literal above follows that file as of `2408950b`.

- [ ] **Step 2: Run it.** Expected: FAIL, `previewPlacements` is not defined.

- [ ] **Step 3: Write `previewPlacements`.** Lay out the target over the outcome; then, for each placed id:
  - **in `trial.touched` and absent from the store** (a new wrapper): lay out its children over the outcome inside its
    rect, with its own strategy from the registry, and emit their rects offset by the wrapper's origin; recurse for a
    wrapper inside a wrapper;
  - **a survivor whose group dissolved** (in the store its parent is a group the outcome removed): emit the rect under
    the group's id, the element the host renders;
  - otherwise emit it as it is.

```ts
export function previewPlacements(
  store: Store,
  trial: Pick<TrialOutcome<unknown>, 'reader' | 'touched'>,
  parentId: NodeId,
  viewport: Size,
  registry: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>,
  natural?: ReadonlyMap<string, Size>,
): Map<NodeId, PlacedRect> {
  const tree = outcomeTree(store, trial.reader);
  const out = new Map<NodeId, PlacedRect>();
  const place = (id: NodeId, rect: PlacedRect) => {
    if (trial.touched.has(id) && !store.getNodeTruth(id)) {
      const inner = layoutOutcome(tree, id, { w: rect.w, h: rect.h }, registry, natural).placements;
      for (const [child, r] of inner) place(child, { ...r, x: rect.x + r.x, y: rect.y + r.y });
      return;
    }
    const mounted = store.getParentTruth(id);
    const dissolved = mounted && mounted.id !== parentId && !trial.reader.getNode(mounted.id);
    out.set(dissolved ? mounted.id : id, rect);
  };
  const { placements } = layoutOutcome(tree, parentId, viewport, registry, natural);
  for (const [id, rect] of placements) place(id, rect);
  return out;
}
```

- [ ] **Step 4: Run it**, plus the two task 3 cases. Expected: PASS.

- [ ] **Step 5: Add the stack case.** Same shape as step 1 with `kind: 'stack'`: the active tab gets the wrapper's
  body rect after the header, as the stack strategy lays it out after the commit. Run; expected PASS.

- [ ] **Step 6: Commit.** `git commit -m "map a preview's wrapper and survivor onto mounted panes"`

---

### Task 5: Hosts preview from the outcome

**Files:**
- Modify: `src/layout-types.ts` (`LayoutPreview` gains `/** @internal */ outcome?`), `src/dnd/DragEngine/targets.ts`
  and `engine.ts` (put the hover's cached trial on the preview), `src/container-host/compute.ts`,
  `src/container-host/inputs.ts`, `state.ts`, `wire.ts`
- Test: one new scenario per defect this closes, in `src/container-host/outcome-preview.test.ts`

- [ ] **Step 1: Write the four defect scenarios as failing tests**, each through a mounted `ContainerHost` with
  `setPreview`, asserting the host's `layout()` equals the post-commit layout:
  - container-host_1 **D103**: a collapse policy that reads the child order; the preview's collapse extents follow the
    order after the drop.
  - **D112**: a stack destination with `show: 'dropped'`; the preview shows the arriving pane active.
  - **D113**: an arriving empty pane sized from the destination's state after the arrival.
  - **D115**: an `includeChild` that reads `placement.cell`, with a cell drop that changes it; the preview filters on
    the cell the drop writes.

  Read each defect's scenario with
  `python3 -c "import json;d=json.load(open('$HOME/.local/state/skulkr/windease/scour/container-host_1/ledger.json'));print([x for x in (d.get('defects',d) if isinstance(d,dict) else d) if isinstance(x,dict) and x.get('id')=='D103'])"`
  and build that tree. Run: each FAILS on the current `compute`.

- [ ] **Step 2: Carry the outcome.** In `targets.ts`, where the hover's `LayoutPreview` is built, attach
  `outcome: { reader, touched, targetId, hoveredId }` from the trial `checkAccept` just cached (`world.trials`). Only
  for a non-tear plan.

- [ ] **Step 3: Use it in `compute`.** At the top of the preview branch: when `s.preview?.outcome` exists and its
  `targetId` is `s.parentId`, or `s.parentId` lies on the path from the target up to `hoveredId`, build the layout
  from `previewPlacements` (task 4) and return it with `isPreview: true`, keeping `affordances` filtered by `permitted`.
  Pass `preview.cursor`, `insertId` and the landed `insertIndex` (the dragged id's index among the outcome's visible
  children) to the strategy as `input.preview`, so the ghost and marker still draw.

- [ ] **Step 4: Run the four scenarios and the host tests** one file at a time. Expected: PASS.

- [ ] **Step 5: Commit.** `git commit -m "preview a drop by laying out its trial outcome"`

---

### Task 6: Delete the preview projections

**Files:** `src/layout-node-adapter.ts`, `src/container-host/compute.ts`, `inputs.ts`, `state.ts`, `wire.ts`,
`src/dnd/DragEngine/tree.ts`, `src/drop-departure.ts`, `src/layout/page.ts`, `src/collapse.ts`

- [ ] **Step 1: Delete, one at a time, running the host and layout tests after each:**
  - `projectDropChildren`, `projectedInsertOrder`, `previewIncomingPin`, `previewDepartureOptions`,
    `previewSelection`, `splitDissolvesTarget`, `isAvailablePreview`, `splitPreviewItems`, `withLandedPin`,
    `mapValuesChanged` and the second baseline layout in `runStrategyWithOptions`
  - `previewCollapseItems` (`inputs.ts` calls it; replace with the outcome's items)
  - `compute`'s fast path, `departure`, `changesChildren`, `promotedPreviewChild`, `departureAncestors` and their
    readers in `wire.ts`
  - `insertionDissolvesTarget` (no caller left), `projectedArrivalPage`'s preview call in `layout-node-adapter.ts`,
    `collapseProjection` if nothing calls it
  - `landingPreviewFor`'s `insertOrder`: read the landed order from the outcome (`reader.getChildren(targetId)`)

  `projectDeparture` and `floatWrapProjection` stay if the tear path still calls them (step 6 deletes those).

- [ ] **Step 2: Confirm they are gone.**
  `grep -rn "projectDropChildren\|projectedInsertOrder\|previewIncomingPin\|previewDepartureOptions\|splitDissolvesTarget\|insertionDissolvesTarget\|previewCollapseItems" src`
  Expected: no output.

- [ ] **Step 3: Split the adapter if it is still long.** `wc -l src/layout-node-adapter.ts`; past ~400 lines, move
  `runStrategyForContainer`, `runStrategyWithOptions` and the split helpers into `src/layout-run.ts`.

- [ ] **Step 4: Lint, typecheck and the unit suite on the fleet** (the command in task 2, step 5, with
  `--task drop-step4-delete`). Expected: pass. A failing test that pins a projection's old answer is updated to the
  post-commit answer, as step 3 did; one that pins a real behavior is a bug in tasks 3–5.

- [ ] **Step 5: Commit.** `git commit -m "delete the drop preview's tree projections"`

---

### Task 7: Delete `getDropPreview`

**Files:** `src/layout-types.ts:719` and the doc at `:349` and `:455`, `src/layout/grid/strategy.ts:108`,
`src/layout/forward.ts:382-430`, `src/layout/warp.ts:1638`, their tests, `README.md`, `CHANGELOG.md`

- [ ] **Step 1: Measure first.** The fast path exists for speed on large grids. Write
  `src/container-host/preview.bench.ts` laying out a 200-item grid preview through the fast path and through
  `layoutOutcome`, 3,000 samples each, one record per run to disk, and run it on the fleet:
  `onto do --task drop-step4-preview-bench --kind bench --quiet --max-cores 1 --expect 5m -- npx vitest bench --run --project 'node (bench)' src/container-host/preview.bench.ts`
  (the form `src/store/trial.bench.ts` uses; copy its write-every-run-to-disk shape).
  The outcome layout runs once per plan change (task 1's cache), not per sample: compare one outcome layout against
  one fast-path call. Record both p95s in the design. Over 2 ms p95, stop and ask Mike before deleting.

- [ ] **Step 2: Delete the hook** from `LayoutStrategy` and each implementation; delete the tests that only exercised
  it; keep any test of what the grid shows, retargeted at the ordinary preview.

- [ ] **Step 3: Document the break.** A 3.0.0 CHANGELOG bullet under "Breaking changes" and a row in README's
  "3.0.0 — accept policies see the drop's result" table: "`getDropPreview` on a custom strategy | Removed; the preview
  is the strategy's ordinary `layout` over the tree the drop leaves."

- [ ] **Step 4: Fleet suite** as before (`--task drop-step4-hook`). Expected: pass.

- [ ] **Step 5: Commit.** `git commit -m "remove getDropPreview: previews are the ordinary layout of the outcome"`

---

### Task 8: Browser coverage and the exotic check

**Files:** `e2e/split.spec.ts` or `e2e/declarative-drop.spec.ts`, `src/dnd/drop-outcome.exotic.test.ts`

- [ ] **Step 1: An operable story check.** In `e2e/split.spec.ts`, hover a split drop without releasing, read the
  previewed panes' boxes, release, and assert the boxes after the drop equal the previewed ones (within 1 px). Use the
  story that file already drives. Run it on the fleet with `--gui`:
  `onto do --task drop-step4-e2e --kind test --gui --expect 5m -- npx playwright test e2e/split.spec.ts --project chromium`.

- [ ] **Step 2: The exotic check** from the design: random trees, random drops; for each, the trial's outcome equals
  the store after the commit, and `previewPlacements` equals the post-commit layout. The `*.exotic.test.ts` name keeps
  it out of routine runs. Run it once on the fleet with `WINDEASE_EXOTIC=1` and fix what it finds.

- [ ] **Step 3: Commit.** `git commit -m "check previews against the committed layout, in a story and an exotic sweep"`

---

### Task 9: Land and record

- [ ] Full `onto test` on the branch; every test seen passing first, per `~/.claude/FLEET.md`.
- [ ] Record step 4 as done in the design, with the benchmark numbers and what was decided while building.
- [ ] Re-rule container-host_1 D103, D112, D113, D115 `fixed --in <commit>`:
  `node ~/src/skulkr/bin/skulkr.mjs scour --config .skulkr/config.mjs rule container-host_1 D103 fixed --why "…" --in <sha>`.
- [ ] Update `docs/HANDOFF.md`; delete this plan.
