## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: The React host asks for child rectangles to resolve a drop → the core module queries the DOM tree and reads bounding client rectangles. The repository requires these operations to live in React or a DOM adapter so the core accepts measured geometry as input.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx, src/react/index.ts
- size: function
- cause: measurement helpers colocated with pure insertion arithmetic
- confidence: sure

## Insertion midpoint types allow vertical bounds on the horizontal path
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A caller with [{ top: 0, bottom: 100 }] passes axis 'x', for example after switching a custom layout's direction without updating its bounds adapter → the call typechecks, compares the cursor against NaN, and always returns the final seam. The axis and required bounds should be tied together in the signature.
- evidence: read
- severity: low
- fix: src/dnd/dropIntent.ts
- size: design
- cause: axis and bounds typed independently
- confidence: sure

## A hidden pinned child makes an empty target advertise a nonexistent visible seam
- where: src/dnd/seamIndex.ts:49 (seamOfOrderIndex)
- scenario: A target has one hidden child pinned in slot 0. Drag a visible pane from another parent into its empty body → the resolver asks for seam 0 and the pin correctly moves the pane to order index 1, but the hover reports visible seam 1. With zero visible siblings there is only seam 0, and the drop leaves the pane first among the visible children.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero rendered children and fully rendered order share the same conversion shortcut
- confidence: sure

## Drop commit uses a published order index against the live order
- where: src/dnd/DragEngine/tree.ts:124 (orderIndexFor)
- scenario: In a store with notification throttling, hold an external pane over the separator before B in a target showing [A, B]. Before the release, the host moves a hidden child H to the front and the release arrives while the published order is still [A, B] → seam 1 becomes order index 1 from the published list. The live move inserts into [H, A, B] at index 1 and the pane appears before A, although the user aimed before B.
- evidence: read
- severity: medium
- fix: src/dnd/seamIndex.ts, src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: a positional commit uses a stale child-order snapshot
- confidence: sure

## A lock installed on the new split wrapper can leave it empty after the drop
- where: src/dnd/structuralDrop.ts:114 (wrapInPlace)
- scenario: Configure `drop.wrap` with kind 'tab-group' and have a synchronous `node.registered` listener apply `lock.accept` to that kind to prevent user drops into these groups → the split succeeds, the wrapper is registered, shown and reordered, and then its first child move throws. The outer transaction retains an empty wrapper alongside the source and onto pane. Creating the wrapper and putting the pane inside it need to succeed together or leave the original tree intact.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: the wrapper is exposed to registration listeners before its child is installed
- confidence: sure

## An insertion override drops the underlying target's ceding rule
- where: src/dnd/DragEngine/targets.ts:23 (mergedTarget)
- scenario: Register a non-splitting inner stack that gives up its body to enclosing splits, then layer a target for the same id that supplies only bounds and a custom insertion index to change tab ordering → the merge deletes the earlier `cedes` callback, so a drop over the body joins the inner stack instead of reaching the enclosing split. The layering contract says omitted fields come from the earlier target and identifies only the two positional callbacks as a pair.
- evidence: read
- severity: low
- fix:
- size: line
- cause: an insertion override clears the independent ceding callback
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
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 6 findings, files read: 14 -->
