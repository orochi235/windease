## A tear can be accepted on hover and refused on release at the same point
- where: src/dnd/DragEngine/commit/drop.ts:25 (commitDrop)
- scenario: Drag a tab out onto its floating ancestor while an enclosing live layout preview displaces the ancestor. Put the pointer at a spot whose corrected point is over the tear surface but whose raw screen point is over a region the ancestor's resolver rejects. The release sample resolves the intent at the corrected point and accepts the tear. Commit asks the same resolver at the raw point and refuses before the corrected hit-test can run.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: duplicate intent check uses uncorrected coordinates
- confidence: sure

## Snap-blocked edge scrolling restarts every frame while the pointer rests
- where: src/dnd/DragEngine/engine.ts:550 (autoScroll)
- scenario: Keep the pointer in the edge band of a scroll-snap target that refuses the incremental scroll and the final probe. The controller accumulates travel, returns false when blocked, and has its accumulated state reset. Its recurring frame sampler then starts the same sequence again indefinitely at the same point, repeatedly issuing scroll writes and taking extra samples. The snap test only checks that the extra queued frame stops, while the regular drag frame remains queued.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: stationary resampling discards the blocked scroll result
- confidence: sure

## Admission checks the proposed order before a store-backed controller changes it
- where: src/dnd/DragEngine/commit/apply.ts:117 (applyDrop)
- scenario: Use the reversing `storeOrderCommit` pattern demonstrated in `src/dnd/DragController.controlled-order.test.ts`. In a parent ordered A, B, C, drag C to the front and use an accept policy that allows the drop only if C will be first. Admission sees the proposed C, A, B and accepts. The controlled callback writes B, A, C, which is what the preview shows and what release commits. Admission should judge the order the callback actually leaves.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: final controlled write runs after admission
- confidence: sure

## An over-capacity target rejects a cross-parent wrap that adds no slot
- where: src/dnd/DragEngine/accept/check.ts:286 (admitsTarget)
- scenario: Set `accepts: { max: 1 }` on a container that already holds two visible panes, then split or stack a pane from another container onto one of them to replace its slot with a wrapper. The trial leaves two direct children, but `withinParent` is false and the count of two rejects the wrap. The standing decision in `docs/decisions.md` applies the limit to stack and split drops only where they add a child.
- evidence: read
- severity: medium
- fix: src/dnd/acceptsConfig.ts
- size: function
- cause: capacity exemption uses source parent instead of the change in slot count
- confidence: sure

## A new headless child filter leaves the previous admission verdict cached
- where: src/dnd/DragEngine/accept/trial.ts:130 (trialFor)
- scenario: A headless renderer uses `runStrategyForContainer` to lay out a destination with an `includeChild` filter and a strategy that accepts at most two items. Hover an arrival while two residents are included, then draw the destination again with one resident filtered out. Keep the same strategy, target registration, and pointer seam, and use panes without natural measurements. The store version, strategy, and host identity stay the same, so hover keeps the refusal for three items despite the new layout admitting two. Release clears the cache and can commit a drop the hover just showed as rejected.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: trial dependencies omit the headless layout's child filter
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 5 findings, files read: 14 -->
