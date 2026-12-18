# One prediction of a drop, made by the commit itself

**Status: approved** (2026-12-16); the build is done (2026-12-18). It ships in 3.0.0.

For Mike, and for whoever plans and builds it. It answers how a drop's preview, its accept check, and its commit
stop disagreeing: they all read one outcome, produced by running the commit in a transaction that is rolled back.

## The problem

Five places work out what a drop will do: hit-testing and the landing seam, the accept check, the preview, the
collapse policy's `drag.accepts`, and the commit. Only the commit runs the store's operations. The others each
re-derive the outcome from the tree as it is now: which group auto-prunes, which survivor an unsplit lifts, where pins
settle, which page an arrival lands on, the float slot of a new wrapper, and the state a wrap writes. About twenty
functions do this, and a reading of the code (2026-12-16) found sixteen places where they disagree. Some examples:

- A plain insert that dissolves its destination is accepted, but the preview refuses to show it
  (`check.ts:58` against `layout-node-adapter.ts:430`).
- A split onto a child of the hovered container is accepted, and shows no laid-out preview (`check.ts:49-56` against
  `layout-node-adapter.ts:420`).
- `canAccept` gets the state before the wrap, but the commit rewrites the floating parent's state (`tear.ts:731-745`).
- Unsplit promotion copies the group's placement, while `unsplitNode` strips `pinned`, rewrites the float record and
  sets `preferredSize` (`drop-departure.ts:71-80` against `split.ts:1110-1143`).
- Pin settling is written six ways.
- A controlled insert and a same-parent cell drop skip the commit-time check (`drop.ts:110,133`).

In the skulkr defect registry, 554 of 3,197 open library defects (17.3%) match this pattern by keyword
(`scripts/defect-patterns/drop-projection.py`, run 2026-12-16). On a sample of 19 matches, about half were this
divergence; the rest were coordinate or visibility bugs that matched the words. So about 9% of library defects are
the target. Today's rulings added more: dnd_1 D223, D245, and D240; core.containers D69; core.split-snapshot D109;
container-host_1 D103.

Store transactions (3.0.0) made the fix possible. `mutate` journals every write by key and undoes them all on a throw
(`src/store/transaction.ts`), so the commit can be run and then taken back.

## Goals

- **One answer.** Accept, preview, and commit read the same outcome, made by the same code.
- **Policies see the tree they are asked about.** An accept policy reads the tree after the drop: the wrapper
  exists, the departure has settled, and the page is assigned.
- **The pointer stays fast.** A trial runs when the planned drop changes, not on every pointer sample.
- **The projections are deleted, not kept beside the trial.**

## Non-goals

- **One answer to whether a pane is showing.** That is the second pattern (`TODO.md`). The trial's outcome is an
  input to it, not a replacement for it.
- **Focus succession outside a drop.** Hide and unregister keep `projectedFocusPromotion` until the second pattern
  is designed.
- **Hit-testing and coordinate mapping.** These choose the plan; they don't predict its outcome.

## The design

### A drop is a plan, applied by one function

`planDrop(world, draggingId, hover)` turns a hover into a `DropPlan`: plain data naming the operation and its
arguments. The kinds are insert, cell, stack, split, tear, and dock, plus controlled versions of insert and cell.
The plan holds everything the commit used to decide while running:
- the order index from `orderIndexFor`
- the target a redirected split moves to
- the wrapper id
- the tear inputs from `tearInputAt`

`applyDrop(world, plan, admit)` carries a plan out in one `mutate`. It checks admission inside that transaction, so every
kind is checked the same way, the controlled and cell paths included. A refusal comes before any write, and a
store error rolls the whole drop back. `commitDrop` becomes `applyDrop(world, planDrop(...), admit)`. Keyboard transfer (`move.ts`) plans and applies the same
way.

**The wrapper id is made once per plan.** Today `readWrapperId` calls the host's `makeStackId` or `makeSplitId`
during hover, while the commit makes its own id. The plan makes the id when the plan is built, and the trial and the
commit both use it.

### A trial runs the plan and takes it back

`trialDrop(store, plan)` runs `applyDrop` inside `mutate` in trial mode. It reads the outcome, then throws a sentinel
so the journal rolls everything back. Trial mode changes four things:

