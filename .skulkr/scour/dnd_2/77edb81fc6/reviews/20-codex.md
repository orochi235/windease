## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: A host calls the child collector or rectangle collector and the core module queries descendants, reads attributes and measures elements. The adapter boundary requires those reads to live in a DOM adapter, with the insertion arithmetic callable on supplied bounds.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts, src/react/index.ts
- size: function
- cause: DOM collectors colocated with core arithmetic
- confidence: sure

## A controlled drop settles the moved pin at its old parent's index
- where: src/dnd/controlledOrder.ts:103 (commitControlled)
- scenario: A destination has order [group, A, B]. The auto-pruning group contains only X, pinned at 0. Drop X between A and B. The move first puts X at 2, and the store preserves its new pin there when the group disappears, ending at [A, B, X]. The controlled callback settles the removal using X's old pin at 0 and proposes [X, A, B].
- evidence: read
- severity: medium
- size: function
- cause: departure settlement reads the original source pin
- confidence: sure

## An inner-wrapper registration observer can leave a split half committed
- where: src/dnd/structuralDrop.ts:143 (wrapInPlace)
- scenario: A host observes node.registered to remove an unwanted group synchronously. When it unregisters the inner wrapper as it is announced, the outer split has already committed and its structural reentrancy guard has ended. showNode then throws on the missing wrapper and dropSplit catches the error, leaving the outer split with the bare source pane.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: inner wrapper created outside the split's structural guard
- confidence: sure

## The pinned hover seam can point to the opposite side of the pin from the drop
- where: src/dnd/DragEngine/tree.ts:116 (landingPreviewFor)
- scenario: A destination holds [group, A, B] with B pinned at 2. X is the only child of the auto-pruning group. Drag X to the seam before B. Hover simulates [group, A, B, X] and advertises the seam after B. The actual move prunes the group and restores B to slot 2, yielding [A, X, B].
- evidence: read
- severity: medium
- size: function
- cause: hover pin routing omits departure coalescence
- confidence: sure

## The README's headless drop target fails to typecheck
- where: src/dnd/DragEngine/types.ts:85 (DropTarget.bounds)
- scenario: A TypeScript canvas host copies the README's DragEngine example. Its bounds callback returns x, y, w and h, while Rect requires z as well. The example fails to register at compile time even though the hit test only uses the four supplied fields.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: example omits a required rectangle field
- confidence: sure

## The midpoint API accepts bounds for the wrong axis and returns the end seam
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A typed host stores horizontal child measurements as left and right bounds, then passes the new y axis after a layout switches orientation. The signature accepts the call, and the casts turn missing vertical coordinates into NaN midpoints. Every cursor gets rects.length. The paired inputs can express the actual coordinate requirement in the type.
- evidence: read
- severity: low
- size: design
- cause: axis and bounds types are independent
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
