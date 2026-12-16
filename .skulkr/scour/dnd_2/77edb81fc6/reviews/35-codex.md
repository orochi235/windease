## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: A binding asks for a container's child rectangles → the core module queries DOM descendants, walks element parents and reads bounding rectangles. These operations belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: medium
- fix: src/index.ts, src/react/dnd/useDropIntentTarget.ts, src/dnd/insertionIndex-dom.ts
- size: function
- cause: DOM helpers colocated with insertion arithmetic
- confidence: sure

## The paint-stack module performs browser hit-testing from the core
- where: src/dnd/paint-stack.ts:12 (topmostAt)
- scenario: Two registered targets overlap at the same depth → this core module reads the elements' roots and calls the browser's elementsFromPoint. The hit-testing implementation belongs in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/paint-stack-dom.ts
- size: function
- cause: DOM adapter resides at a core path
- confidence: sure

## A controlled source callback loses the drop seam in an uncontrolled destination
- where: src/dnd/controlledOrder.ts:110 (commitControlled)
- scenario: Only the source zone registers onChildOrderChange. Drop its pane before the first destination child, then compare with dropping it after the last child. The store suppresses both moves and the source receives identical nextChildIds and change data. A host following the documented callback contract cannot reproduce both destination orders.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, README.md
- size: design
- cause: destination proposal only exists for a controlled destination
- confidence: sure

## Editing a reused accepts.kinds array leaves the old allowlist active
- where: src/dnd/acceptsConfig.ts:9 (permitsKind)
- scenario: A host passes a string[] of permitted kinds into container config, hovers once, then replaces a kind in that array when permissions change and passes it back through updateContainerConfig. Config retains the nested array and the WeakMap still returns the Set from the first hover. The old kind remains permitted and the new kind is refused on subsequent hovers and at release.
- evidence: read
- severity: medium
- size: design
- cause: cache keyed by mutable array identity
- confidence: sure

## A split can dock using a strategy the source no longer has
- where: src/dnd/structuralDrop.ts:137 (dropSplit)
- scenario: A floating pane is split into a tear-enabled wrapper. The host's makeStackId callback switches the source container from desktop to strip before returning the wrapper ID. The second admission reads the strip and allows a regular split, but the commit keeps the earlier desktop hook and clears the pane's x/y as dock metadata. The post-callback checks should reject the stale plan or use the new strategy.
- evidence: read
- severity: medium
- size: function
- cause: docking strategy resolved before the wrapper ID callback
- confidence: sure

## A new stack can skip docking after a transaction listener changes the source strategy
- where: src/dnd/structuralDrop.ts:59 (dropStack)
- scenario: Drag a pane with x/y placement into a new tear-enabled stack while a transaction.begin listener switches its source container from strip to desktop. Commit admission sees the desktop strategy and projects a dock that clears x/y. The transaction still uses the earlier undefined docking strategy, so the new tab retains those coordinates.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: stack docking eligibility captured before transaction.begin
- confidence: sure

## Overlapping targets in different shadow roots can select the back target
- where: src/dnd/paint-stack.ts:27 (topmostAt)
- scenario: Register same-depth drop zones inside two overlapping shadow hosts, back zone first. When the owner elements have different roots the helper asks the document for its paint stack. The document returns the hosts at that point and walking their ancestors cannot reach either registered element inside the roots. The engine falls back to the back zone's registration.
- evidence: read
- severity: medium
- size: function
- cause: document fallback loses shadow-root descendants
- confidence: likely

## A headless drop target with no area can steal the hover
- where: src/dnd/DragEngine/targets.ts:105 (contains)
- scenario: A canvas host collapses a nested pane to a zero-width rectangle while keeping its registration. A pointer sampled exactly on that vertical line still hits the collapsed target, whose greater depth takes the drop from the visible parent. The browser adapter discards zero-area rectangles before hit-testing, so the same geometry produces a different result in the engine's headless entry point.
- evidence: read
- severity: low
- size: line
- cause: containment accepts degenerate rectangles
- confidence: sure

## A split can wrap a source that already has the requested strategy
- where: src/dnd/structuralDrop.ts:156 (dropSplit)
- scenario: A split requests drop.wrap with strategy stack. The host's makeStackId callback promotes the dragged group to a stack before returning the ID. Admission runs again, but the commit only rechecks source identity and parent, then puts the now-stack inside a second stack. The documented wrap exemption should apply to the source's current strategy.
- evidence: read
- severity: low
- size: function
- cause: wrapper decision survives a source capability change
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
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 9 findings, files read: 16 -->
