## The public landing seam skips departure pruning in a row with no pins
- where: src/dnd/DragEngine/tree.ts:136 (landingPreviewFor)
- scenario: A visible row contains `[a, group, b]`, with no pins and with `x` the only child of the auto-pruning group. Drag `x` to the seam before `b`. The hover reports seam 2 and no projected order. The drop prunes `group` and lands at seam 1 in `[a, x, b]`. The same departure is projected into the hover when `b` holds a pin.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the no-pin shortcut also skips auto-prune projection
- confidence: sure

## Child-rectangle harvesting reads the DOM from a core module
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: A host calls the exported child rectangle harvester and it queries elements, reads attributes and measures DOM rects in the same core module as the headless insertion arithmetic. Repository guidance places these reads in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: DOM harvesting lives alongside the pure resolver
- confidence: sure

## The insertion helper accepts bounds that cannot answer the requested axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: An axis-selecting adapter can pass `[{ left: 0, right: 100 }]` with its `'y'` mode and TypeScript accepts the call. Both vertical fields read as undefined, so the midpoint comparison silently returns the append seam at every cursor position. The signature should require the selected axis's fields.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: rectangle type and axis are independent parameters
- confidence: sure

## A replacement split resolver can lose the hover to an enclosing split
- where: src/dnd/DragEngine/targets.ts:81 (hitTargetAt)
- scenario: A nested React stack cedes across its body when its built-in resolver gives an insert. Register a later layer on that same target with a custom split resolver and `splits: true`, then drag onto a point where both that resolver and an enclosing strip resolve a split. The inherited `cedes` callback consults the original React resolver, so the enclosing strip takes the drop even though the effective inner resolver has its own split.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: handoff uses the old layer's intent decision
- confidence: sure

## A split can commit after the destination changes its policy to refuse the drop
- where: src/dnd/structuralDrop.ts:119 (dropSplit)
- scenario: Accept a split hover, then have a synchronous `transaction.begin` listener for `splitDrop` set the target's `config.accepts` to `false`, without changing its strategy or moving the onto-child. The destination guard passes and `splitInto` commits because the store only enforces structural permissions. The drop should respect the live refusal. `dropStack` has the same gap on the new-stack path when `stackNodes` or `dockStack` begins.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: structural commit rechecks identity and locks but omits the drag admission check
- confidence: sure

## Split wrappers inherit config captured before transaction observers run
- where: src/dnd/structuralDrop.ts:86 (dropSplit)
- scenario: Start splitting a strip configured with `reorder: true` and a stack `drop.wrap`. In `transaction.begin` for `splitDrop`, apply `reorder: false` and replace `drop` with an empty config. The operation still creates the inner stack and enables reordering in the new strip, even though its source container now specifies neither behavior.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: wrapper plan is captured before the synchronous transaction boundary
- confidence: sure

## Concurrent engines suppress each other's refusal traces
- where: src/dnd/reject-trace.ts:3 (traceReject)
- scenario: Enable `dnd` tracing and use two drag engines on separate stores that both have a target named `dock` with `accepts: false`. Start a drag in each engine before moving either cursor over `dock`. The first refusal logs and the second engine's first refusal is suppressed. Beginning another drag also clears the earlier drag's deduplication, so its next sample can log the same refusal again.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/intent.ts, src/dnd/acceptsConfig.ts
- size: design
- cause: one module-wide deduplication set is shared by all drags
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 7 findings, files read: 15 -->
