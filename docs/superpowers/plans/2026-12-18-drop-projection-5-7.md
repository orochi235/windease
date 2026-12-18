# Drop projection steps 5–7 implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tears and strict splits are judged by the commit itself, run as a trial, and the last projections of them are deleted.

**Architecture:** `floatNode` places the pane once, after the departure has settled, instead of twice against a projected tree. The torn size comes from the mounted source host's layout. Strict split fit lays out the trial's outcome, so `proposedPane` and the hand-built wrapper go.

**Tech Stack:** TypeScript, vitest, biome; gates on the onto fleet.

**Spec:** [`2026-12-16-drop-projection-design.md`](../specs/2026-12-16-drop-projection-design.md), build order steps 5–7.

## Global Constraints

- No new export from `src/index.ts`. The core stays free of DOM. Diagnostics go through `trace`.
- Budget: 1 ms at p95 for a 500-node trial.
- One test file runs here; more, or the suite, on the fleet. Never run `biome check` over all of `src` here: format only the changed files.
- scour lands fixes in these files hourly. Find code by symbol, and merge `main` before each task.
- 3.0.0 is held for this. Ask before tagging or publishing.

## What the code already does (read 2026-12-18)

- Step 5 is half built: `splitNode` (wrap only) and `splitInto` run `runTrial(store, apply)` when the store has a collapse policy, and hand its `reader` to `assertSplitFits` / `assertSplitIntoFits`, which only ask it for a pane's parent. Panes are still described by `proposedPane`, and `columnsPlacementShortfall` builds its groups by hand. D109's scenario may already pass; write its test first.
- `floatWrapProjection` and `floatPlacementFor` are already deleted. What is left of step 6 is the pair of evaluations in `floatNode`, `projectFloatDestination`'s `departure` argument, and `tearSizeReader`.
- Step 7 is built but for tears: `drag.accepts` goes through `AcceptVerdicts` and `checkAccept`, which reads `DropTrials`. Only a tear misses the cache.

## The decision for Mike: step 6's cache

The design caches a tear's structure and evaluates only `float.place` per sample, to spare a trial per sample. Measured 2026-12-18 on teitou (`src/store/trial.bench.ts`, 3,000 samples a case): a tear out of one stack in a 500-node tree is **94 µs at p95** (80 µs at p50), against 113 µs for the slowest cached trial and the 1 ms budget. At 120 samples a second that is about 1% of a core.

The cache is also not small. A policy reads the post-drop tree through the store, so a cached structure would have to be written back into the store for each sample, which needs a redo journal beside the undo one.

**Recommended:** don't build it; amend the design's step 6 and drop the TODO entry with this measurement. Tasks 1–3 don't depend on the answer.

## Review Focus

1. A host that is mounted but unmeasured, or in flow mode: the torn size falls back as it does with no host. (Task 1)
2. A pane promoted by the tear, measured only by the group that dissolved: `float.place` still sees its size. (Task 2)
3. A locked placement or size refuses the tear, and nothing it wrote survives. (Task 2)
4. A strict split whose target or children are hidden: hidden panes take no room. (Task 3)
5. A strict split onto a floating pane: its float size is cleaned up before the fit is judged. (Task 3)

### Task 1: The torn size comes from the mounted host

**Files:** modify `src/tear.ts` (`FloatHost`), `src/container-host/wire.ts`, `src/dnd/DragEngine/commit/tear.ts`; test `src/dnd/DragEngine.tear.test.ts`.

**Interfaces:** `FloatHost` gains `placements: () => ReadonlyMap<NodeId, PlacedRect> | undefined`; `src/tear.ts` gains `drawnPlacements(store, parentId)`, which asks the hosts newest first and takes the first with a viewport.

- [ ] **Step 1:** Tests, each with a real `ContainerHost` on the stack and no `tearSize`:
  - D248: three tabs, `includeChild` leaving one out, 300px viewport, 30px stacked tab bars: the torn tab floats at height 240, not 210.
  - D240: with the host laid out, hovering the tear, changing the tab's `meta`, and hovering again runs the stack strategy's `layout` no more times than the host itself does.
