## Insertion helpers read the DOM from a core module
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: A React drop target gathers its child geometry through this shared insertion module → it queries descendants and attributes here, then childRectsForContainer reads their bounding boxes at line 60. The core insertion module should take plain bounds and leave both reads to a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/Container.tsx, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: design
- cause: DOM measurement shares the core insertion module
- confidence: sure

## Hover reports the pre-prune seam when no children are pinned
- where: src/dnd/DragEngine/tree.ts:136 (landingPreviewFor)
- scenario: A visible auto-pruning group is the first child in a row [group, a, b]. Drag its only child x into the seam between a and b. The hover reports index 2, while the committed row [a, x, b] puts x at index 1. The public hover gives headless hosts the pre-drop seam instead of the landing seam because departure settlement is behind the pin check.
- evidence: read
- severity: medium
- size: function
- cause: departure settlement gated on pins
- confidence: sure

## A docked stack drop can follow its target into a different container
- where: src/dnd/structuralDrop.ts:31 (dropStack)
- scenario: Drag a floating pane onto a pane in an ordinary strip to create a tear-enabled stack. A transaction.begin listener moves the onto pane to another strip before the dockStack callback runs. Both destinations look identical to destination() because it returns the allocated stack ID for either strip. stackNodes then wraps the pane in its new strip, whose drop policy and geometry were never checked for this gesture.
- evidence: read
- severity: medium
- size: function
- cause: dock recheck compares new wrapper ID instead of onto parent identity
- confidence: sure

## A split drop uses stale wrapper options after transaction.begin
- where: src/dnd/structuralDrop.ts:91 (dropSplit)
- scenario: A transaction.begin listener updates the destination's drop config to remove drop.wrap during splitDrop. The target and its strategy stay in place, so assertDestination succeeds and the drop still creates the old wrapper. The same capture preserves stale inherited reorder and touchScroll options when a listener updates those keys.
- evidence: read
- severity: medium
- size: function
- cause: destination config captured before the transaction callback
- confidence: sure

## Separate drag engines suppress each other's rejection diagnostics
- where: src/dnd/reject-trace.ts:3 (traceReject)
- scenario: Enable dnd tracing and run two DragEngines for independent stores that both contain a target called inbox. Start both drags, then hover the locked inbox in each. Only one lock.accept refusal logs. Starting another drag also clears the suppression history for the drag still underway, so its next pointer sample can log a duplicate.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/types.ts, src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/intent.ts, src/dnd/acceptsConfig.ts
- size: design
- cause: module-level deduplication shared across gestures
- confidence: sure

## The insertion index API accepts bounds for the wrong axis
- where: src/dnd/insertionIndex.ts:18 (insertionIndexByMidpoint)
- scenario: A caller reuses a vertical list's [{top: 0, bottom: 100}] bounds while changing the axis to x. This call typechecks, but reading left and right produces a NaN midpoint and returns append for every cursor position. The argument types should require the two coordinates the selected axis reads.
- evidence: read
- severity: low
- fix: src/dnd/dropIntent.ts
- size: design
- cause: array element shape independent of axis argument
- confidence: sure

## A replaced stack resolver can still cede its point to an outer split
- where: src/dnd/DragEngine/targets.ts:17 (mergedTarget)
- scenario: Give a nested React stack a later useDropTarget registration with a custom resolver that returns reject over its body. Hover over that body where the outer target offers a split. The merged stack keeps the built-in cedes callback, which calls its original resolver, and hitTargetAt hands the drop to the ancestor without consulting the replacement resolver. The custom rejection never runs.
- evidence: read
- severity: medium
- size: function
- cause: a resolver-dependent cession callback survives resolver replacement
- confidence: sure

## Structural docking can apply the same float release twice
- where: src/dnd/structuralDrop.ts:34 (dropStack)
- scenario: A hosted custom floating strategy tracks float positions and also counts departures in its pure release hook. Drop one of its floating panels onto a pane to form a new tear-enabled stack. prepareDock queues release, and stackNodes independently prepares and applies float cleanup through its host. The outer dock.release then sees changed source state and applies the same release to it again, counting two departures for one panel. The split-to-stack wrapper path at line 139 has the same pair of release owners.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/tear.ts
- size: design
- cause: drag and store wrapper paths both own source float cleanup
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

<!-- done: 8 findings, files read: 15 -->
