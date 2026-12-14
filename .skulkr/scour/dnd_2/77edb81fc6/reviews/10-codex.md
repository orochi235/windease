## The insertion-index core module reads the DOM directly
- where: src/dnd/insertionIndex.ts:36 (childElementsForContainer)
- scenario: A browser host calls the child geometry helpers to compute a seam → code outside React and the DOM adapters queries descendants and reads their bounding boxes. The core insertion-index module should take measured bounds as input.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: design
- cause: DOM harvesting lives beside core seam arithmetic
- confidence: sure

## Controlled grid inserts leave the dragged pane fixed to its old cell
- where: src/dnd/controlledOrder.ts:65 (commitControlled)
- scenario: Drag a grid pane with placement.cell onto an occupied cell, which resolves to an ordinary insertion, in a Container whose onChildOrderChange follows the Controlled story and commits with setChildOrder → the order changes but the pane holds its old cell. The ordinary flow drop clears the cell, including when the index stays the same. The controlled callback receives no indication that its commit must also clear the cell.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/react/stories/Controlled.stories.tsx, README.md
- size: design
- cause: controlled drop payload describes order alone
- confidence: sure

## Insertion-index types allow the wrong coordinate bounds for the chosen axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A TypeScript host passes [{ left: 0, right: 100 }] and cursor 10 with axis 'y' → this typechecks, calculates a NaN midpoint from absent top and bottom, and returns the append index. The signature should require bounds for the specified axis.
- evidence: read
- severity: low
- size: design
- cause: bounds and axis typed independently
- confidence: sure

## Auto-scroll stops when the pointer overshoots two edges at once
- where: src/dnd/DragEngine/targets.ts:141 (scrollStepFor)
- scenario: Drag through the bottom-right corner of a scrollable target and hold the pointer a few pixels past both edges, with no other target under it → the previous target is still selected for edge scrolling, and edgeScrollDelta returns positive rates on both axes, but pastEdgeOnly zeros both. The documented ramp holds its rate beyond an edge, so a scrollable axis should keep moving through this corner overshoot.
- evidence: read
- severity: low
- size: line
- cause: outside-edge checks require perpendicular containment
- confidence: sure

## A split drop can leave a completed split and an empty wrapper after a refusal
- where: src/dnd/structuralDrop.ts:114 (wrapInPlace)
- scenario: Configure drop.wrap with a distinct kind and subscribe to node.registered to give groups of that kind lock.accept, using setLock. Drop a pane at a split edge → splitInto finishes, the wrapper registration fires the listener, and moveNode rejects the now-locked wrapper. dropSplit catches the error after the original split and the empty visible wrapper have already been committed. The composite drop should either place the pane in its wrapper or leave the tree as it was.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: publishes the wrapper before its required child move
- confidence: sure

## A custom seam registration disables a stack's unrelated ceding callback
- where: src/dnd/DragEngine/targets.ts:23 (mergedTarget)
- scenario: Register a stack with its body ceding to an enclosing split, then layer a registration on the same id that only customizes getInsertionIndex → merging deletes cedes, so the stack now retains its body hover and the enclosing split cannot claim it. The registration contract pairs the two positional callbacks and otherwise inherits omitted fields. The custom seam should still cede over the body.
- evidence: read
- severity: medium
- size: line
- cause: positional override deletes an independent hit-test callback
- confidence: sure

## A headless inner target cannot cede to an enclosing target at the default depth
- where: src/dnd/DragEngine/targets.ts:80 (hitTargetAt)
- scenario: A headless host registers a nested stack first with cedes returning true over its body, then registers its enclosing container with splits and a split intent there. Both omit the optional depth callback. The stack wins the depth tie by registration order, but the ceding pass excludes its actual ancestor because both depths are zero. Once the stack explicitly cedes, its enclosing split target should be eligible.
- evidence: read
- severity: low
- size: function
- cause: strict depth comparison duplicates the ancestry check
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

<!-- done: 7 findings, files read: 14 -->
