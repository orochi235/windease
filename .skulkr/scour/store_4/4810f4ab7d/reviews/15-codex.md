## A rolled-back removal can make a live node iterator revisit entries
- where: src/store/write.ts:207 (NodeRanks.settle)
- scenario: Iterate an unthrottled store's truth.nodes and, on the first entry, run a transaction that unregisters a different root and throws. Catch the error and continue the iterator. Restoring the removed root marks the ranks stale, so settle clears the same Map and reinserts every record. The iterator visits the first root again even though the removal was undone. If each visit to that root runs the same check, the loop never finishes.
- evidence: read
- severity: medium
- fix: src/store/view.ts, src/store/store.ts
- size: design
- cause: rollback rebuilds an externally iterable Map in place
- confidence: sure

## Stacking can succeed while the source stays outside the tab layout
- where: src/store/wrap.ts:161 (stackNodes)
- scenario: Attach a desktopStrategy(stackStrategy) host with a visible icon and an ordinary desktop window as siblings. Call store.stackNodes(windowId, iconId, { id: newGroupId }). The icon belongs to the inner stack, so the existing-stack branch only moves the ordinary window within its current parent. It still belongs to desktop's window layer and never becomes a tab. The call should create a stack that contains both panes or refuse the operation.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: existing-stack eligibility is checked only for the target
- confidence: sure

## A flow container configured with stack can swallow a planned stack wrapper
- where: src/store/wrap.ts:161 (stackNodes)
- scenario: Set a container's hints.render to 'flow' while retaining its stack strategy, and return a stack intent from a custom drop target over one of its children. DragEngine's wraps check treats a flow parent as needing a new wrapper and plans one. stackNodes sees the stack strategy and moves the source into the flow parent instead, ignoring the planned wrapper ID. The two children remain ordinary flow siblings, although the planned drop put them in a tab group.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: store and drag planner use different existing-stack eligibility checks
- confidence: sure

## Splitting an explicitly selected tab on another page loses that selection
- where: src/store/wrap.ts:457 (transferWrappedSelection)
- scenario: Use an attached pageStrategy(stackStrategy) host in assigned mode. On page 1 put B before T and explicitly select T. Switch to page 0 and call splitInto from another container onto T. The wrapper inherits T's page, but selection transfer only searches children included on page 0. The inner activeId remains T even though T now belongs to the new strip. Returning to page 1 selects B instead of the wrapper that replaced the selected slot.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a configured tab ID is resolved through the current page's visibility filter
- confidence: sure

## Files read

src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 4 findings, files read: 5 -->