- [ ] **Step 2:** Run the file; both fail.
- [ ] **Step 3:** In `wire.ts`, return the host's current layout (the cached one, recomputed only if stale, which its next render needs anyway). In `tearSizeReader`, after `tearSize`, read the dragged tab's rect from it, else its first rect, with the same positive-size checks; compute only when no host answers.
- [ ] **Step 4:** The file passes, the host-free tests unchanged. Commit.

### Task 2: A float is placed once, after the departure settles

**Files:** modify `src/store/options.ts`, `src/store/move/move-node.ts`, `src/tear.ts`; test `src/tear.test.ts`, `src/dnd/DragEngine.tear.test.ts`.

**Interfaces:** a new internal symbol `PLACE_ARRIVAL` on `WrapperMoveOptions`, `(id: NodeId) => void`. `moveOne` calls it after `settle` and before `landOn`, and on a same-parent move where `APPLY_DOCK_METADATA` is called. `APPLY_DOCK_METADATA` keeps its place for docks, stacks, and splits.

- [ ] **Step 1:** Tests:
  - D245: tear the last tab out of an `autoPrune` stack; a custom strategy's `float.place` is called once per trial and once at commit, and never sees the stack in `items`.
  - The last-but-one tab of an `autoUnsplit` group: `place` sees the survivor in the group's slot, with the size the group's host measured.
  - A `lock.resize` destination pane refuses, with the store equal to what it was.
- [ ] **Step 2:** Run both files; the first two fail.
- [ ] **Step 3:** Move `floatNode`'s placement callback to `PLACE_ARRIVAL`. Delete the evaluation before the transaction (a throw inside it now rolls back), the `settling` projection, and `projectFloatDestination`'s `departure` parameter. Read the promoted pane's id and its old group before the move, as `promotedMeasurement` in `accept/site.ts` does, only to find its measurement.
- [ ] **Step 4:** Both files pass. On the fleet, run `WINDEASE_EXOTIC=1` over `src/dnd/drop-outcome.exotic.test.ts`. Commit.

### Task 3: Strict fit lays out the trial

**Files:** modify `src/split.ts`, `src/store/wrap.ts`; test `src/split.strict.test.ts`.

**Interfaces:** `assertSplitFits` and `assertSplitIntoFits` take `outcome: TruthView` as a required argument. A `strictPane(outcome, id, strict, requested)` helper replaces `proposedPane`: `layoutItem(outcome, outcome.getNode(id)!, { ...UNHOSTED, natural: strict.naturalSizes })`, plus `minSize`, `requestedFloor`, and `expandedFloor` as today.

- [ ] **Step 1:** Test D109: a policy that holds an empty container at 24px when `store.truth.getNode(parentId)` lists more than one child, and else keeps it open. A strict x wrap of a visible empty container, one new pane, a 300×100 slot, and an 80px floor must throw `NoSpaceError` and leave the store as it was. The same for `splitInto` and for `direction: 'both'`.
- [ ] **Step 2:** Run the file and note which already pass.
- [ ] **Step 3:** Run the trial for every strict split, in all three modes, with or without a collapse policy. Read panes, groups, config, and child order from the outcome. Delete `proposedPane`, `ProspectiveParent`, `splitDockProjection`, and the hand-built groups in `columnsPlacementShortfall`. Keep `checkedFloor`, which reads the pane's limits from before the split.
- [ ] **Step 4:** The file passes, and `src/split.test.ts` on its own. Flatten still judges only the original slot (core.split-snapshot D86 stays open in `TODO.md`). Commit.

### Task 4: Pin step 7, and close out

- [ ] **Step 1:** Test in `src/dnd/DragEngine.outcomes.test.ts`: a collapse policy that asks `drag.accepts` for three empty containers on each of ten samples with one plan asks each container's accept policy once. If tears stay uncached, say so in the test's name.
- [ ] **Step 2:** Mark steps 5–7 done in the design, with the benchmark. Update `TODO.md` (the HIGH entry, and "A tear reruns its whole trial"), `CHANGELOG.md`, and `docs/HANDOFF.md`.
- [ ] **Step 3:** `onto test`, then merge to `main`. Re-rule `fixed --in <commit>`: dnd_1 D240, D245, D248, and core.split-snapshot D109, which resumes its paused delve.
- [ ] **Step 4:** Re-run `scripts/defect-patterns/drop-projection.py` once the areas have delved the new code.
