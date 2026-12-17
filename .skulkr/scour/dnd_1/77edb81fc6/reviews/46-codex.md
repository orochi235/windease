## Cyclic group configuration cancels an otherwise valid structural drag
- where: src/dnd/DragEngine/accept/outcomes.ts:52 (keyOf)
- scenario: A host passes a stackConfig with a self-referential plain object in a custom strategy option. On the first stack hover, the complete plan is JSON-stringified for the cache key, which throws before the drop is tried. The engine cancels the drag even when the strategy ignores that option. The group configuration API accepts arbitrary option values.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: JSON serialization of opaque strategy options
- confidence: sure

## A cached hover verdict ignores changes to measured content size
- where: src/dnd/DragEngine/accept/trial.ts:123 (trialFor)
- scenario: A content-sized pane is hovered over a destination whose acceptPolicy checks items' natural widths. Its content grows while the cursor remains in the same slot and the store is unchanged. Later pointer samples keep the previous verdict because the cache key is the same, even though itemsIn would now read a larger size. Commit reads the size again and can reject a drop still displayed as accepted.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts
- size: design
- cause: missing measurement dependency in trial cache
- confidence: sure

## An insert can bypass a destination's refusal by dissolving the destination
- where: src/dnd/DragEngine/accept/check.ts:82 (admitsOutcome)
- scenario: Give a nested destination autoUnsplit and accepts: false. Its only child is an autoPrune stack containing one tab. Drag that tab directly into the destination using an insert. The emptied stack is pruned, leaving the tab as the sole child, and the destination unsplits. By the time admission checks the result, the destination is gone and the no-container branch approves the insert despite accepts: false.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: destination admission depends on destination survival
- confidence: sure

## An unsplit survivor loses its measured size during admission
- where: src/dnd/DragEngine/accept/check.ts:181 (itemsIn)
- scenario: A two-pane group with autoUnsplit sits in the target. Drag one pane into the target, causing its content-sized sibling to replace the group as a direct child too. The sibling's measurement is still registered on the group when admission runs, but itemsIn looks in the target because only the dragged pane is recognized as an arrival. A policy that requires the sibling's measured width can refuse a drop that fits, even though the preview layout can recover the measurement from the sibling's old parent.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: measurement lookup assumes only the dragged pane changes parents
- confidence: sure

## A live drop-layer switch can keep the previous layer's verdict
- where: src/dnd/DragEngine/accept/trial.ts:123 (trialFor)
- scenario: Register two layers for one ID with the same geometry and insertion behavior. The newer layer allows the drop and the older layer refuses it. When the newer element becomes hidden or its ref goes null while still registered, the merged target switches its live policy to the older layer. With the same seam and store version, hover reuses the approval it got from the newer layer, while commit asks the older layer and refuses.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: cache key omits the effective acceptance policy
- confidence: sure

## The trial cache retains an order for every seam visited in a drag
- where: src/dnd/DragEngine/accept/outcomes.ts:40 (reuseOrRun)
- scenario: In a large scrollable list, drag one item through successive insertion seams while the store stays unchanged. Each seam keeps a separate trial with the rewritten childOrder array. Passing through n seams retains on the order of n squared order entries until release, even though the drag only needs a bounded number of recent outcomes.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: unbounded per-version trial map
- confidence: sure

## A refreshed trial can still use a collapse verdict from before a lock change
- where: src/dnd/DragEngine/accept/verdicts.ts:26 (answer)
- scenario: Destination A contains an empty container B, and A's strategy checks the extent that the collapse policy gives B based on drag.accepts(B). After hovering A, the host locks B against accepting drops. A new hover trial runs because the store version changed, but its collapse query keeps B's old approval and never queues B for reevaluation. Until a caller asks about B outside a transaction, A is judged using an extent that requires B to accept a now-forbidden drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: design
- cause: kept collapse verdicts have no invalidation on changed inputs
- confidence: sure

## The headless engine leaves fractional scroll travel behind on drag end
- where: src/dnd/DragEngine/engine.ts:607 (clear)
- scenario: A headless target implements scroll.reset to clear fractional scroll travel accumulated by scroll.by. Move near an edge until the target holds part of a pixel, then press Escape or release without leaving the edge. The engine discards scrollTargetId without calling reset. The next drag into the same edge inherits the previous drag's travel.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: teardown drops scroll ownership without resetting the scroller
- confidence: sure

## A policy can mutate nested store metadata during a rolled-back hover trial
- where: src/dnd/DragEngine/accept/check.ts:177 (itemsIn)
- scenario: A pane has meta.tags set to a string array. An acceptPolicy narrows items[0].meta?.tags with Array.isArray, sorts the array to compare canonical tag order, then returns false. The outer metadata record was copied, but its tags array still aliases the store record. The rejected hover changes the stored tag order without a journal entry, version change, or event.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: shallow item projection shares nested data with policy callbacks
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 9 findings, files read: 13 -->