| What | Normally | In a trial |
|---|---|---|
| Change channel (`changed`, `undone`) | Hosts mark caches stale, and drop them on undo | Not called. No host cache is touched, so a rollback costs no relayout |
| Event queue and publisher | Delivered on commit | Discarded with the transaction, as on any throw |
| Microtasks (`markPopulating`) | Queued | Not queued |
| Module caches (`lastFloat`, `floatWrapLayouts`, float-host state) | Written directly | Written through `journal.note`, which already takes any object as its group, so they roll back too |

Participants (`land`, `depart`, `raisedIn`) run in a trial as they do in a commit. They already write through the
store, so their writes are journaled. A participant that keeps host-local state has to journal it the same way. The
build makes a list of those participants and fixes each one.

**The outcome** is read before the rollback. The journal knows every key written, so the trial copies just those
records: the nodes, child orders, container states, and placements the drop touched. Read through the store, this
copy (`DropOutcome.reader`) answers every tree query as the store will after the commit. Untouched nodes fall
through to the store. The outcome also holds:
- the focused id
- the `ChildOrderChange` a controlled parent would receive
- the wrapper id
- the refusal, if the trial threw something other than the sentinel

For a controlled parent, `applyDrop` computes the `ChildOrderChange` and, in a trial, doesn't call the host.

### Accept runs inside the trial

`checkAccept` becomes: run the trial, and while the store is in its post-drop state, ask the policies. That means
`strategy.canAccept`, `config.accepts`, and the target's `acceptPolicy`, each through `askPolicy`, which already
refuses a write. A policy then reads the real post-drop tree through the same `getNode` and `getChildren` it uses
today. The wrapper exists, the departure has settled, the arrival page is assigned, and the state the wrap rewrote is
in place.

`AcceptContext` keeps its shape. Its `items`, `parent`, and `options` now come from the post-drop tree, with
`options` taken from `strategyOptions` as layout does. This fixes the divergences in derived locks, options, wrap
state, and the wrapper being missing from `getNode`.

This deletes:
- `prospectiveItems` and `projectedWrapItems` (`accept/prospective.ts`)
- `checkIntent`'s copies of the store's guards
- `insertionDissolvesTarget`
- `projectedArrivalPage`
- the accept roles of `floatPlacementFor`, `floatWrapProjection`, and `projectDeparture` / `projectPromotion`

### The preview lays out the outcome

A host computes its preview by running its ordinary layout over `outcome.reader` in place of the store. It uses the
same `runStrategyWithOptions`, natural sizes, `includeChild`, and collapse as the layout after the drop. The
cursor-dependent parts (the ghost, an insertion marker at the pointer) stay per sample. The tree and its layout are
per plan.

This deletes the preview's tree projections in `layout-node-adapter.ts`:
- `projectDropChildren`
- `projectedInsertOrder`
- `previewIncomingPin`
- `previewDepartureOptions`
- `splitDissolvesTarget`
- the second baseline layout

`landingPreviewFor`'s `insertOrder` comes from the outcome. The preview reads truth, as the commit does, so under a
throttle it can show children a subscriber hasn't been given yet. That is the right answer for "what will this drop
do" (divergence 10).

### Tear

A tear's plan includes the float point, which changes every sample, so each sample runs its own trial, uncached.
(Mike, 2026-12-18, dropping this design's cache of the tear's structure. A tear trial measured 94 µs at p95 in a
500-node tree against the 1 ms budget, and a cached structure would have to be written back into the store on every
sample for the policies to read.) `floatNode` calls `float.place` once, on the tree after the departure settles.

`tearSizeReader` reads the torn tab's rect from the mounted source host's last layout (the dnd_1 D240 ruling), and
falls back to a layout only when no host is mounted.

### Caching and cost

A trial's result is cached on the plan's key and the store's truth version, a counter `mutate` bumps on every commit.
The key is: dragged id, kind, target, index or cell or page, onto-child, side, and wrapper id. Pointer samples that
map to the same plan reuse the outcome, so a trial runs when the seam, target, or kind changes. That is a handful of
times a second at most, not once a frame. `drag.accepts` in the collapse policy reads the same cache, which turns its
per-emit `checkAccept` for each empty container into one trial per container per version.

The rule "`canAccept` is O(items)" still binds the strategy hook. The trial costs as much as the operation itself:
O(touched subtree) writes and their undo.

**A benchmark decides whether this ships as designed.** Before step 2 of the build, measure a trial of `moveNode`,
`stackNodes`, and `splitInto` (with prune and unsplit) on a tree of 50 nodes and one of 500. The budget is 1 ms at
p95 for the 500-node trial on the fleet's slowest node, which leaves most of a 16 ms frame for layout and paint. Over
budget, the trial runs on release and on plan change only after the pointer rests for one frame. That changes when
the preview updates, not what it shows.

**Measured 2026-12-17, within budget:** p95 of 154 µs for the slowest case, a 500-node `moveNode` that unsplits its
group. The 500-node `stackNodes` and `splitInto` with a prune came in at 94 and 98 µs, and every 50-node case under
41 µs (`src/store/trial.bench.ts`, 3,000 samples per case, one core on teitou, node 26). That run was on teitou, not
keiei, the slowest node, because keiei was refusing jobs for memory pressure. Even if keiei is several times slower,
the result stays under the 1 ms budget, so a trial runs on every plan change, as designed.

**The preview, measured 2026-12-17, within its 2 ms budget:** on a 200-item grid, an insert's plan change (its trial
and `previewLayout` over it) came in at 268 µs p95, and a sample that keeps the plan (the layout of the cached trial)
at 210 µs, against 159 µs for the `getDropPreview` fast path this replaced (`src/container-host/preview.bench.ts`,
3,000 interleaved samples per case, one core on teitou, node 26). So the hook was deleted.
The fast-path case was measured at `00eb70fb` and removed from the bench with the hook.

## Build order

Each step lands green on its own and deletes what it replaces.

1. **Done (2026-12-17).** `runTrial` in `src/store/trial.ts` runs an operation in trial mode, reads a `TruthReader`
   (records the journal says were written, laid over the store, plus machine states), and takes it back. The store
   counts writes to truth in `StoreCore.version`. The participants (`land`, `depart`, `raised`) and the store's module
   caches already wrote through the journal, so none needed changing. `floatWrapLayouts` is written during hover,
   not by a commit, and step 6 deletes it.
2. **Done (2026-12-17).** `planDrop` (`src/dnd/DragEngine/commit/plan.ts`) decides the drop, naming its wrapper
   ids, and `applyDrop` (`apply.ts`) runs it in one `mutate`, asking an `admit` callback inside it before any write.
   `commitDrop` and `applyMove` both go through them. `applyDrop` takes the strategy lookup and an `admit` callback
   as well as the store, since docking reads the host's strategies and keyboard transfer admits by its own policy
   check. No behavior changed: the controlled insert and the same-parent cell drop already got the commit-time check
   (`8145b643`, `ff53fd10`), which landed as this design was written.
3. **Done (2026-12-17).** `checkAccept` (`src/dnd/DragEngine/accept/check.ts`) runs the source and target checks on
   the tree before the drop, then a trial of `applyDrop`, asking the policies about the tree it leaves.
   `accept/prospective.ts` and `floatPlacementFor` are deleted, and accept no longer calls `insertionDissolvesTarget`
   or `projectedArrivalPage`; the preview still does, until step 4. Decided while building: a
   host's throw inside the trial is re-thrown, not read as a refusal; a drop that unsplits its target is asked of the
   hovered ancestor; a trial may run inside `askPolicy`, since it writes nothing; and `drag.accepts`, asked inside a
   trial, answers from `AcceptVerdicts` (`accept/verdicts.ts`), which fills a missing answer after the trial and
   checks again. Strategies' `land` now runs during hover trials too.
4. **Done (2026-12-17).** A destination host previews a drop by laying out its trial outcome
   (`src/container-host/outcome-preview.ts`, `2a617f3d`), reading layout input through a `LayoutTree` that is either
   the store or a trial's reader. A drop's trial is cached per plan and reused while the plan and the store hold. The
   tree projections in `layout-node-adapter.ts` and the `getDropPreview` hook are deleted, from `LayoutStrategy` and
   every built-in strategy. Cost is under "Caching and cost". Checked by preview-equals-commit assertions in
   `e2e/drop-on-edge.spec.ts` and `e2e/drag.spec.ts`, and by `src/dnd/drop-outcome.exotic.test.ts` (2,000 random
   drops, none failing).
   - **A preview set by hand runs its own trial** (Mike, 2026-12-17, asked whether a preview set with no windease
     drag should still show the drop). `ContainerHost.setPreview`, `useContainerLayout`'s `preview`, and
     `runStrategyForContainer` plan the named drop and lay out its trial without asking accept policies.
     `runStrategyForContainer` gained an optional trailing `registry` argument. Story `HandPreview`, spec
     `e2e/hand-preview.spec.ts`.
   - Decided while building, open to Mike's overrule: a refused hover reports the seam it asked for, with no landing
     trial; accept policies for an insert run while the hover candidate is computed, and their answer is cached;
     `previewLayout`'s split guard keeps its `SPLIT_STRATEGY_ID` test, because a stack lists its inactive tabs as
     unplaced; and `reorder` keeps its public meaning, true only for a move within the container.
   - The source's container doesn't preview the gap a departing pane leaves, since only the
     destination previews. Trial records expose machine states from the proposed outcome to collapse
     policies and child filters.
5. **Done (2026-12-18). Strict split fit from the finished split.** The fit check runs at the end of the split's own
   transaction, and a refusal rolls it back, so it needs no trial, and a collapse policy that reads the live store sees
   the real wrapper. This deleted `proposedPane` and the wrappers built by hand.
6. **Done (2026-12-18). Tear, placed once.** `floatNode` evaluates the float after the departure settles, and the torn
   size comes from the mounted host. No structure cache (see "Tear"). A pane whose arrival dissolves its destination is
   left where it settled, unplaced.
7. **Done (2026-12-18). Collapse `drag.accepts` through the cache.** Step 4 had built it; a test now pins that
   samples after the first ask the empty containers nothing. The first asks up to three times each, since each answer
   reads the others.

**The check that it worked:**
- An exotic test (`*exotic*.test.ts`, on demand) makes random drops on random trees and asserts that the trial's
  outcome equals the commit's resulting store, and that a preview's placements equal the layout after the commit.
- Each of the sixteen divergences gets a permanent scenario test through the public drag API, since each one is a
  case a user can hit.
- Re-run `scripts/defect-patterns/drop-projection.py` once the areas have delved the new code.

## Decisions (Mike, 2026-12-16)

- **It ships in 3.0.0.** The release is held so everything goes out at once.
- **The `getDropPreview` hook is removed** from `LayoutStrategy`. Previews have one source.
- **Queued fixes in code this design deletes are not made.** They were ruled `fixed`, pointing at this design. Each
  scenario below is a test the build must pass, in the step that deletes its code.

| Defect | Step | Scenario |
|---|---|---|
| dnd_1 D223 | 3 | Float-wrapper admission gives the strategy the replacement slot with stale strategy state |
| dnd_1 D245 | 6 | Tear admission gives the float hook the torn tab's neighbors from before it leaves |
| dnd_1 D240 | 6 | Tear admission runs the source strategy's full layout during hover on a size-cache miss |
| dnd_1 D248 | 6 | Tear sizing counts tabs the mounted stack filters out |
| container-host_1 D103 | 4 | Fast previews compute collapse extents from the order before the drop |
| container-host_1 D112 | 4 | Fast previews skip the active-item config the drop applies to arriving panes |
| container-host_1 D113 | 4 | An arriving empty pane is sized from the destination's state before the arrival |
| container-host_1 D115 | 4 | Previews apply the destination filter to the source's placement from before the drop |
| core.split-snapshot D109 | 5 | Strict admission gives collapse policies an incomplete view of the new wrapper |
| core.containers D69 | 3 | A pane promoted by a departure is measured with its preferred size from before promotion |

The rulings pause the delves of container-host_1, core.split-snapshot, and core.containers: a spot defect ruled
fixed holds its area until the fix is in `main`. When the build lands, re-rule each one `fixed --in <the commit>`.
